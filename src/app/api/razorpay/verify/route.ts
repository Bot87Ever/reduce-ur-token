import crypto from "crypto";
import { NextResponse } from "next/server";
import { fulfillRazorpayOrder } from "@/lib/fulfillOrder";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      razorpay_order_id?: string;
      razorpay_payment_id?: string;
      razorpay_signature?: string;
    };

    const orderId = body.razorpay_order_id?.trim();
    const paymentId = body.razorpay_payment_id?.trim();
    const signature = body.razorpay_signature?.trim();
    const secret = process.env.RAZORPAY_KEY_SECRET?.trim();

    if (!orderId || !paymentId || !signature || !secret) {
      return NextResponse.json(
        { error: "Missing payment verification fields." },
        { status: 400 }
      );
    }

    const expected = crypto
      .createHmac("sha256", secret)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");

    if (expected !== signature) {
      return NextResponse.json(
        { error: "Invalid payment signature." },
        { status: 400 }
      );
    }

    const result = await fulfillRazorpayOrder({
      razorpayOrderId: orderId,
      razorpayPaymentId: paymentId,
      razorpaySignature: signature,
    });

    if (!result.ok) {
      return NextResponse.json(
        { error: "Order could not be fulfilled." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ok: true,
      creditsGranted: result.creditsGranted,
      planId: result.planId,
    });
  } catch (err) {
    console.error("/api/razorpay/verify error:", err);
    return NextResponse.json(
      { error: "Verification failed." },
      { status: 500 }
    );
  }
}
