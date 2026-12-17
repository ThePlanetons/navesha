"use server";

import crypto from "crypto";

import Razorpay from "razorpay";
import { z } from "zod";

import { action, must, userError } from "@/lib/actions/result";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { orderTotals } from "@/lib/shop";

import { customerSchema, type CustomerInput } from "./schema";

/** Public checkout: creating an order and confirming its payment. */



const itemsSchema = z
  .array(
    z.object({
      sku: z.string().trim().min(1),
      size: z.enum(["A3", "A4", "A5"], { message: "One of the items has an unknown size." }),
      quantity: z.coerce
        .number()
        .int()
        .min(1, "Each item needs a quantity of at least 1.")
        .max(100, "You can order up to 100 of one item."),
    })
  )
  .min(1, "Your cart is empty.")
  .max(100, "Your cart has too many items.");

export type CheckoutItemInput = z.input<typeof itemsSchema>[number];


function razorpayClient() {
  const key_id = process.env.RAZORPAY_KEY_ID;
  const key_secret = process.env.RAZORPAY_KEY_SECRET;

  if (!key_id || !key_secret) {
    console.error("[checkout] Razorpay keys are not set");
    userError("Payments are not available right now. Please try again later.");
  }

  return { client: new Razorpay({ key_id, key_secret }), key_id, key_secret };
}

/** "ORD-20261217-0001": today's date and the next number for today. */
async function nextOrderNumber() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");

  const last = must(
    await supabaseAdmin
      .from("orders")
      .select("order_number")
      .ilike("order_number", `ORD-${datePart}-%`)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
  );

  const sequence = (parseInt(last?.order_number?.split("-")[2] ?? "0", 10) || 0) + 1;

  return `ORD-${datePart}-${String(sequence).padStart(4, "0")}`;
}

/**
 * Creates the order (with its items and address) and its Razorpay
 * payment, in one call. Prices come from the database, never from the
 * browser. If any step fails, nothing is left behind.
 */
export async function createCheckoutOrder(input: {
  customer: CustomerInput;
  items: CheckoutItemInput[];
}) {
  return action("createCheckoutOrder", async () => {
    const customer = customerSchema.parse(input.customer);
    const items = itemsSchema.parse(input.items);

    const [products, prices] = await Promise.all([
      supabaseAdmin
        .from("collection_products")
        .select("sku, name, is_active")
        .in("sku", [...new Set(items.map((item) => item.sku))])
        .then(must),
      supabaseAdmin.from("poster_prices").select("size, price").then(must),
    ]);

    const lines = items.map((item) => {
      const product = products?.find((p) => p.sku === item.sku);
      const price = prices?.find((p) => p.size === item.size);

      if (!product || product.is_active === false) {
        userError("One of the posters in your cart is no longer available. Please remove it and try again.");
      }

      if (!price) {
        userError(`The ${item.size} size isn't available right now. Please choose another size.`);
      }

      return {
        sku: item.sku,
        name: product.name as string,
        size: item.size,
        quantity: item.quantity,
        price: Number(price.price),
      };
    });

    // Buy 4, get 1 free per size across designs: the same rule the cart shows (lib/shop).
    const totals = orderTotals(lines);
    const subtotal = totals.subtotal - totals.discount;
    const total = totals.total;

    const { client, key_id } = razorpayClient();
    const order_number = await nextOrderNumber();

    const order = must(
      await supabaseAdmin
        .from("orders")
        .insert({
          order_number,
          customer_id: null,
          first_name: customer.first_name,
          last_name: customer.last_name || null,
          email: customer.email ?? null,
          phone: customer.phone,
          subtotal,
          shipping_amount: totals.shipping,
          total,
          status: "pending",
        })
        .select("id")
        .single()
    ) as { id: string };

    try {
      must(
        await supabaseAdmin.from("order_items").insert(
          lines.map((line) => ({
            order_id: order.id,
            product_sku: line.sku,
            product_name: line.name,
            size: line.size,
            price: line.price,
            quantity: line.quantity,
          }))
        )
      );

      must(
        await supabaseAdmin.from("order_addresses").insert({
          order_id: order.id,
          address_line_1: customer.address_line_1,
          address_line_2: customer.address_line_2 || null,
          city: customer.city,
          state: customer.state,
          postal_code: customer.postal_code,
        })
      );

      let razorpayOrder;

      try {
        razorpayOrder = await client.orders.create({
          amount: Math.round(total * 100),
          currency: "INR",
          receipt: order_number,
        });
      } catch (error) {
        console.error("[checkout] Razorpay order failed", error);
        userError("We couldn't start the payment. Please try again in a moment.");
      }

      must(
        await supabaseAdmin
          .from("orders")
          .update({ razorpay_order_id: razorpayOrder.id })
          .eq("id", order.id)
      );

      return {
        order_id: order.id,
        order_number,
        razorpay_order_id: razorpayOrder.id,
        amount: total,
        currency: "INR",
        key: key_id,
      };
    } catch (error) {
      // Remove the half-made order so it doesn't show up as pending.
      await supabaseAdmin.from("order_items").delete().eq("order_id", order.id);
      await supabaseAdmin.from("order_addresses").delete().eq("order_id", order.id);
      await supabaseAdmin.from("orders").delete().eq("id", order.id);
      throw error;
    }
  });
}

const paymentSchema = z.object({
  razorpay_payment_id: z.string().min(1),
  razorpay_order_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
  order_id: z.string().uuid(),
});

const sameSignature = (a: string, b: string) =>
  a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

const PAYMENT_PROBLEM =
  "We couldn't confirm your payment. If money was taken, it will be refunded automatically. Please contact us with your order number.";

/**
 * Confirms a Razorpay payment and marks the order paid. Checks the
 * signature, that the payment belongs to this order, and that it went
 * through. Safe to call twice for the same payment.
 */
export async function verifyPayment(input: z.input<typeof paymentSchema>) {
  return action(
    "verifyPayment",
    async () => {
      const parsed = paymentSchema.safeParse(input);

      if (!parsed.success) userError(PAYMENT_PROBLEM);

      const { razorpay_payment_id, razorpay_order_id, razorpay_signature, order_id } =
        parsed.data;

      const { key_id, key_secret } = razorpayClient();

      const expected = crypto
        .createHmac("sha256", key_secret)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest("hex");

      if (!sameSignature(expected, razorpay_signature)) {
        console.error("[verifyPayment] bad signature", { order_id, razorpay_order_id });
        userError(PAYMENT_PROBLEM);
      }

      const order = must(
        await supabaseAdmin
          .from("orders")
          .select("id, status, razorpay_order_id, order_number")
          .eq("id", order_id)
          .maybeSingle()
      ) as { id: string; status: string; razorpay_order_id: string | null; order_number: string } | null;

      // The payment must be for this order, not another (cheaper) one.
      if (!order || order.razorpay_order_id !== razorpay_order_id) {
        console.error("[verifyPayment] order mismatch", { order_id, razorpay_order_id });
        userError(PAYMENT_PROBLEM);
      }

      if (order.status === "paid") return { order_id: order.id };

      const response = await fetch(`https://api.razorpay.com/v1/payments/${razorpay_payment_id}`, {
        headers: {
          Authorization: "Basic " + Buffer.from(`${key_id}:${key_secret}`).toString("base64"),
        },
        cache: "no-store",
      });

      const payment = await response.json().catch(() => null);

      if (!response.ok || !payment) {
        console.error("[verifyPayment] Razorpay lookup failed", payment);
        userError(PAYMENT_PROBLEM);
      }

      if (payment.order_id !== razorpay_order_id || !["captured", "authorized"].includes(payment.status)) {
        console.error("[verifyPayment] payment not complete", payment.status);
        userError(PAYMENT_PROBLEM);
      }

      must(
        await supabaseAdmin
          .from("orders")
          .update({
            status: "paid",
            paid_at: new Date().toISOString(),
            razorpay_payment_id,
            payment_method: payment.method,
          })
          .eq("id", order.id)
      );

      return { order_id: order.id };
    },
    "Payment successful. Thank you for your order!"
  );
}
