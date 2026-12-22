import { NextResponse } from "next/server";
import { getCurrentUserWallet } from "@/lib/credits";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const wallet = await getCurrentUserWallet(req);
  if (!wallet) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const admin = getSupabaseAdminClient();
  const client = admin ?? (await getSupabaseServerClient());
  if (!client) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 500 });
  }

  const { error } = await client
    .from("prompt_runs")
    .delete()
    .eq("id", id)
    .eq("user_id", wallet.userId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
