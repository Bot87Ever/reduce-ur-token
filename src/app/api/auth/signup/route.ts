import { NextResponse } from "next/server";
import { sendFounderAlert } from "@/lib/alerts";
import { logAnalyticsEvent } from "@/lib/credits";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      email?: string;
      password?: string;
      fullName?: string;
      redirectTo?: string;
    };

    const email = body.email?.trim() ?? "";
    const password = body.password ?? "";
    const fullName = body.fullName?.trim() || email.split("@")[0] || "Builder";

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    const supabase = await getSupabaseServerClient();
    if (!supabase) {
      return NextResponse.json(
        { error: "Supabase is not configured yet." },
        { status: 500 }
      );
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
        emailRedirectTo: body.redirectTo,
      },
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    if (data.user) {
      await logAnalyticsEvent({
        userId: data.user.id,
        eventName: "user_signed_up",
        metadata: { email: data.user.email, method: "email_server" },
      });
      void sendFounderAlert(
        `🆕 New signup on reduce-ur-token: ${data.user.email ?? data.user.id}`
      );
    }

    return NextResponse.json({
      ok: true,
      needsConfirmation: !data.session,
      session: data.session
        ? {
            access_token: data.session.access_token,
            refresh_token: data.session.refresh_token,
          }
        : null,
    });
  } catch (err) {
    console.error("/api/auth/signup error:", err);
    return NextResponse.json(
      { error: "Sign up failed. Please try again." },
      { status: 500 }
    );
  }
}
