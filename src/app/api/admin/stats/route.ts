import { NextResponse } from "next/server";
import { isCurrentUserAdmin } from "@/lib/adminAuth";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET(req: Request) {
  const { isAdmin } = await isCurrentUserAdmin(
    req.headers.get("x-admin-secret"),
    req
  );
  if (!isAdmin) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({
      configured: false,
      summary: {
        totalUsers: 0,
        totalRuns: 0,
        totalTokensSaved: 0,
        totalRevenueInr: 0,
        paidOrdersCount: 0,
        upgradeClicks: 0,
        dailyApiRequestsToday: 0,
        dailyApiCap: Number(process.env.OUR_DAILY_API_REQUEST_CAP || 1400),
        apiInputTokensToday: 0,
        apiOutputTokensToday: 0,
      },
      recentUsers: [],
      recentRuns: [],
      recentOrders: [],
      recentEvents: [],
    });
  }

  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);
  const startIso = startOfDay.toISOString();

  const [
    usersCountRes,
    runsCountRes,
    paidOrdersRes,
    recentOrdersRes,
    recentUsersRes,
    recentRunsRes,
    apiTodayRes,
    upgradeClicksRes,
    recentEventsRes,
    allProfilesTokensRes,
  ] = await Promise.all([
    admin.from("profiles").select("*", { count: "exact", head: true }),
    admin.from("prompt_runs").select("*", { count: "exact", head: true }),
    admin
      .from("orders")
      .select("amount_inr, plan_id")
      .eq("status", "paid"),
    admin
      .from("orders")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(25),
    admin
      .from("profiles")
      .select(
        "id, email, full_name, plan, daily_credits_left, bonus_credits, total_prompts_run, total_tokens_saved, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(30),
    admin
      .from("prompt_runs")
      .select(
        "id, user_id, guest_session, action_type, mode, target_model, tokens_before, tokens_after, tokens_saved, credit_cost, engine_used, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(40),
    admin
      .from("api_usage_logs")
      .select("provider, model, api_input_tokens, api_output_tokens, success")
      .gte("created_at", startIso),
    admin
      .from("analytics_events")
      .select("*", { count: "exact", head: true })
      .in("event_name", ["upgrade_modal_opened", "checkout_started", "plan_clicked"]),
    admin
      .from("analytics_events")
      .select("id, user_id, event_name, metadata, created_at")
      .order("created_at", { ascending: false })
      .limit(30),
    admin.from("profiles").select("total_tokens_saved"),
  ]);

  const paidOrders = paidOrdersRes.data ?? [];
  const totalRevenueInr = paidOrders.reduce(
    (sum, o) => sum + (o.amount_inr ?? 0),
    0
  );

  const totalTokensSaved = (allProfilesTokensRes.data ?? []).reduce(
    (sum, p) => sum + Number(p.total_tokens_saved ?? 0),
    0
  );

  const apiToday = apiTodayRes.data ?? [];
  const aiCallsToday = apiToday.filter(
    (row) => row.provider === "gemini" || row.provider === "groq"
  );
  const apiInputTokensToday = aiCallsToday.reduce(
    (s, r) => s + (r.api_input_tokens ?? 0),
    0
  );
  const apiOutputTokensToday = aiCallsToday.reduce(
    (s, r) => s + (r.api_output_tokens ?? 0),
    0
  );

  return NextResponse.json({
    configured: true,
    providers: {
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      groqConfigured: Boolean(process.env.GROQ_API_KEY),
      razorpayConfigured: Boolean(
        process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
      ),
      posthogConfigured: Boolean(process.env.NEXT_PUBLIC_POSTHOG_KEY),
    },
    summary: {
      totalUsers: usersCountRes.count ?? 0,
      totalRuns: runsCountRes.count ?? 0,
      totalTokensSaved,
      totalRevenueInr,
      paidOrdersCount: paidOrders.length,
      upgradeClicks: upgradeClicksRes.count ?? 0,
      dailyApiRequestsToday: aiCallsToday.length,
      dailyApiCap: Number(process.env.OUR_DAILY_API_REQUEST_CAP || 1400),
      apiInputTokensToday,
      apiOutputTokensToday,
    },
    recentUsers: recentUsersRes.data ?? [],
    recentRuns: recentRunsRes.data ?? [],
    recentOrders: recentOrdersRes.data ?? [],
    recentEvents: recentEventsRes.data ?? [],
  });
}
