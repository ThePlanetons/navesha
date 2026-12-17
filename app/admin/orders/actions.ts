"use server";

import { z } from "zod";

import { action, must, userError } from "@/lib/actions/result";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/supabase/require-admin";

import { canMove, ORDER_STATUSES, ORDER_VIEWS, statusMeta, type OrderStatus, type OrderView } from "./statuses";
import type { Order, OrderItem, OrderListItem, ShippingDetails } from "./types";

const idSchema = z.string().uuid("This order doesn't exist.");
const statusSchema = z.enum(ORDER_STATUSES, { message: "Please choose a valid status." });

const shippingSchema = z.object({
  courier: z.string().trim().max(60, "Courier name is too long").optional(),
  tracking_number: z.string().trim().max(80, "Tracking number is too long").optional(),
  tracking_url: z
    .string()
    .trim()
    .max(500)
    .refine((value) => !value || /^https?:\/\/\S+$/i.test(value), "Tracking link must start with http:// or https://")
    .optional(),
});

const MISSING_COLUMNS =
  "Order tracking isn't set up in the database yet. Run lib/supabase/queries/07_order_fulfilment.sql in Supabase, then try again.";

/** A missing column means 07_order_fulfilment.sql hasn't been run. */
const columnMissing = (error: unknown) =>
  typeof error === "object" &&
  error !== null &&
  ["42703", "PGRST204"].includes((error as { code?: string }).code ?? "");

const one = <T,>(value: T | T[] | null): T | null => (Array.isArray(value) ? value[0] ?? null : value);

/** Orders for one of the sidebar pages, newest first. */
export async function getOrders(view: OrderView = "all") {
  return action("getOrders", async () => {
    await requireAdmin();

    const rows = must(
      await supabaseAdmin
        .from("orders")
        .select(`
          id, order_number, first_name, last_name, email, phone, total, status,
          payment_method, paid_at, created_at,
          order_items ( quantity, size ),
          order_addresses ( city )
        `)
        .in("status", [...ORDER_VIEWS[view].statuses])
        .order("created_at", { ascending: false })
        .limit(2000)
    ) as unknown as (Omit<OrderListItem, "city" | "posters" | "sizes"> & {
      order_items: { quantity: number; size: string }[];
      order_addresses: { city: string | null }[] | { city: string | null } | null;
    })[];

    return rows.map(({ order_items, order_addresses, ...order }) => ({
      ...order,
      total: Number(order.total),
      city: one(order_addresses)?.city ?? null,
      posters: order_items.reduce((sum, item) => sum + item.quantity, 0),
      sizes: [...new Set(order_items.map((item) => item.size))].sort(),
    })) satisfies OrderListItem[];
  });
}

/** One order with its address, items and poster photos. */
export async function getOrder(id: string) {
  return action("getOrder", async () => {
    await requireAdmin();

    const row = must(
      await supabaseAdmin
        .from("orders")
        .select(`*, order_addresses(*), order_items(*)`)
        .eq("id", idSchema.parse(id))
        .maybeSingle()
    ) as (Record<string, unknown> & {
      order_items: Omit<OrderItem, "image" | "href">[];
      order_addresses: Order["address"][] | Order["address"];
    }) | null;

    if (!row) userError("This order doesn't exist. It may have been deleted.");

    const { order_items, order_addresses, ...order } = row;

    // Photos and storefront links, where the posters still exist.
    const skus = [...new Set(order_items.map((item) => item.product_sku))];
    const products = skus.length
      ? (must(
          await supabaseAdmin
            .from("collection_products")
            .select(`sku, slug, collections ( slug ), collection_product_images ( image_url, image_role, sort_order )`)
            .in("sku", skus)
        ) as unknown as {
          sku: string;
          slug: string;
          collections: { slug: string } | null;
          collection_product_images: { image_url: string; image_role: string; sort_order: number }[];
        }[])
      : [];

    const items: OrderItem[] = order_items.map((item) => {
      const product = products.find((p) => p.sku === item.product_sku);
      const cover = product
        ? [...product.collection_product_images].sort(
            (a, b) =>
              Number(b.image_role === "thumbnail") - Number(a.image_role === "thumbnail") ||
              a.sort_order - b.sort_order
          )[0]?.image_url ?? null
        : null;

      return {
        ...item,
        price: Number(item.price),
        image: cover,
        href: product?.collections ? `/featured-collections/${product.collections.slug}/${product.slug}` : null,
      };
    });

    // How often this customer has bought (matched by phone number).
    const history = must(
      await supabaseAdmin
        .from("orders")
        .select("total, created_at")
        .eq("phone", order.phone as string)
        .not("paid_at", "is", null)
        .not("status", "in", "(cancelled,refunded,failed)")
    ) as { total: number | string; created_at: string }[];

    const customer = {
      orders: history.length,
      spent: history.reduce((sum, h) => sum + Number(h.total), 0),
      since: history.reduce((first, h) => (h.created_at < first ? h.created_at : first), order.created_at as string),
    };

    return {
      ...(order as unknown as Omit<Order, "items" | "address" | "customer">),
      subtotal: Number(order.subtotal),
      shipping_amount: Number(order.shipping_amount),
      total: Number(order.total),
      items,
      address: one(order_addresses),
      customer,
    } satisfies Order;
  });
}

/** The fields to write when an order moves to a status. */
function changesFor(status: OrderStatus, current: { paid_at: string | null }, shipping?: ShippingDetails) {
  const now = new Date().toISOString();
  const changes: Record<string, unknown> = { status, updated_at: now };

  if (status === "paid" && !current.paid_at) {
    changes.paid_at = now;
    changes.payment_method = "manual";
  }
  if (status === "processing") changes.processing_at = now;
  if (status === "shipped") {
    changes.shipped_at = now;
    const details = shippingSchema.parse(shipping ?? {});
    if (details.courier !== undefined) changes.courier = details.courier || null;
    if (details.tracking_number !== undefined) changes.tracking_number = details.tracking_number || null;
    if (details.tracking_url !== undefined) changes.tracking_url = details.tracking_url || null;
  }
  if (status === "delivered") changes.delivered_at = now;
  if (status === "cancelled") changes.cancelled_at = now;
  if (status === "refunded") {
    if (!current.paid_at) userError("Only paid orders can be marked as refunded.");
    changes.refunded_at = now;
  }

  return changes;
}

async function write(id: string, changes: Record<string, unknown>) {
  const { data, error } = await supabaseAdmin.from("orders").update(changes).eq("id", id).select("id").maybeSingle();
  if (error && columnMissing(error)) userError(MISSING_COLUMNS);
  must({ data, error });
  if (!data) userError("This order doesn't exist. It may have been deleted.");
}

/** Moves one order to a new status, following the allowed steps. */
export async function updateOrderStatus(id: string, status: string, shipping?: ShippingDetails) {
  return action("updateOrderStatus", async () => {
    await requireAdmin();

    const orderId = idSchema.parse(id);
    const next = statusSchema.parse(status);

    const current = must(
      await supabaseAdmin.from("orders").select("status, paid_at").eq("id", orderId).maybeSingle()
    ) as { status: OrderStatus; paid_at: string | null } | null;

    if (!current) userError("This order doesn't exist. It may have been deleted.");
    if (current.status === next) return { id: orderId, status: next, changed: false };
    if (!canMove(current.status, next)) {
      userError(`An order that is "${statusMeta(current.status).label}" can't be moved to "${statusMeta(next).label}".`);
    }

    await write(orderId, changesFor(next, current, shipping));

    return { id: orderId, status: next, changed: true };
  }, (data) => (data.changed ? `Order moved to "${statusMeta(data.status).label}"` : "No change: the order is already in that status"));
}

/** Moves several orders at once; orders that can't make the move are skipped. */
export async function bulkUpdateStatus(ids: string[], status: string) {
  return action("bulkUpdateStatus", async () => {
    await requireAdmin();

    const orderIds = z.array(idSchema).min(1, "Select at least one order.").max(200).parse(ids);
    const next = statusSchema.parse(status);

    const current = must(
      await supabaseAdmin.from("orders").select("id, status, paid_at").in("id", orderIds)
    ) as { id: string; status: OrderStatus; paid_at: string | null }[];

    const movable = current.filter((order) => canMove(order.status, next) && (next !== "refunded" || order.paid_at));
    if (movable.length === 0) {
      userError(`None of the selected orders can be moved to "${statusMeta(next).label}".`);
    }

    for (const order of movable) await write(order.id, changesFor(next, order));

    return { updated: movable.length, skipped: orderIds.length - movable.length, status: next };
  }, (data) =>
    `${data.updated} order${data.updated === 1 ? "" : "s"} moved to "${statusMeta(data.status).label}"${
      data.skipped ? ` · ${data.skipped} skipped (can't make that move)` : ""
    }`);
}

/** Saves courier and tracking details without changing the status. */
export async function saveShipping(id: string, shipping: ShippingDetails) {
  return action("saveShipping", async () => {
    await requireAdmin();
    const details = shippingSchema.parse(shipping);
    await write(idSchema.parse(id), {
      courier: details.courier || null,
      tracking_number: details.tracking_number || null,
      tracking_url: details.tracking_url || null,
      updated_at: new Date().toISOString(),
    });
  }, "Shipping details saved");
}

/** A private note for the team; customers never see it. */
export async function saveOrderNote(id: string, note: string) {
  return action("saveOrderNote", async () => {
    await requireAdmin();
    const text = z.string().trim().max(2000, "Notes can be up to 2000 characters.").parse(note);
    await write(idSchema.parse(id), { admin_note: text || null, updated_at: new Date().toISOString() });
  }, "Note saved");
}
