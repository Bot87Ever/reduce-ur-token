import { NextResponse } from "next/server";
import { sendFounderAlert } from "@/lib/alerts";
import { logAnalyticsEvent } from "@/lib/credits";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/";

  if (code) {
    const supabase = await getSupabaseServerClient();
    if (supabase) {
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error && data?.user) {
        await logAnalyticsEvent({
          userId: data.user.id,
          eventName: "user_signed_in",
          metadata: { email: data.user.email },
        });
        void sendFounderAlert(
          `👤 User signed in on reduce-ur-token: ${data.user.email ?? data.user.id}`
        );
        return NextResponse.redirect(`${origin}${next}`);
      }
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_failed`);
}
