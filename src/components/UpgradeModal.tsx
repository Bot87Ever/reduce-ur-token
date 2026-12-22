"use client";

import { Check, Loader2, ShieldCheck, Sparkles, X, Zap } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { captureEvent } from "@/lib/analytics";
import { authFetch } from "@/lib/authClient";
import { PRICING_LIST, type PlanId } from "@/lib/plans";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(false);
    if (window.Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function UpgradeModal({
  open,
  reason = "limit",
  isSignedIn,
  onClose,
  onSuccess,
}: {
  open: boolean;
  reason?: "limit" | "manual";
  isSignedIn: boolean;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const router = useRouter();
  const [loadingPlan, setLoadingPlan] = useState<PlanId | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  if (!open) return null;

  const handleBuy = async (planId: PlanId) => {
    captureEvent("plan_clicked", { planId, reason });
    setStatusMessage(null);

    if (!isSignedIn) {
      onClose();
      const targetPath =
        typeof window !== "undefined"
          ? `${window.location.pathname}?upgrade=1`
          : "/pricing?upgrade=1";
      router.push(`/login?next=${encodeURIComponent(targetPath)}`);
      return;
    }

    setLoadingPlan(planId);
    try {
      const res = await authFetch("/api/razorpay/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId }),
      });

      const data = await res.json();
      if (!res.ok) {
        setStatusMessage(
          data.error || "Payment checkout could not be started right now."
        );
        setLoadingPlan(null);
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        setStatusMessage(
          "Could not load Razorpay checkout script. Check your internet connection."
        );
        setLoadingPlan(null);
        return;
      }

      const rzp = new window.Razorpay({
        key: data.keyId,
        amount: data.amount,
        currency: data.currency,
        name: "reduce-ur-token",
        description: `${data.plan.name} (+${data.plan.creditsGranted} credits)`,
        order_id: data.orderId,
        prefill: data.prefill,
        theme: { color: "#6366f1" },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          const verifyRes = await authFetch("/api/razorpay/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(response),
          });
          if (verifyRes.ok) {
            captureEvent("payment_verified_ui", { planId });
            setStatusMessage(
              `Payment successful! +${data.plan.creditsGranted} credits added to your wallet.`
            );
            onSuccess();
            setTimeout(() => {
              onClose();
            }, 1200);
          } else {
            setStatusMessage(
              "Payment received — verifying automatically. Refresh in a few seconds."
            );
          }
        },
      });

      rzp.open();
    } catch {
      setStatusMessage("Something went wrong starting payment.");
    } finally {
      setLoadingPlan(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <button
          onClick={onClose}
          aria-label="Close modal"
          className="absolute right-4 top-4 rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-600 dark:text-amber-300">
            <Zap className="h-3.5 w-3.5" />
            {reason === "limit"
              ? "Daily Free Limit Reached — Keep Working Without Stopping"
              : "Student-Friendly Packs"}
          </div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            {reason === "limit"
              ? "Add +25 Credits for just ₹29"
              : "Pick a Plan That Fits Your Work"}
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Start with ₹29 when you just need a quick boost, or grab Weekly (₹99) / Monthly (₹199).
            Format-Only reductions stay free forever!
          </p>
        </div>

        {statusMessage && (
          <div className="mb-4 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-800 dark:border-indigo-800/60 dark:bg-indigo-950/50 dark:text-indigo-200">
            {statusMessage}
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-3">
          {PRICING_LIST.map((plan) => (
            <div
              key={plan.id}
              className={`flex flex-col justify-between rounded-2xl border p-5 transition ${
                plan.id === "topup_29" && reason === "limit"
                  ? "border-indigo-500 ring-2 ring-indigo-500/25 dark:border-indigo-400"
                  : plan.highlighted
                    ? "border-indigo-500/70 dark:border-indigo-500/60"
                    : "border-slate-200 dark:border-slate-800"
              } bg-slate-50/70 dark:bg-slate-950/60`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                    {plan.name}
                  </span>
                  <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-600 dark:text-indigo-300">
                    {plan.badge}
                  </span>
                </div>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="text-3xl font-extrabold text-slate-900 dark:text-white">
                    ₹{plan.priceInr}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    / {plan.billingLabel}
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                  {plan.shortPitch}
                </p>

                <ul className="mt-4 space-y-2 text-xs text-slate-700 dark:text-slate-300">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                onClick={() => handleBuy(plan.id)}
                disabled={loadingPlan !== null}
                className={`mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                  plan.id === "topup_29" && reason === "limit"
                    ? "bg-indigo-600 text-white hover:bg-indigo-500"
                    : plan.highlighted
                      ? "bg-indigo-600 text-white hover:bg-indigo-500"
                      : "bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
                } disabled:opacity-60`}
              >
                {loadingPlan === plan.id ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Opening Razorpay...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    {isSignedIn ? `Pay ₹${plan.priceInr} via UPI / Card` : `Sign in & Pay ₹${plan.priceInr}`}
                  </>
                )}
              </button>
            </div>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
            Secured by Razorpay (UPI, GPay, PhonePe, Cards)
          </span>
          <span>•</span>
          <span>Instant credit unlock</span>
        </div>
      </div>
    </div>
  );
}
