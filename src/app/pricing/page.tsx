"use client";

import { Check, HelpCircle, Sparkles, Zap } from "lucide-react";
import { useWallet } from "@/components/WalletProvider";
import { captureEvent } from "@/lib/analytics";
import { PRICING_LIST } from "@/lib/plans";

export default function PricingPage() {
  const { openUpgrade, wallet } = useWallet();

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="mx-auto mb-10 max-w-2xl text-center">
        <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-indigo-500/15 px-3 py-1 text-xs font-semibold text-indigo-600 dark:text-indigo-300">
          <Sparkles className="h-3.5 w-3.5" />
          Student-Friendly Pricing — Start Free, Pay Only If You Need More
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
          Never Stop Mid-Project Because of Limits
        </h1>
        <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
          Try 2 AI reductions without signing in, get <strong>2 fresh credits every day</strong>{" "}
          after free sign-in, and top up anytime starting at just <strong>₹29</strong>.
        </p>
      </div>

      {/* Free Tier Banner */}
      <div className="mb-8 rounded-2xl border border-emerald-300/60 bg-emerald-50/70 p-5 dark:border-emerald-800/50 dark:bg-emerald-950/20">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
              FREE PLAN — ₹0 FOREVER
            </span>
            <h2 className="mt-2 text-lg font-bold text-slate-900 dark:text-white">
              2 Free AI Credits Every Day + Unlimited Format-Only Reductions
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Format-Only cleanup (removing extra spaces, blank lines, and compacting JSON) never
              uses credits.
            </p>
          </div>
          <div className="shrink-0 text-right">
            <div className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
              ₹0
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {wallet ? `Current wallet: ${wallet.totalAvailableCredits} credits` : "2 free guest tries"}
            </div>
          </div>
        </div>
      </div>

      {/* Paid Student Packs */}
      <div className="grid gap-6 md:grid-cols-3">
        {PRICING_LIST.map((plan) => (
          <div
            key={plan.id}
            className={`flex flex-col justify-between rounded-3xl border p-6 shadow-sm transition ${
              plan.highlighted
                ? "border-indigo-500 bg-white ring-2 ring-indigo-500/20 dark:border-indigo-400 dark:bg-slate-900"
                : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            }`}
          >
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  {plan.name}
                </h3>
                <span className="rounded-full bg-indigo-500/15 px-3 py-0.5 text-[11px] font-semibold text-indigo-600 dark:text-indigo-300">
                  {plan.badge}
                </span>
              </div>

              <div className="mt-4 flex items-baseline gap-1.5">
                <span className="text-4xl font-extrabold text-slate-900 dark:text-white">
                  ₹{plan.priceInr}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  / {plan.billingLabel}
                </span>
              </div>

              <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {plan.shortPitch}
              </p>

              <ul className="mt-5 space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
                {plan.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                    <span className="text-xs">{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              onClick={() => {
                captureEvent("pricing_cta_clicked", { planId: plan.id });
                openUpgrade("manual");
              }}
              className={`mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition ${
                plan.highlighted
                  ? "bg-indigo-600 text-white hover:bg-indigo-500"
                  : "bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
              }`}
            >
              <Zap className="h-4 w-4" />
              Get {plan.name} (₹{plan.priceInr})
            </button>
          </div>
        ))}
      </div>

      {/* Beginner FAQ */}
      <div className="mt-12 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <HelpCircle className="h-4 w-4 text-indigo-500" />
          Common Questions
        </div>
        <div className="grid gap-4 text-xs text-slate-600 dark:text-slate-400 sm:grid-cols-2">
          <div>
            <strong className="text-slate-900 dark:text-white">
              What happens when my 2 daily credits hit 0?
            </strong>
            <p className="mt-1">
              You can still use <strong>Format-Only</strong> mode unlimited times for free, wait
              until tomorrow for 2 fresh credits, or grab the <strong>₹29 pack (+25 credits)</strong>{" "}
              to keep going instantly.
            </p>
          </div>
          <div>
            <strong className="text-slate-900 dark:text-white">
              Do ₹29 bonus credits expire?
            </strong>
            <p className="mt-1">
              No! Bonus credits from ₹29, ₹99, or ₹199 packs stay in your wallet until you use them,
              and your daily 2 free credits are always used first.
            </p>
          </div>
          <div>
            <strong className="text-slate-900 dark:text-white">
              How do I pay?
            </strong>
            <p className="mt-1">
              Powered by Razorpay—pay easily with UPI (GPay, PhonePe, Paytm), Debit/Credit Cards,
              or NetBanking.
            </p>
          </div>
          <div>
            <strong className="text-slate-900 dark:text-white">
              Will reducing tokens break my coding prompt?
            </strong>
            <p className="mt-1">
              No—our engine keeps code blocks, variable names, and constraints intact, and shows
              you a word-by-word green/red Diff so you can double-check before copying.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
