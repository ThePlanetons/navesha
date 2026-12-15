import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";

import { supabaseAdmin } from "@/lib/supabase/admin";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const {
      razorpay_payment_id,
      razorpay_order_id,
      razorpay_signature,
      order_id,
    } = body;

    if (
      !razorpay_payment_id ||
      !razorpay_order_id ||
      !razorpay_signature ||
      !order_id
    ) {
      return NextResponse.json(
        {
          error: "Missing payment details",
        },
        {
          status: 400,
        }
      );
    }

    // Verify Razorpay signature
    const expectedSignature = crypto
      .createHmac(
        "sha256",
        process.env.RAZORPAY_KEY_SECRET!
      )
      .update(
        `${razorpay_order_id}|${razorpay_payment_id}`
      )
      .digest("hex");

    if (expectedSignature !== razorpay_signature) {
      return NextResponse.json(
        {
          error: "Invalid payment signature",
        },
        {
          status: 400,
        }
      );
    }

    // Fetch payment details from Razorpay
    const razorpayResponse = await fetch(
      `https://api.razorpay.com/v1/payments/${razorpay_payment_id}`,
      {
        method: "GET",
        headers: {
          Authorization:
            "Basic " +
            Buffer.from(
              `${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`
            ).toString("base64"),
        },
      }
    );

    const razorpayPayment =
      await razorpayResponse.json();

    if (!razorpayResponse.ok) {
      return NextResponse.json(
        {
          error:
            razorpayPayment.error?.description ||
            "Failed to fetch Razorpay payment details",
        },
        {
          status: 500,
        }
      );
    }

    const paymentMethod =
      razorpayPayment.method;

    // Update order
    const { error } =
      await supabaseAdmin
        .from("orders")
        .update({
          status: "paid",
          paid_at: new Date().toISOString(),
          razorpay_order_id,
          razorpay_payment_id,
          payment_method: paymentMethod,
        })
        .eq("id", order_id);

    if (error) {
      return NextResponse.json(
        {
          error: error.message,
        },
        {
          status: 500,
        }
      );
    }

    return NextResponse.json({
      success: true,
      payment_method: paymentMethod,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : String(error),
      },
      {
        status: 500,
      }
    );
  }
}