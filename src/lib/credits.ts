import crypto from "crypto";
import { cookies } from "next/headers";
import {
  DAILY_FREE_AI_CREDITS,
  GUEST_FREE_AI_LIMIT,
  type UserTier,
} from "./plans";
import { getSupabaseAdminClient } from "./supabase/admin";
import { getSupabaseServerClient } from "./supabase/server";

export interface UserWallet {
  userId: string;
  email: string | null;
  fullName: string | null;
  plan: UserTier;
  planExpiresAt: string | null;
  dailyCreditsLeft: number;
  dailyResetAt: string;
  bonusCredits: number;
  totalAvailableCredits: number;
  totalPromptsRun: number;
  totalTokensSaved: number;
  preferences: {
    theme?: "light" | "dark" | "system";
    defaultTarget?: "claude" | "chatgpt" | "gemini" | "cursor";
    defaultMode?: "format_only" | "lossless" | "ultra_dense";
    showDiffByDefault?: boolean;
  };
}

const GUEST_COOKIE_NAME = "rut_guest_v1";

function getCookieSecret(): string {
  return (
    process.env.ADMIN_SECRET ||
    process.env.RAZORPAY_KEY_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "reduce-ur-token-dev-secret"
  );
}

function signPayload(payload: string): string {
  const sig = crypto
    .createHmac("sha256", getCookieSecret())
    .update(payload)
    .digest("hex")
    .slice(0, 16);
  return `${payload}.${sig}`;
}

function verifyPayload(raw: string | undefined): { id: string; count: number } {
  if (!raw) {
    return { id: crypto.randomUUID(), count: 0 };
  }
  const parts = raw.split(".");
  if (parts.length !== 2) return { id: crypto.randomUUID(), count: 0 };
  const [b64, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getCookieSecret())
    .update(b64)
    .digest("hex")
    .slice(0, 16);
  if (sig !== expectedSig) return { id: crypto.randomUUID(), count: 0 };
  try {
    const parsed = JSON.parse(Buffer.from(b64, "base64url").toString("utf8"));
    return {
      id: typeof parsed.id === "string" ? parsed.id : crypto.randomUUID(),
      count: typeof parsed.count === "number" ? parsed.count : 0,
    };
  } catch {
    return { id: crypto.randomUUID(), count: 0 };
  }
}

export async function getGuestUsage(): Promise<{
  guestId: string;
  used: number;
  remaining: number;
}> {
  const cookieStore = await cookies();
  const parsed = verifyPayload(cookieStore.get(GUEST_COOKIE_NAME)?.value);
  return {
    guestId: parsed.id,
    used: parsed.count,
    remaining: Math.max(0, GUEST_FREE_AI_LIMIT - parsed.count),
  };
}

export async function incrementGuestUsage(current: {
  guestId: string;
  used: number;
}): Promise<number> {
  const nextCount = current.used + 1;
  const b64 = Buffer.from(
    JSON.stringify({ id: current.guestId, count: nextCount }),
    "utf8"
  ).toString("base64url");
  const signed = signPayload(b64);
  const cookieStore = await cookies();
  cookieStore.set(GUEST_COOKIE_NAME, signed, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return Math.max(0, GUEST_FREE_AI_LIMIT - nextCount);
}

/**
 * Loads the authenticated user's profile and refreshes daily free credits
 * if 24 hours have passed since `daily_reset_at`.
 */
export async function getCurrentUserWallet(
  req?: Request
): Promise<UserWallet | null> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return null;

  const authHeader = req?.headers.get("authorization");
  const bearerToken = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : undefined;

  let {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && bearerToken) {
    const res = await supabase.auth.getUser(bearerToken);
    user = res.data.user;
  }

  if (!user) return null;

  const admin = getSupabaseAdminClient();
  let profile: Record<string, unknown> | null = null;

  if (admin) {
    const { data, error } = await admin
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();
    if (!error && data) {
      profile = data as Record<string, unknown>;
    }
  }

  // Fallback to the user's authenticated SSR client if admin key is missing/invalid
  if (!profile) {
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();
    if (data) {
      profile = data as Record<string, unknown>;
    }
  }

  if (!profile && admin) {
    const fallbackName =
      (user.user_metadata?.full_name as string | undefined) ||
      (user.user_metadata?.name as string | undefined) ||
      user.email?.split("@")[0] ||
      "User";
    const { data: inserted, error: insertErr } = await admin
      .from("profiles")
      .insert({
        id: user.id,
        email: user.email,
        full_name: fallbackName,
      })
      .select("*")
      .single();
    if (!insertErr && inserted) {
      profile = inserted as Record<string, unknown>;
    }
  }

  const now = new Date();

  // Even if DB profile lookup fails (e.g. schema or service key mismatch),
  // keep the authenticated user signed in with a safe default wallet.
  if (!profile) {
    return {
      userId: user.id,
      email: user.email ?? null,
      fullName:
        (user.user_metadata?.full_name as string | undefined) ||
        user.email?.split("@")[0] ||
        "Builder",
      plan: "free",
      planExpiresAt: null,
      dailyCreditsLeft: DAILY_FREE_AI_CREDITS,
      dailyResetAt: new Date(now.getTime() + 86400000).toISOString(),
      bonusCredits: 0,
      totalAvailableCredits: DAILY_FREE_AI_CREDITS,
      totalPromptsRun: 0,
      totalTokensSaved: 0,
      preferences: {},
    };
  }

  let dailyCreditsLeft: number =
    typeof profile.daily_credits_left === "number"
      ? profile.daily_credits_left
      : DAILY_FREE_AI_CREDITS;
  let dailyResetAt: string =
    typeof profile.daily_reset_at === "string"
      ? profile.daily_reset_at
      : new Date(now.getTime() + 86400000).toISOString();
  let plan: UserTier = (profile.plan as UserTier) || "free";
  let planExpiresAt: string | null =
    typeof profile.plan_expires_at === "string" ? profile.plan_expires_at : null;

  const updates: Record<string, unknown> = {};

  if (new Date(dailyResetAt) <= now) {
    dailyCreditsLeft = DAILY_FREE_AI_CREDITS;
    dailyResetAt = new Date(now.getTime() + 86400000).toISOString();
    updates.daily_credits_left = dailyCreditsLeft;
    updates.daily_reset_at = dailyResetAt;
  }

  if (plan !== "free" && planExpiresAt && new Date(planExpiresAt) <= now) {
    plan = "free";
    planExpiresAt = null;
    updates.plan = "free";
    updates.plan_expires_at = null;
  }

  if (Object.keys(updates).length > 0 && admin) {
    updates.updated_at = now.toISOString();
    await admin.from("profiles").update(updates).eq("id", user.id);
  }

  const bonusCredits: number =
    typeof profile.bonus_credits === "number" ? profile.bonus_credits : 0;

  return {
    userId: user.id,
    email: (typeof profile.email === "string" ? profile.email : null) ?? user.email ?? null,
    fullName: typeof profile.full_name === "string" ? profile.full_name : null,
    plan,
    planExpiresAt,
    dailyCreditsLeft,
    dailyResetAt,
    bonusCredits,
    totalAvailableCredits: dailyCreditsLeft + bonusCredits,
    totalPromptsRun:
      typeof profile.total_prompts_run === "number" ? profile.total_prompts_run : 0,
    totalTokensSaved: Number(profile.total_tokens_saved ?? 0),
    preferences:
      (profile.preferences as UserWallet["preferences"]) ?? {},
  };
}

/**
 * Deducts 1 credit from daily credits first, then bonus credits, and updates lifetime stats.
 */
export async function consumeUserCreditAndStats(params: {
  wallet: UserWallet;
  creditCost: number;
  tokensSaved: number;
}): Promise<{ dailyCreditsLeft: number; bonusCredits: number }> {
  const admin = getSupabaseAdminClient();
  let daily = params.wallet.dailyCreditsLeft;
  let bonus = params.wallet.bonusCredits;

  if (params.creditCost > 0) {
    if (daily >= params.creditCost) {
      daily -= params.creditCost;
    } else {
      const rem = params.creditCost - daily;
      daily = 0;
      bonus = Math.max(0, bonus - rem);
    }
  }

  if (admin) {
    await admin
      .from("profiles")
      .update({
        daily_credits_left: daily,
        bonus_credits: bonus,
        total_prompts_run: params.wallet.totalPromptsRun + 1,
        total_tokens_saved: params.wallet.totalTokensSaved + params.tokensSaved,
        updated_at: new Date().toISOString(),
      })
      .eq("id", params.wallet.userId);
  }

  return { dailyCreditsLeft: daily, bonusCredits: bonus };
}

export async function recordPromptRun(params: {
  userId: string | null;
  guestSession: string | null;
  actionType: "reduce" | "generate";
  mode: string;
  targetModel: string;
  inputText: string;
  outputText: string;
  tokensBefore: number;
  tokensAfter: number;
  tokensSaved: number;
  creditCost: number;
  engineUsed: string;
}) {
  const admin = getSupabaseAdminClient();
  if (!admin) return;
  await admin.from("prompt_runs").insert({
    user_id: params.userId,
    guest_session: params.guestSession,
    action_type: params.actionType,
    mode: params.mode,
    target_model: params.targetModel,
    input_text: params.inputText.slice(0, 15000),
    output_text: params.outputText.slice(0, 15000),
    tokens_before: params.tokensBefore,
    tokens_after: params.tokensAfter,
    tokens_saved: params.tokensSaved,
    credit_cost: params.creditCost,
    engine_used: params.engineUsed,
  });
}

export async function logApiUsage(params: {
  userId: string | null;
  provider: string;
  model: string;
  apiInputTokens: number;
  apiOutputTokens: number;
  success: boolean;
  errorMessage?: string;
}) {
  const admin = getSupabaseAdminClient();
  if (!admin) return;
  await admin.from("api_usage_logs").insert({
    user_id: params.userId,
    provider: params.provider,
    model: params.model,
    api_input_tokens: params.apiInputTokens,
    api_output_tokens: params.apiOutputTokens,
    success: params.success,
    error_message: params.errorMessage ?? null,
  });
}

export async function logAnalyticsEvent(params: {
  userId: string | null;
  eventName: string;
  metadata?: Record<string, unknown>;
}) {
  const admin = getSupabaseAdminClient();
  if (!admin) return;
  await admin.from("analytics_events").insert({
    user_id: params.userId,
    event_name: params.eventName,
    metadata: params.metadata ?? {},
  });
}

/**
 * Checks if our backend free-tier daily API request ceiling has been reached.
 */
export async function isPlatformApiQuotaHealthy(): Promise<boolean> {
  const admin = getSupabaseAdminClient();
  if (!admin) return true;
  const cap = Number(process.env.OUR_DAILY_API_REQUEST_CAP || 1400);
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);

  const { count } = await admin
    .from("api_usage_logs")
    .select("*", { count: "exact", head: true })
    .in("provider", ["gemini", "groq"])
    .gte("created_at", startOfDay.toISOString());

  return (count ?? 0) < cap;
}
