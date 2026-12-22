"use client";

import {
  Activity,
  Cpu,
  ExternalLink,
  IndianRupee,
  Lock,
  MousePointerClick,
  RefreshCw,
  Shield,
  Sparkles,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { authFetch } from "@/lib/authClient";

interface AdminStatsResponse {
  configured: boolean;
  providers?: {
    geminiConfigured: boolean;
    groqConfigured: boolean;
    razorpayConfigured: boolean;
    posthogConfigured: boolean;
  };
  summary: {
    totalUsers: number;
    totalRuns: number;
    totalTokensSaved: number;
    totalRevenueInr: number;
    paidOrdersCount: number;
    upgradeClicks: number;
    dailyApiRequestsToday: number;
    dailyApiCap: number;
    apiInputTokensToday: number;
    apiOutputTokensToday: number;
  };
  recentUsers: Array<{
    id: string;
    email: string | null;
    full_name: string | null;
    plan: string;
    daily_credits_left: number;
    bonus_credits: number;
    total_prompts_run: number;
    total_tokens_saved: number;
    created_at: string;
  }>;
  recentRuns: Array<{
    id: string;
    user_id: string | null;
    action_type: string;
    mode: string;
    target_model: string;
    tokens_before: number;
    tokens_after: number;
    tokens_saved: number;
    engine_used: string;
    created_at: string;
  }>;
  recentOrders: Array<{
    id: string;
    user_id: string;
    plan_id: string;
    amount_inr: number;
    credits_granted: number;
    status: string;
    created_at: string;
  }>;
  recentEvents: Array<{
    id: string;
    event_name: string;
    metadata: Record<string, unknown>;
    created_at: string;
  }>;
}

export default function AdminPage() {
  const [stats, setStats] = useState<AdminStatsResponse | null>(null);
  const [locked, setLocked] = useState(false);
  const [secretInput, setSecretInput] = useState("");
  const [unlockErr, setUnlockErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchStats = useCallback(async () => {
    const res = await authFetch("/api/admin/stats", { cache: "no-store" });
    if (res.status === 403) {
      return { locked: true as const, data: null };
    }
    if (res.ok) {
      const data = (await res.json()) as AdminStatsResponse;
      return { locked: false as const, data };
    }
    return { locked: false as const, data: null };
  }, []);

  const loadStats = useCallback(async () => {
    setLoading(true);
    try {
      const result = await fetchStats();
      setLocked(result.locked);
      setStats(result.data);
    } finally {
      setLoading(false);
    }
  }, [fetchStats]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await fetchStats();
        if (cancelled) return;
        setLocked(result.locked);
        setStats(result.data);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchStats]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnlockErr(null);
    const res = await fetch("/api/admin/unlock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret: secretInput }),
    });
    if (res.ok) {
      await loadStats();
    } else {
      setUnlockErr(
        "Wrong admin key, or ADMIN_SECRET is not set. You can also sign in with your ADMIN_EMAILS Google account."
      );
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-slate-500">
        Loading Founder Admin Dashboard...
      </div>
    );
  }

  if (locked) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <form
          onSubmit={handleUnlock}
          className="rounded-3xl border border-slate-200 bg-white p-7 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <Lock className="mx-auto mb-3 h-10 w-10 text-amber-500" />
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Founder Admin Access
          </h1>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Sign in with your <code className="font-semibold">ADMIN_EMAILS</code> account, or
            enter your <code className="font-semibold">ADMIN_SECRET</code> passphrase below.
          </p>
          <input
            type="password"
            value={secretInput}
            onChange={(e) => setSecretInput(e.target.value)}
            placeholder="Enter ADMIN_SECRET"
            className="mt-4 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
          {unlockErr && (
            <p className="mt-2 text-xs text-rose-500">{unlockErr}</p>
          )}
          <button
            type="submit"
            className="mt-4 w-full rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-white hover:bg-amber-400"
          >
            Unlock Dashboard
          </button>
        </form>
      </div>
    );
  }

  if (!stats) return null;

  const capPercent = Math.min(
    100,
    Math.round(
      (stats.summary.dailyApiRequestsToday / Math.max(1, stats.summary.dailyApiCap)) *
        100
    )
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-600 dark:text-amber-300">
            <Shield className="h-3.5 w-3.5" />
            Founder Control Room
          </div>
          <h1 className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            reduce-ur-token — Live Money, Users & Our AI Credits
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="https://us.posthog.com"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            PostHog Clicks <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <a
            href="https://dashboard.razorpay.com"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            Razorpay Payouts <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <button
            onClick={() => void loadStats()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        </div>
      </div>

      {/* Top KPI Cards */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Revenue Earned</span>
            <IndianRupee className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">
            ₹{stats.summary.totalRevenueInr.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            {stats.summary.paidOrdersCount} paid orders
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Signed-Up Users</span>
            <Users className="h-4 w-4 text-indigo-500" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">
            {stats.summary.totalUsers}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            {stats.summary.totalRuns} total prompts run
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Upgrade / Buy Clicks</span>
            <MousePointerClick className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">
            {stats.summary.upgradeClicks}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            Tracks student buying demand
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Global Tokens Saved</span>
            <Sparkles className="h-4 w-4 text-violet-500" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">
            {stats.summary.totalTokensSaved.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            Across all users
          </div>
        </div>
      </div>

      {/* OUR AI Credits & Health Monitor */}
      <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cpu className="h-5 w-5 text-indigo-500" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Our Backend AI Credit Budget (Today&apos;s Free Quota Monitor)
            </h2>
          </div>
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {stats.summary.dailyApiRequestsToday} / {stats.summary.dailyApiCap} daily AI calls ({capPercent}%)
          </span>
        </div>

        <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className={`h-full rounded-full transition-all ${
              capPercent > 85
                ? "bg-rose-500"
                : capPercent > 60
                  ? "bg-amber-500"
                  : "bg-emerald-500"
            }`}
            style={{ width: `${capPercent}%` }}
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400">
          <span>
            Backend AI tokens used today:{" "}
            <strong>
              {stats.summary.apiInputTokensToday.toLocaleString()} in /{" "}
              {stats.summary.apiOutputTokensToday.toLocaleString()} out
            </strong>
          </span>

          {stats.providers && (
            <div className="flex flex-wrap gap-2">
              {[
                { name: "Gemini", ok: stats.providers.geminiConfigured },
                { name: "Groq Fallback", ok: stats.providers.groqConfigured },
                { name: "Razorpay", ok: stats.providers.razorpayConfigured },
                { name: "PostHog", ok: stats.providers.posthogConfigured },
              ].map((p) => (
                <span
                  key={p.name}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    p.ok
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                  }`}
                >
                  {p.name}: {p.ok ? "Connected" : "Not Set"}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Users & Orders Grids */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent Users */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
            Users & Credit Balances
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <th className="py-2 pr-3">User</th>
                  <th className="py-2 pr-3">Plan</th>
                  <th className="py-2 pr-3">Credits</th>
                  <th className="py-2">Saved</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {stats.recentUsers.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-slate-400">
                      No users signed up yet.
                    </td>
                  </tr>
                ) : (
                  stats.recentUsers.map((u) => (
                    <tr key={u.id}>
                      <td className="py-2 pr-3 font-medium">
                        {u.email || u.full_name || u.id.slice(0, 8)}
                      </td>
                      <td className="py-2 pr-3">{u.plan}</td>
                      <td className="py-2 pr-3">
                        {u.daily_credits_left}d + {u.bonus_credits}b
                      </td>
                      <td className="py-2 text-emerald-600 dark:text-emerald-400">
                        {u.total_tokens_saved}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Razorpay Orders */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
            Recent Payment Orders (₹29 / ₹99 / ₹199)
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Plan</th>
                  <th className="py-2 pr-3">₹</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {stats.recentOrders.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-slate-400">
                      No payment orders yet.
                    </td>
                  </tr>
                ) : (
                  stats.recentOrders.map((o) => (
                    <tr key={o.id}>
                      <td className="py-2 pr-3">
                        {new Date(o.created_at).toLocaleDateString()}
                      </td>
                      <td className="py-2 pr-3 font-medium">{o.plan_id}</td>
                      <td className="py-2 pr-3">₹{o.amount_inr}</td>
                      <td className="py-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            o.status === "paid"
                              ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                              : "bg-amber-500/15 text-amber-600 dark:text-amber-300"
                          }`}
                        >
                          {o.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Live Activity Feed */}
      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex items-center gap-2">
          <Activity className="h-4 w-4 text-indigo-500" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Recent Click & Prompt Events
          </h2>
        </div>
        <div className="space-y-2 text-xs">
          {stats.recentEvents.length === 0 ? (
            <p className="py-4 text-center text-slate-400">
              No tracked events yet.
            </p>
          ) : (
            stats.recentEvents.slice(0, 15).map((ev) => (
              <div
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-950/60"
              >
                <div className="flex items-center gap-2">
                  <span className="rounded bg-indigo-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-indigo-600 dark:text-indigo-300">
                    {ev.event_name}
                  </span>
                  <span className="font-mono text-[11px] text-slate-500">
                    {JSON.stringify(ev.metadata)}
                  </span>
                </div>
                <span className="text-[11px] text-slate-400">
                  {new Date(ev.created_at).toLocaleString()}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
