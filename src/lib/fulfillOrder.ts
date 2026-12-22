import { sendFounderAlert } from "./alerts";
import { logAnalyticsEvent } from "./credits";
import { PRICING_PLANS, type PlanId } from "./plans";
import { getSupabaseAdminClient } from "./supabase/admin";

/**
 * Idempotently marks a Razorpay order as paid and grants the user's credits/plan.
 * Safe to call from both immediate checkout verification and Razorpay webhooks.
 */
export async function fulfillRazorpayOrder(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature?: string;
}): Promise<{
  ok: boolean;
  alreadyPaid?: boolean;
  creditsGranted?: number;
  planId?: string;
}> {
  const admin = getSupabaseAdminClient();
  if (!admin) return { ok: false };

  const { data: order } = await admin
    .from("orders")
    .select("*")
    .eq("razorpay_order_id", params.razorpayOrderId)
    .maybeSingle();

  if (!order) return { ok: false };
  if (order.status === "paid") {
    return {
      ok: true,
      alreadyPaid: true,
      creditsGranted: order.credits_granted,
      planId: order.plan_id,
    };
  }

  // Atomic conditional update so concurrent verify + webhook never double-credit
  const { data: updatedOrder } = await admin
    .from("orders")
    .update({
      status: "paid",
      razorpay_payment_id: params.razorpayPaymentId,
      razorpay_signature: params.razorpaySignature ?? null,
      paid_at: new Date().toISOString(),
    })
    .eq("id", order.id)
    .eq("status", "created")
    .select("*")
    .maybeSingle();

  if (!updatedOrder) {
    return {
      ok: true,
      alreadyPaid: true,
      creditsGranted: order.credits_granted,
      planId: order.plan_id,
    };
  }

  const plan = PRICING_PLANS[order.plan_id as PlanId];
  const { data: profile } = await admin
    .from("profiles")
    .select("*")
    .eq("id", order.user_id)
    .single();

  if (profile && plan) {
    const newBonusCredits = (profile.bonus_credits ?? 0) + plan.creditsGranted;
    const profileUpdate: Record<string, unknown> = {
      bonus_credits: newBonusCredits,
      updated_at: new Date().toISOString(),
    };

    if (plan.durationDays) {
      const now = Date.now();
      const currentExpiry = profile.plan_expires_at
        ? new Date(profile.plan_expires_at).getTime()
        : 0;
      const baseTime = currentExpiry > now ? currentExpiry : now;
      profileUpdate.plan = plan.id;
      profileUpdate.plan_expires_at = new Date(
        baseTime + plan.durationDays * 86400000
      ).toISOString();
    }

    await admin
      .from("profiles")
      .update(profileUpdate)
      .eq("id", order.user_id);
  }

  await logAnalyticsEvent({
    userId: order.user_id,
    eventName: "payment_success",
    metadata: {
      planId: order.plan_id,
      amountInr: order.amount_inr,
      creditsGranted: order.credits_granted,
    },
  });

  await sendFounderAlert(
    `💰 New Sale on reduce-ur-token! Plan: ${plan?.name ?? order.plan_id} (₹${order.amount_inr}) — User: ${profile?.email ?? order.user_id}`
  );

  return {
    ok: true,
    alreadyPaid: false,
    creditsGranted: order.credits_granted,
    planId: order.plan_id,
  };
}
