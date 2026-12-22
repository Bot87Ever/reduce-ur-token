import crypto from "crypto";
import { NextResponse } from "next/server";
import { fulfillRazorpayOrder } from "@/lib/fulfillOrder";

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get("x-razorpay-signature") ?? "";
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();

    if (!webhookSecret) {
      return NextResponse.json(
        { error: "Webhook secret not configured." },
        { status: 500 }
      );
    }

    const expected = crypto
      .createHmac("sha256", webhookSecret)
      .update(rawBody)
      .digest("hex");

    if (expected !== signature) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
    }

    const event = JSON.parse(rawBody) as {
      event?: string;
      payload?: {
        payment?: {
          entity?: {
            id?: string;
            order_id?: string;
          };
        };
      };
    };

    if (event.event === "payment.captured" || event.event === "order.paid") {
      const entity = event.payload?.payment?.entity;
      if (entity?.order_id && entity?.id) {
        await fulfillRazorpayOrder({
          razorpayOrderId: entity.order_id,
          razorpayPaymentId: entity.id,
        });
      }
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("/api/razorpay/webhook error:", err);
    return NextResponse.json({ error: "Webhook error" }, { status: 500 });
  }
}
