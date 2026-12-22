import { NextResponse } from "next/server";
import Razorpay from "razorpay";
import { getCurrentUserWallet, logAnalyticsEvent } from "@/lib/credits";
import { PRICING_PLANS, type PlanId } from "@/lib/plans";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export async function POST(req: Request) {
  try {
    const wallet = await getCurrentUserWallet(req);
    if (!wallet) {
      return NextResponse.json(
        { code: "REQUIRE_SIGNIN", error: "Please sign in first to buy credits." },
        { status: 401 }
      );
    }

    const body = (await req.json()) as { planId?: PlanId };
    const planId = body.planId;
    if (!planId || !PRICING_PLANS[planId]) {
      return NextResponse.json({ error: "Invalid plan selected." }, { status: 400 });
    }

    const plan = PRICING_PLANS[planId];

    await logAnalyticsEvent({
      userId: wallet.userId,
      eventName: "checkout_started",
      metadata: { planId: plan.id, amountInr: plan.priceInr },
    });

    const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID?.trim();
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();

    if (!keyId || !keySecret) {
      return NextResponse.json(
        {
          code: "RAZORPAY_NOT_CONFIGURED",
          error:
            "Razorpay keys are not connected yet. Add NEXT_PUBLIC_RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in your environment settings to accept live UPI & card payments.",
        },
        { status: 503 }
      );
    }

    const razorpay = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });

    const receipt = `rut_${plan.id}_${Date.now()}`.slice(0, 40);
    const order = await razorpay.orders.create({
      amount: plan.amountPaise,
      currency: "INR",
      receipt,
      notes: {
        user_id: wallet.userId,
        plan_id: plan.id,
        email: wallet.email ?? "",
      },
    });

    const admin = getSupabaseAdminClient();
    if (admin) {
      await admin.from("orders").insert({
        user_id: wallet.userId,
        plan_id: plan.id,
        amount_inr: plan.priceInr,
        credits_granted: plan.creditsGranted,
        razorpay_order_id: order.id,
        status: "created",
      });
    }

    return NextResponse.json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId,
      plan: {
        id: plan.id,
        name: plan.name,
        priceInr: plan.priceInr,
        creditsGranted: plan.creditsGranted,
      },
      prefill: {
        name: wallet.fullName ?? "",
        email: wallet.email ?? "",
      },
    });
  } catch (err) {
    console.error("/api/razorpay/create-order error:", err);
    return NextResponse.json(
      { error: "Unable to create Razorpay order right now." },
      { status: 500 }
    );
  }
}
