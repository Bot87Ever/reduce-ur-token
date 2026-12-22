"use client";

import {
  ArrowRight,
  Check,
  Copy,
  Eye,
  HelpCircle,
  KeyRound,
  Loader2,
  Scissors,
  Sparkles,
  Trash2,
  Wand2,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { captureEvent } from "@/lib/analytics";
import { authFetch } from "@/lib/authClient";
import type { ReductionMode } from "@/lib/reducer";
import { countTokens, type TargetModel } from "@/lib/tokenizer";
import { DiffViewer } from "./DiffViewer";
import { useWallet } from "./WalletProvider";

const SAMPLE_PROMPTS: Array<{ label: string; target: TargetModel; text: string }> = [
  {
    label: "Student Coding Assignment",
    target: "claude",
    text: `Hello Claude! Please kindly act as a world-class senior software engineer and help me carefully understand how to build a clean React login page.

==================================================
It is very important that you include form validation for email and password fields, and please make sure that you explain everything step by step in order to make sure that a beginner can understand it easily!

Also, please do not forget to handle loading states and error messages cleanly. Thank you so much in advance!!!`,
  },
  {
    label: "Bloated JSON + Rules",
    target: "cursor",
    text: `Please make sure you follow this configuration carefully when generating the API response for our student dashboard project:

\`\`\`json
{
  "project": "reduce-ur-token",
  "version": 1,
  "rules": [
    "always validate inputs",
    "return clean json",
    "never leak secret keys"
  ],
  "limits": {
    "guest": 2,
    "dailyFree": 2
  }
}
\`\`\`

--------------------------------------------------
In order to make sure that the endpoint is super fast, please kindly keep the code minimal and do not add unnecessary dependencies. Thanks!`,
  },
  {
    label: "Essay / Study Summary",
    target: "chatgpt",
    text: `Hi ChatGPT, I would really appreciate it if you could please summarize my operating systems notes below into short bullet points for exam revision. Please make sure that you do not skip any important definitions, and at this point in time please keep each bullet under 15 words so I can memorize it fast for tomorrow's test!`,
  },
];

export function StudioApp() {
  const { wallet, guest, configured, refresh, openUpgrade } = useWallet();

  const [tab, setTab] = useState<"reduce" | "maker">("reduce");
  const [targetOverride, setTargetOverride] = useState<TargetModel | null>(null);
  const [modeOverride, setModeOverride] = useState<ReductionMode | null>(null);
  const target: TargetModel =
    targetOverride ?? wallet?.preferences?.defaultTarget ?? "claude";
  const mode: ReductionMode =
    modeOverride ?? wallet?.preferences?.defaultMode ?? "lossless";
  const setTarget = (val: TargetModel) => setTargetOverride(val);
  const setMode = (val: ReductionMode) => setModeOverride(val);
  const [makerStyle, setMakerStyle] = useState<"concise" | "structured" | "coding">(
    "structured"
  );

  const [input, setInput] = useState("");
  const [idea, setIdea] = useState("");
  const [output, setOutput] = useState("");
  const [resultView, setResultView] = useState<"output" | "diff">("output");
  const [showBeginnerGuide, setShowBeginnerGuide] = useState(true);
  const [showByok, setShowByok] = useState(false);
  const [byokKey, setByokKey] = useState("");

  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [signInGateOpen, setSignInGateOpen] = useState(false);
  const [notes, setNotes] = useState<string[]>([]);
  const [stats, setStats] = useState<{
    tokensBefore: number;
    tokensAfter: number;
    tokensSaved: number;
    percentSaved: number;
    inrSaved100Runs: number;
  } | null>(null);
  const [engineUsed, setEngineUsed] = useState<string | null>(null);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      const savedKey = localStorage.getItem("rut_byok_gemini") || "";
      if (savedKey) setByokKey(savedKey);

      const hiddenGuide = localStorage.getItem("rut_hide_guide");
      if (hiddenGuide === "1") setShowBeginnerGuide(false);
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  const liveInputTokens = useMemo(
    () => countTokens(tab === "reduce" ? input : idea, target),
    [tab, input, idea, target]
  );

  const handleSaveByok = (val: string) => {
    setByokKey(val);
    if (val.trim()) {
      localStorage.setItem("rut_byok_gemini", val.trim());
    } else {
      localStorage.removeItem("rut_byok_gemini");
    }
  };

  const handleReduce = async () => {
    if (!input.trim()) {
      setErrorMsg("Paste a prompt or click one of the sample buttons above.");
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    captureEvent("reduce_clicked", { mode, target });

    try {
      const res = await authFetch("/api/optimize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input,
          mode,
          target,
          byokGeminiKey: byokKey.trim() || undefined,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        if (data.code === "REQUIRE_SIGNIN") {
          setSignInGateOpen(true);
        } else if (data.code === "DAILY_LIMIT_REACHED") {
          openUpgrade("limit");
        }
        setErrorMsg(data.error || "Could not reduce prompt.");
        return;
      }

      setOutput(data.output);
      setStats(data.stats);
      setNotes(data.notes ?? []);
      setEngineUsed(data.engineUsed);
      void refresh();
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleGenerate = async () => {
    if (!idea.trim()) {
      setErrorMsg("Type a short 1-line idea first!");
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    captureEvent("generate_clicked", { target, style: makerStyle });

    try {
      const res = await authFetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idea,
          target,
          style: makerStyle,
          byokGeminiKey: byokKey.trim() || undefined,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        if (data.code === "REQUIRE_SIGNIN") {
          setSignInGateOpen(true);
        } else if (data.code === "DAILY_LIMIT_REACHED") {
          openUpgrade("limit");
        }
        setErrorMsg(data.error || "Could not generate prompt.");
        return;
      }

      setOutput(data.output);
      setStats({
        tokensBefore: countTokens(idea, target),
        tokensAfter: data.outputTokens,
        tokensSaved: 0,
        percentSaved: 0,
        inrSaved100Runs: 0,
      });
      setNotes([`Generated clean ${target.toUpperCase()} prompt`]);
      setEngineUsed(data.engineUsed);
      setResultView("output");
      void refresh();
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!output) return;
    await navigator.clipboard.writeText(output);
    setCopied(true);
    captureEvent("copied_output", { tab, target });
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
      {/* Status Banner if env keys are still being connected */}
      {!configured.ai && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300/60 bg-amber-50 px-4 py-2.5 text-xs text-amber-800 dark:border-amber-700/40 dark:bg-amber-950/30 dark:text-amber-200">
          <span>
            <strong>Local Preview Mode:</strong> Format-Only + Smart Rule Engine are active. Add{" "}
            <code className="rounded bg-amber-200/60 px-1 py-0.5 dark:bg-amber-900/60">
              GEMINI_API_KEY
            </code>{" "}
            in <code className="rounded bg-amber-200/60 px-1 py-0.5 dark:bg-amber-900/60">.env.local</code>{" "}
            (or paste your free key below) for full AI compression.
          </span>
          <button
            onClick={() => setShowByok((s) => !s)}
            className="font-semibold underline"
          >
            Paste Free Gemini Key
          </button>
        </div>
      )}

      {/* Hero Header */}
      <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-indigo-500/10 px-3 py-1 text-xs font-semibold text-indigo-600 dark:text-indigo-300">
            <Sparkles className="h-3.5 w-3.5" />
            Built for Students, Claude & Cursor Users
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            Shrink Your AI Prompts. Save Up to 60% Tokens.
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
            AI tools count every space, filler word, and line break as tokens. Paste any prompt to
            cut wasted tokens without losing meaning—or generate a clean prompt from scratch.
          </p>
        </div>

        {/* Quick Wallet Pill */}
        <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs">
            <div className="text-slate-500 dark:text-slate-400">
              {wallet ? "Your Wallet" : "Guest Trial"}
            </div>
            <div className="font-bold text-slate-900 dark:text-white">
              {wallet
                ? `${wallet.dailyCreditsLeft} daily + ${wallet.bonusCredits} bonus`
                : `${guest?.remaining ?? 2} of 2 free tries left`}
            </div>
          </div>
          <button
            onClick={() => openUpgrade("manual")}
            className="ml-2 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500"
          >
            +₹29 Top-Up
          </button>
        </div>
      </div>

      {/* Beginner 3-step explainer */}
      {showBeginnerGuide && (
        <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
          <div className="mb-2 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              <HelpCircle className="h-4 w-4" />
              New to tokens? 3 simple steps
            </span>
            <button
              onClick={() => {
                setShowBeginnerGuide(false);
                localStorage.setItem("rut_hide_guide", "1");
              }}
              className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              Hide tip
            </button>
          </div>
          <div className="grid gap-3 text-xs text-slate-600 dark:text-slate-300 sm:grid-cols-3">
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950/60">
              <strong className="text-slate-900 dark:text-white">1. Paste or Pick Sample</strong>
              <p className="mt-0.5">
                Paste your long prompt for Claude, ChatGPT, or Cursor—or click a sample below.
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950/60">
              <strong className="text-slate-900 dark:text-white">2. Choose Mode</strong>
              <p className="mt-0.5">
                <strong>Format-Only</strong> is free forever (0 words changed).{" "}
                <strong>Lossless AI</strong> removes fluff for 30–60% savings.
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950/60">
              <strong className="text-slate-900 dark:text-white">3. Copy & Save Limits</strong>
              <p className="mt-0.5">
                Check the green/red diff to verify nothing important disappeared, then copy in 1 click!
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Top Controls: Studio Tabs + Target AI */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
          <button
            onClick={() => {
              setTab("reduce");
              setErrorMsg(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === "reduce"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
            }`}
          >
            <Scissors className="h-4 w-4" />
            Reduce Token
          </button>
          <button
            onClick={() => {
              setTab("maker");
              setErrorMsg(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === "maker"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
            }`}
          >
            <Wand2 className="h-4 w-4" />
            Prompt Maker
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Target AI:
          </span>
          {(["claude", "chatgpt", "gemini", "cursor"] as TargetModel[]).map((m) => (
            <button
              key={m}
              onClick={() => setTarget(m)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold capitalize transition ${
                target === m
                  ? "border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-500/15 dark:text-indigo-300"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Mode Selector (for Reduce tab) */}
      {tab === "reduce" ? (
        <div className="mb-5 grid gap-3 sm:grid-cols-3">
          {[
            {
              id: "format_only" as ReductionMode,
              title: "Format-Only",
              badge: "FREE FOREVER (0 credits)",
              desc: "Strips extra spaces, blank lines & pretty JSON. Never changes a single word.",
            },
            {
              id: "lossless" as ReductionMode,
              title: "Lossless AI",
              badge: "1 CREDIT • RECOMMENDED",
              desc: "Removes polite fluff & wordy phrases while keeping every instruction intact.",
            },
            {
              id: "ultra_dense" as ReductionMode,
              title: "Ultra-Dense AI",
              badge: "1 CREDIT • MAX SAVINGS",
              desc: "Converts long paragraphs into ultra-compact directives (40–65% fewer tokens).",
            },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setMode(item.id)}
              className={`rounded-2xl border p-3.5 text-left transition ${
                mode === item.id
                  ? "border-indigo-500 bg-indigo-50/70 ring-2 ring-indigo-500/20 dark:border-indigo-400 dark:bg-indigo-950/30"
                  : "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  {item.title}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    item.id === "format_only"
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                  }`}
                >
                  {item.badge}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                {item.desc}
              </p>
            </button>
          ))}
        </div>
      ) : (
        <div className="mb-5 flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Prompt Style:
          </span>
          {(
            [
              { id: "structured", label: "Structured (Role + Rules + Output)" },
              { id: "concise", label: "Ultra-Short (Minimum Tokens)" },
              { id: "coding", label: "Coding / Debugging Prompt" },
            ] as const
          ).map((s) => (
            <button
              key={s.id}
              onClick={() => setMakerStyle(s.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                makerStyle === s.id
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}

      {/* Main Dual-Pane Workspace */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Left: Input Card */}
        <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {tab === "reduce" ? "Original Prompt" : "Your Rough Idea"}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Live count:{" "}
                <strong className="text-slate-800 dark:text-slate-200">
                  {liveInputTokens.toLocaleString()} tokens
                </strong>{" "}
                ({(tab === "reduce" ? input : idea).length} chars)
              </p>
            </div>

            {(tab === "reduce" ? input : idea) && (
              <button
                onClick={() => {
                  if (tab === "reduce") setInput("");
                  else setIdea("");
                  setOutput("");
                  setStats(null);
                }}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <Trash2 className="h-3.5 w-3.5" /> Clear
              </button>
            )}
          </div>

          {tab === "reduce" && (
            <div className="mb-3 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-slate-400">
                Try sample:
              </span>
              {SAMPLE_PROMPTS.map((sample) => (
                <button
                  key={sample.label}
                  onClick={() => {
                    setInput(sample.text);
                    setTarget(sample.target);
                    setErrorMsg(null);
                    captureEvent("sample_used", { sample: sample.label });
                  }}
                  className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-indigo-300"
                >
                  {sample.label}
                </button>
              ))}
            </div>
          )}

          {tab === "reduce" ? (
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Paste your long Claude, ChatGPT, or Cursor prompt here..."
              rows={12}
              className="w-full flex-1 resize-y rounded-xl border border-slate-200 bg-slate-50 p-3.5 font-mono text-xs leading-relaxed text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 sm:text-sm"
            />
          ) : (
            <textarea
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
              placeholder='Example: "Build a student expense tracker in React with Tailwind and local storage, explain simply"'
              rows={10}
              className="w-full flex-1 resize-y rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
            />
          )}

          {/* Optional BYOK toggle */}
          <div className="mt-3">
            <button
              type="button"
              onClick={() => setShowByok((s) => !s)}
              className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-300"
            >
              <KeyRound className="h-3.5 w-3.5" />
              {byokKey
                ? "Using your own Gemini API key (0 credits used)"
                : "Have your own free Gemini key? Use 0 credits"}
            </button>

            {showByok && (
              <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Optional Personal Gemini API Key (stored only in your browser):
                </label>
                <input
                  type="password"
                  value={byokKey}
                  onChange={(e) => handleSaveByok(e.target.value)}
                  placeholder="AIzaSy..."
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
            )}
          </div>

          {errorMsg && (
            <div className="mt-3 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          <button
            onClick={tab === "reduce" ? handleReduce : handleGenerate}
            disabled={loading}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {tab === "reduce" ? "Shrinking Tokens..." : "Crafting Prompt..."}
              </>
            ) : (
              <>
                <Zap className="h-4 w-4" />
                {tab === "reduce"
                  ? mode === "format_only" || byokKey
                    ? "Reduce Tokens (Free • 0 Credits)"
                    : "Reduce Tokens (1 Credit)"
                  : byokKey
                    ? "Generate Optimized Prompt (0 Credits)"
                    : "Generate Optimized Prompt (1 Credit)"}
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>

        {/* Right: Output & Savings Card */}
        <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {tab === "reduce" ? "Reduced Output" : "Generated Prompt"}
              </h2>
              {stats ? (
                <p className="text-xs text-emerald-600 dark:text-emerald-400">
                  <strong>
                    {stats.tokensBefore} → {stats.tokensAfter} tokens
                  </strong>
                  {tab === "reduce" && stats.tokensSaved > 0 && (
                    <span>
                      {" "}
                      • <strong>-{stats.percentSaved}% saved</strong> (
                      {stats.tokensSaved} tokens cut!)
                    </span>
                  )}
                </p>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Your token savings & diff will appear here
                </p>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {tab === "reduce" && output && (
                <div className="inline-flex rounded-lg border border-slate-200 p-0.5 text-xs dark:border-slate-700">
                  <button
                    onClick={() => setResultView("output")}
                    className={`rounded-md px-2.5 py-1 font-medium ${
                      resultView === "output"
                        ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    Clean
                  </button>
                  <button
                    onClick={() => setResultView("diff")}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium ${
                      resultView === "diff"
                        ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    <Eye className="h-3 w-3" /> Diff
                  </button>
                </div>
              )}

              <button
                onClick={handleCopy}
                disabled={!output}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-200 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-500" /> Copied!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Stats Highlight Bar */}
          {stats && tab === "reduce" && (
            <div className="mb-3 grid grid-cols-3 gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5 text-center dark:border-emerald-900/50 dark:bg-emerald-950/25">
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Tokens Cut
                </div>
                <div className="text-base font-extrabold text-emerald-700 dark:text-emerald-300">
                  {stats.tokensSaved}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Reduction
                </div>
                <div className="text-base font-extrabold text-emerald-700 dark:text-emerald-300">
                  {stats.percentSaved}%
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Est. Saved / 100 runs
                </div>
                <div className="text-base font-extrabold text-emerald-700 dark:text-emerald-300">
                  ₹{stats.inrSaved100Runs.toFixed(2)}
                </div>
              </div>
            </div>
          )}

          <div className="min-h-[290px] flex-1 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
            {!output ? (
              <div className="flex h-full min-h-[250px] flex-col items-center justify-center text-center text-xs text-slate-400">
                <Scissors className="mb-2 h-8 w-8 opacity-40" />
                <p>Click &ldquo;Reduce Tokens&rdquo; or &ldquo;Generate&rdquo; to see results here.</p>
              </div>
            ) : resultView === "diff" && tab === "reduce" ? (
              <DiffViewer before={input} after={output} />
            ) : (
              <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-slate-900 dark:text-slate-100 sm:text-sm">
                {output}
              </pre>
            )}
          </div>

          {notes.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <div className="flex flex-wrap gap-1.5">
                {notes.map((n) => (
                  <span
                    key={n}
                    className="rounded-md bg-slate-100 px-2 py-0.5 dark:bg-slate-800"
                  >
                    ✓ {n}
                  </span>
                ))}
              </div>
              {engineUsed && (
                <span className="font-mono text-[10px] opacity-75">
                  engine: {engineUsed}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Sign-In Gate Modal after 2 free guest tries */}
      {signInGateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
              <Sparkles className="h-6 w-6" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white">
              Free Guest Tries Complete!
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              You&apos;ve used your 2 free guest prompts. Sign in free in 10 seconds to unlock{" "}
              <strong>2 daily AI credits every day</strong> + save your prompt history!
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <Link
                href="/login"
                className="inline-flex w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-500"
              >
                Sign In Free (Google / Email)
              </Link>
              <button
                onClick={() => setSignInGateOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Keep using Format-Only mode (Free forever)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
