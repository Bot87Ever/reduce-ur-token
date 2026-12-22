import { NextResponse } from "next/server";
import { getCurrentUserWallet, logAnalyticsEvent } from "@/lib/credits";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      eventName?: string;
      metadata?: Record<string, unknown>;
    };
    const eventName = body.eventName?.trim();
    if (!eventName) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }
    const wallet = await getCurrentUserWallet(req);
    await logAnalyticsEvent({
      userId: wallet?.userId ?? null,
      eventName: eventName.slice(0, 64),
      metadata: body.metadata ?? {},
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
