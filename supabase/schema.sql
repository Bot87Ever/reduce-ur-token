-- ============================================================================
-- reduce-ur-token — Supabase Database Schema
-- Run this entire file inside Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. User Profiles & Credit Wallet
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  plan text not null default 'free' check (plan in ('free', 'weekly_99', 'monthly_199')),
  plan_expires_at timestamptz,
  daily_credits_left integer not null default 2,
  daily_reset_at timestamptz not null default (now() + interval '24 hours'),
  bonus_credits integer not null default 0,
  total_prompts_run integer not null default 0,
  total_tokens_saved bigint not null default 0,
  preferences jsonb not null default '{"theme":"system","defaultTarget":"claude","defaultMode":"lossless","showDiffByDefault":true}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can update own profile preferences"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Trigger to auto-create profile when a user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(coalesce(new.email, ''), '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. Prompt Optimization & Generation History
create table if not exists public.prompt_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  guest_session text,
  action_type text not null check (action_type in ('reduce', 'generate')),
  mode text not null,
  target_model text not null,
  input_text text not null,
  output_text text not null,
  tokens_before integer not null default 0,
  tokens_after integer not null default 0,
  tokens_saved integer not null default 0,
  credit_cost integer not null default 1,
  engine_used text not null default 'deterministic',
  created_at timestamptz not null default now()
);

create index if not exists idx_prompt_runs_user_created
  on public.prompt_runs(user_id, created_at desc);

alter table public.prompt_runs enable row level security;

create policy "Users can view own prompt runs"
  on public.prompt_runs for select
  using (auth.uid() = user_id);

create policy "Users can delete own prompt runs"
  on public.prompt_runs for delete
  using (auth.uid() = user_id);

-- 3. Razorpay Orders & Credit Purchases (₹29 / ₹99 / ₹199)
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id text not null check (plan_id in ('topup_29', 'weekly_99', 'monthly_199')),
  amount_inr integer not null,
  credits_granted integer not null,
  razorpay_order_id text unique not null,
  razorpay_payment_id text,
  razorpay_signature text,
  status text not null default 'created' check (status in ('created', 'paid', 'failed')),
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create index if not exists idx_orders_user_created
  on public.orders(user_id, created_at desc);

alter table public.orders enable row level security;

create policy "Users can view own orders"
  on public.orders for select
  using (auth.uid() = user_id);

-- 4. Platform AI API Usage Logs (Tracks OUR Gemini/Groq Credits!)
create table if not exists public.api_usage_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  provider text not null,
  model text not null,
  api_input_tokens integer not null default 0,
  api_output_tokens integer not null default 0,
  success boolean not null default true,
  error_message text,
  created_at timestamptz not null default now()
);

create index if not exists idx_api_usage_created
  on public.api_usage_logs(created_at desc);

alter table public.api_usage_logs enable row level security;
-- Only service role reads/writes api_usage_logs

-- 5. Click & Funnel Analytics Events (For /admin tracking alongside PostHog)
create table if not exists public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  event_name text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_analytics_events_created
  on public.analytics_events(created_at desc);

alter table public.analytics_events enable row level security;
-- Only service role reads/writes analytics_events
