# `reduce-ur-token` — Step-by-Step ₹0 Live Launch Guide

Everything in this project is ready for **₹0 hosting & launch** on **GitHub + Vercel + Supabase + Google AI Studio + PostHog + Razorpay**.

---

## Step 1: Set Up Supabase (Database + Google/Email Login)
1. Open your **Supabase Dashboard** → select your project.
2. Go to **SQL Editor** → **New Query**.
3. Copy the entire contents of `supabase/schema.sql` and click **Run**.
4. Go to **Authentication → Providers**:
   - **Email** is enabled by default.
   - *(Optional)* Enable **Google** OAuth and paste your callback URL: `https://YOUR-APP.vercel.app/auth/callback` (and `http://localhost:3000/auth/callback` for local testing).
5. Go to **Project Settings → API** and copy:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` secret key → `SUPABASE_SERVICE_ROLE_KEY` *(keep secret!)*

---

## Step 2: Get Your Free AI Key (Google AI Studio)
1. Go to [Google AI Studio](https://aistudio.google.com/apikey) and sign in with your Google account.
2. Click **Create API key** (₹0, no credit card needed).
3. Copy it as `GEMINI_API_KEY`.
4. *(Optional backup)* Create a free key at [Groq Console](https://console.groq.com/keys) as `GROQ_API_KEY` in case Gemini ever hits a rate spike.

---

## Step 3: Get Your PostHog Key (Visitors & Clicks)
1. In your **PostHog** dashboard → **Project Settings**.
2. Copy the **Project API Key** (`phc_...`) as `NEXT_PUBLIC_POSTHOG_KEY`.
3. Set `NEXT_PUBLIC_POSTHOG_HOST=https://us.i.posthog.com` (as shown in your `us.posthog.com` URL).

---

## Step 4: Connect Razorpay (₹29 / ₹99 / ₹199 Plans)
1. Open **Razorpay Dashboard → Account & Settings → API Keys**.
2. Start in **Test Mode** (or **Live Mode** once KYC is active) and generate keys:
   - `Key Id` → `NEXT_PUBLIC_RAZORPAY_KEY_ID`
   - `Key Secret` → `RAZORPAY_KEY_SECRET`
3. Under **Account & Settings → Webhooks**, add a webhook:
   - **Webhook URL:** `https://YOUR-VERCEL-DOMAIN/api/razorpay/webhook`
   - **Active Events:** check `payment.captured` and `order.paid`
   - **Secret:** enter any strong secret and save it as `RAZORPAY_WEBHOOK_SECRET`.

---

## Step 5: Push to GitHub & Go Live on Vercel
1. Create a new empty repository on GitHub named `reduce-ur-token`.
2. Push this folder to GitHub:
   ```bash
   git add .
   git commit -m "Initial release of reduce-ur-token"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/reduce-ur-token.git
   git push -u origin main
   ```
3. On **Vercel → Add New Project → Import Git Repository**, select `reduce-ur-token`.
4. In **Environment Variables**, paste all values from `.env.example` (including `ADMIN_EMAILS` and `ADMIN_SECRET`).
5. Turn on **Vercel Web Analytics** (1 click in the Vercel project's **Analytics** tab, ₹0).
6. Click **Deploy** — your app is live!

---

## How to Open Your Founder Dashboard (`/admin`)
- Visit `https://YOUR-DOMAIN/admin`.
- Sign in with your `ADMIN_EMAILS` account OR enter your `ADMIN_SECRET` passphrase to monitor:
  - Total ₹ Revenue & Paid Orders (₹29 / ₹99 / ₹199)
  - Total Users & Upgrade Button Clicks
  - Global Tokens Saved
  - **Our Backend AI Credit Budget** (daily Gemini/Groq API requests & token usage)
