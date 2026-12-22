import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const { secret } = (await req.json()) as { secret?: string };
  const expected = process.env.ADMIN_SECRET?.trim();

  if (!expected || !secret || secret.trim() !== expected) {
    return NextResponse.json({ error: "Invalid admin key" }, { status: 401 });
  }

  const cookieStore = await cookies();
  cookieStore.set("rut_admin_key", expected, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  return NextResponse.json({ ok: true });
}
