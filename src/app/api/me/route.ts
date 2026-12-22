import { NextResponse } from "next/server";
import { isCurrentUserAdmin } from "@/lib/adminAuth";
import { getCurrentUserWallet, getGuestUsage } from "@/lib/credits";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  getSupabaseServerClient,
  isSupabasePublicConfigured,
} from "@/lib/supabase/server";

export async function GET(req: Request) {
  const supabaseConfigured = isSupabasePublicConfigured();
  const razorpayConfigured = Boolean(
    process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
  );
  const aiConfigured = Boolean(
    process.env.GEMINI_API_KEY || process.env.GROQ_API_KEY
  );

  const wallet = await getCurrentUserWallet(req);
  const guest = !wallet ? await getGuestUsage() : null;
  const { isAdmin } = await isCurrentUserAdmin(null, req);

  let history: unknown[] = [];
  let orders: unknown[] = [];

  if (wallet) {
    const admin = getSupabaseAdminClient();
    const client = admin ?? (await getSupabaseServerClient());
    if (client) {
      const [historyRes, ordersRes] = await Promise.all([
        client
          .from("prompt_runs")
          .select("*")
          .eq("user_id", wallet.userId)
          .order("created_at", { ascending: false })
          .limit(50),
        client
          .from("orders")
          .select("*")
          .eq("user_id", wallet.userId)
          .order("created_at", { ascending: false })
          .limit(30),
      ]);
      history = historyRes.data ?? [];
      orders = ordersRes.data ?? [];
    }
  }

  return NextResponse.json({
    configured: {
      supabase: supabaseConfigured,
      razorpay: razorpayConfigured,
      ai: aiConfigured,
    },
    isAdmin,
    wallet,
    guest,
    history,
    orders,
  });
}

export async function PATCH(req: Request) {
  const wallet = await getCurrentUserWallet(req);
  if (!wallet) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const body = (await req.json()) as {
    fullName?: string;
    preferences?: Record<string, unknown>;
  };

  const admin = getSupabaseAdminClient();
  const client = admin ?? (await getSupabaseServerClient());
  if (!client) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 500 });
  }

  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (typeof body.fullName === "string") {
    updates.full_name = body.fullName.trim().slice(0, 80);
  }
  if (body.preferences && typeof body.preferences === "object") {
    updates.preferences = {
      ...wallet.preferences,
      ...body.preferences,
    };
  }

  const { error } = await client
    .from("profiles")
    .update(updates)
    .eq("id", wallet.userId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
