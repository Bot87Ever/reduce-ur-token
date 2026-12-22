"use client";

import {
  Check,
  Coins,
  Copy,
  CreditCard,
  History,
  LogOut,
  Save,
  Search,
  Settings,
  Sparkles,
  Trash2,
  User as UserIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useTheme, type ThemeMode } from "@/components/ThemeProvider";
import { useWallet } from "@/components/WalletProvider";
import { authFetch, setStoredAccessToken } from "@/lib/authClient";
import type { UserWallet } from "@/lib/credits";
import type { ReductionMode } from "@/lib/reducer";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { TargetModel } from "@/lib/tokenizer";

function ProfileSettingsForm({
  wallet,
  onSaved,
  onSignOut,
}: {
  wallet: UserWallet;
  onSaved: () => void;
  onSignOut: () => void;
}) {
  const { theme, setTheme } = useTheme();
  const [fullName, setFullName] = useState(wallet.fullName ?? "");
  const [defaultTarget, setDefaultTarget] = useState<TargetModel>(
    wallet.preferences?.defaultTarget ?? "claude"
  );
  const [defaultMode, setDefaultMode] = useState<ReductionMode>(
    wallet.preferences?.defaultMode ?? "lossless"
  );
  const [byokKey, setByokKey] = useState(() =>
    typeof window !== "undefined"
      ? localStorage.getItem("rut_byok_gemini") || ""
      : ""
  );
  const [saving, setSaving] = useState(false);
  const [saveNote, setSaveNote] = useState<string | null>(null);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveNote(null);

    if (byokKey.trim()) {
      localStorage.setItem("rut_byok_gemini", byokKey.trim());
    } else {
      localStorage.removeItem("rut_byok_gemini");
    }

    const res = await authFetch("/api/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName,
        preferences: {
          theme,
          defaultTarget,
          defaultMode,
        },
      }),
    });

    setSaving(false);
    if (res.ok) {
      setSaveNote("Settings saved!");
      onSaved();
    } else {
      setSaveNote("Could not save settings right now.");
    }
  };

  return (
    <form
      onSubmit={handleSaveSettings}
      className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Display Name
          </label>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Theme Preference
          </label>
          <div className="flex gap-2">
            {(["dark", "light", "system"] as ThemeMode[]).map((t) => (
              <button
                type="button"
                key={t}
                onClick={() => setTheme(t)}
                className={`flex-1 rounded-xl border px-3 py-2 text-xs font-semibold capitalize ${
                  theme === t
                    ? "border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                    : "border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Default Target AI
          </label>
          <select
            value={defaultTarget}
            onChange={(e) => setDefaultTarget(e.target.value as TargetModel)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value="claude">Claude</option>
            <option value="chatgpt">ChatGPT</option>
            <option value="gemini">Gemini</option>
            <option value="cursor">Cursor</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Default Reduction Mode
          </label>
          <select
            value={defaultMode}
            onChange={(e) => setDefaultMode(e.target.value as ReductionMode)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value="format_only">Format-Only (Free Forever)</option>
            <option value="lossless">Lossless AI</option>
            <option value="ultra_dense">Ultra-Dense AI</option>
          </select>
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
          Personal Gemini API Key (Optional — saved only in your browser for 0-credit runs)
        </label>
        <input
          type="password"
          value={byokKey}
          onChange={(e) => setByokKey(e.target.value)}
          placeholder="AIzaSy..."
          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
        />
      </div>

      {saveNote && (
        <div className="rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
          {saveNote}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-500 disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          {saving ? "Saving..." : "Save Settings"}
        </button>

        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-2 rounded-xl border border-rose-300 px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-800/60 dark:text-rose-400 dark:hover:bg-rose-950/30"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </form>
  );
}

export default function ProfilePage() {
  const router = useRouter();
  const { loading, wallet, history, orders, refresh, openUpgrade } = useWallet();

  const [activeTab, setActiveTab] = useState<"history" | "orders" | "settings">(
    "history"
  );
  const [search, setSearch] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredHistory = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return history;
    return history.filter(
      (item) =>
        item.input_text.toLowerCase().includes(q) ||
        item.output_text.toLowerCase().includes(q) ||
        item.target_model.toLowerCase().includes(q)
    );
  }, [history, search]);

  const handleCopy = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleDeleteHistory = async (id: string) => {
    const res = await authFetch(`/api/history/${id}`, { method: "DELETE" });
    if (res.ok) {
      void refresh();
    }
  };

  const handleSignOut = async () => {
    setStoredAccessToken(null);
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut().catch(() => null);
    }
    await refresh();
    router.push("/");
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 text-center text-sm text-slate-500">
        Loading your profile...
      </div>
    );
  }

  if (!wallet) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <UserIcon className="mx-auto mb-3 h-10 w-10 text-indigo-500" />
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Sign in to view your Profile & History
          </h1>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Track your daily credits, saved prompts, lifetime tokens saved, and ₹29 / ₹99 / ₹199
            orders in one place.
          </p>
          <Link
            href="/login"
            className="mt-5 inline-flex w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-500"
          >
            Sign In Free
          </Link>
        </div>
      </div>
    );
  }

  const initials = (wallet.fullName || wallet.email || "U")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      {/* Profile Hero Card */}
      <div className="mb-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-lg font-extrabold text-white">
              {initials}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
                  {wallet.fullName || "Builder"}
                </h1>
                <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-bold uppercase text-indigo-600 dark:text-indigo-300">
                  {wallet.plan === "free"
                    ? "Free Plan"
                    : wallet.plan === "weekly_99"
                      ? "Weekly Pass (₹99)"
                      : "Monthly Pro (₹199)"}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {wallet.email}
              </p>
              {wallet.planExpiresAt && (
                <p className="mt-0.5 text-[11px] text-emerald-600 dark:text-emerald-400">
                  Pass active until{" "}
                  {new Date(wallet.planExpiresAt).toLocaleDateString()}
                </p>
              )}
            </div>
          </div>

          <button
            onClick={() => openUpgrade("manual")}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-500"
          >
            <Sparkles className="h-4 w-4" />
            Add Credits (₹29 / ₹99 / ₹199)
          </button>
        </div>

        {/* 4 Profile Stat Cards */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-950/60">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Daily Free Credits
            </div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
              {wallet.dailyCreditsLeft} / 2
            </div>
          </div>
          <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-950/60">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Bonus Purchased Credits
            </div>
            <div className="mt-1 text-2xl font-extrabold text-indigo-600 dark:text-indigo-400">
              {wallet.bonusCredits}
            </div>
          </div>
          <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-950/60">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Prompts Run
            </div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
              {wallet.totalPromptsRun}
            </div>
          </div>
          <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-950/60">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Lifetime Tokens Saved
            </div>
            <div className="mt-1 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
              {wallet.totalTokensSaved.toLocaleString()}
            </div>
          </div>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="mb-5 flex flex-wrap gap-2">
        {[
          { id: "history" as const, label: `Prompt History (${history.length})`, icon: History },
          { id: "orders" as const, label: `Orders & Credits (${orders.length})`, icon: CreditCard },
          { id: "settings" as const, label: "Settings & Theme", icon: Settings },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                activeTab === t.id
                  ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* History Tab */}
      {activeTab === "history" && (
        <div className="space-y-4">
          <div className="relative">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search your saved prompts..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
            />
          </div>

          {filteredHistory.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-xs text-slate-500 dark:border-slate-700">
              No prompt history yet. Go to{" "}
              <Link href="/" className="font-semibold text-indigo-500 underline">
                Studio
              </Link>{" "}
              and reduce or generate a prompt!
            </div>
          ) : (
            filteredHistory.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-indigo-500/15 px-2 py-0.5 font-semibold uppercase text-indigo-600 dark:text-indigo-300">
                      {item.action_type === "reduce" ? item.mode : "prompt maker"}
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium capitalize text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {item.target_model}
                    </span>
                    {item.tokens_saved > 0 && (
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                        {item.tokens_before} → {item.tokens_after} tokens (-{item.tokens_saved})
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-slate-400">
                    <span>{new Date(item.created_at).toLocaleString()}</span>
                    <button
                      onClick={() => handleCopy(item.id, item.output_text)}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
                    >
                      {copiedId === item.id ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-500" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" /> Copy
                        </>
                      )}
                    </button>
                    <button
                      onClick={() => handleDeleteHistory(item.id)}
                      aria-label="Delete item"
                      className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950/60">
                    <div className="mb-1 text-[10px] font-bold uppercase text-slate-400">
                      Input
                    </div>
                    <p className="line-clamp-4 whitespace-pre-wrap font-mono text-xs text-slate-600 dark:text-slate-400">
                      {item.input_text}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950/60">
                    <div className="mb-1 text-[10px] font-bold uppercase text-emerald-500">
                      Output
                    </div>
                    <p className="line-clamp-4 whitespace-pre-wrap font-mono text-xs text-slate-900 dark:text-slate-100">
                      {item.output_text}
                    </p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Orders Tab */}
      {activeTab === "orders" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Your Credit Top-Ups & Subscriptions
            </h2>
            <button
              onClick={() => openUpgrade("manual")}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              <Coins className="h-3.5 w-3.5" /> Buy ₹29 Pack
            </button>
          </div>

          {orders.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              No purchases yet. Your daily 2 credits reset automatically every 24 hours.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                    <th className="py-2 pr-4">Date</th>
                    <th className="py-2 pr-4">Plan</th>
                    <th className="py-2 pr-4">Amount</th>
                    <th className="py-2 pr-4">Credits</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {orders.map((ord) => (
                    <tr key={ord.id}>
                      <td className="py-2.5 pr-4">
                        {new Date(ord.created_at).toLocaleDateString()}
                      </td>
                      <td className="py-2.5 pr-4 font-semibold">{ord.plan_id}</td>
                      <td className="py-2.5 pr-4">₹{ord.amount_inr}</td>
                      <td className="py-2.5 pr-4">+{ord.credits_granted}</td>
                      <td className="py-2.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            ord.status === "paid"
                              ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                              : "bg-amber-500/15 text-amber-600 dark:text-amber-300"
                          }`}
                        >
                          {ord.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Settings Tab */}
      {activeTab === "settings" && (
        <ProfileSettingsForm
          key={wallet.userId}
          wallet={wallet}
          onSaved={() => void refresh()}
          onSignOut={handleSignOut}
        />
      )}
    </div>
  );
}
