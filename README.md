# reduce-ur-token

**Shrink AI prompts by 30–60% without losing meaning.**  
Built for students, developers, and everyday users of **Claude, ChatGPT, Gemini, and Cursor** to save token limits, cut API costs, and craft cleaner prompts faster.

**Live App:** [reduce-ur-token.vercel.app](https://reduce-ur-token.vercel.app)

---

## Core Features

- **3-Mode Token Reducer**
  - **Format-Only (Free Forever):** Deterministically removes extra spaces, blank lines, decorative dividers, and pretty-printed JSON indentation without changing a single word (`0` credits).
  - **Lossless AI:** Strips conversational fluff and wordy phrasing while preserving all constraints, variables, and code blocks.
  - **Ultra-Dense AI:** Rewrites verbose prompts into compact, high-signal directives for maximum token savings.
- **Prompt Maker:** Converts a 1-line idea into a structured, already token-efficient prompt tailored for Claude, ChatGPT, Gemini, or Cursor.
- **Live Token Counter & Word Diff:** Real BPE token counting (`js-tiktoken`), `%` reduction stats, estimated `₹` savings per 100 runs, and green/red word diff inspection.
- **Student-Friendly Credit Wallet**
  - **2 free guest tries** without sign-in.
  - **2 fresh daily AI credits** after free sign-in.
  - **Razorpay Top-Ups & Passes:** `₹29` Quick Top-Up (+25 bonus credits), `₹99` Weekly Pass (+200 credits / 7 days), and `₹199` Monthly Pro (+1,000 credits / 30 days) with HMAC signature + webhook fulfillment.
- **Profile, History & Theme:** Searchable prompt history, order receipts, dark/light/system theme toggle, default preferences, and optional personal Gemini key (BYOK, stored only in browser).
- **Founder Control Room (`/admin`):** Tracks total `₹` revenue, paid orders, user balances, upgrade clicks, global tokens saved, and backend AI API quota usage alongside PostHog & Vercel Analytics.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| Framework | Next.js 16 (App Router, TypeScript, Tailwind CSS v4) |
| Tokenization & Diff | `js-tiktoken`, `diff` |
| Auth & Database | Supabase (PostgreSQL + Row Level Security + SSR Auth) |
| AI Engines | Google Gemini API (primary) + Groq API (fallback) + Local deterministic engine |
| Payments | Razorpay Orders, HMAC Verification & Webhooks |
| Analytics | PostHog + Vercel Web Analytics + Custom Admin Ledger |

---

## Project Structure

```text
src/
├── app/
│   ├── admin/              # Founder dashboard (revenue, users, API credit monitor)
│   ├── api/
│   │   ├── admin/          # Admin stats & passphrase unlock
│   │   ├── auth/           # Server-side login, signup & logout routes
│   │   ├── generate/       # Prompt Maker API
│   │   ├── history/[id]/   # Delete prompt run
│   │   ├── me/             # User wallet, history, orders & preferences
│   │   ├── optimize/       # 3-mode prompt reduction API
│   │   ├── razorpay/       # Order creation, signature verification & webhook
│   │   └── track/          # Funnel click event logger
│   ├── auth/callback/      # OAuth & email confirmation callback
│   ├── login/              # Sign-in / sign-up page
│   ├── pricing/            # Free, ₹29, ₹99 & ₹199 plans + FAQ
│   └── profile/            # Wallet, history search, orders & settings
├── components/             # Studio, Navbar, DiffViewer, UpgradeModal, Theme & Wallet providers
└── lib/                    # Tokenizer, reduction engine, credit wallet, Razorpay fulfillment, Supabase helpers
supabase/
└── schema.sql              # Tables, triggers & RLS policies
```

---

## Local Development

```bash
npm install
npm run dev
```

1. Run `supabase/schema.sql` in your Supabase SQL Editor.
2. Configure your Supabase, Gemini, PostHog, Razorpay, and Admin environment variables locally in `.env.local` (git-ignored) or in your hosting provider's dashboard.
3. Verify production readiness with:

```bash
npm run lint
npm run build
```
