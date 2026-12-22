import { cookies } from "next/headers";
import { getSupabaseServerClient } from "./supabase/server";

const ADMIN_COOKIE_NAME = "rut_admin_key";

export function getAdminEmailList(): string[] {
  const raw = process.env.ADMIN_EMAILS || "";
  return raw
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export async function isCurrentUserAdmin(
  secretHeader?: string | null,
  req?: Request
): Promise<{
  isAdmin: boolean;
  email: string | null;
}> {
  const adminSecret = process.env.ADMIN_SECRET?.trim();
  const cookieStore = await cookies();
  const cookieSecret = cookieStore.get(ADMIN_COOKIE_NAME)?.value;

  if (
    adminSecret &&
    ((secretHeader && secretHeader === adminSecret) ||
      (cookieSecret && cookieSecret === adminSecret))
  ) {
    return { isAdmin: true, email: "admin-key" };
  }

  const supabase = await getSupabaseServerClient();
  if (!supabase) {
    return { isAdmin: false, email: null };
  }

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

  const email = user?.email?.toLowerCase() ?? null;
  const allowed = getAdminEmailList();

  if (email && allowed.includes(email)) {
    return { isAdmin: true, email };
  }

  return { isAdmin: false, email };
}
