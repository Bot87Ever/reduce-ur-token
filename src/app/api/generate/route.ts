import { NextResponse } from "next/server";
import {
  consumeUserCreditAndStats,
  getCurrentUserWallet,
  getGuestUsage,
  incrementGuestUsage,
  isPlatformApiQuotaHealthy,
  logAnalyticsEvent,
  logApiUsage,
  recordPromptRun,
} from "@/lib/credits";
import { generateOptimizedPrompt } from "@/lib/reducer";
import { isSupabasePublicConfigured } from "@/lib/supabase/server";
import { countTokens, type TargetModel } from "@/lib/tokenizer";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      idea?: string;
      target?: TargetModel;
      style?: "concise" | "structured" | "coding";
      byokGeminiKey?: string;
    };

    const idea = body.idea?.trim() ?? "";
    const target: TargetModel = body.target ?? "claude";
    const style = body.style ?? "structured";
    const byokGeminiKey = body.byokGeminiKey?.trim() || "";

    if (!idea) {
      return NextResponse.json(
        { error: "Describe what you want your prompt to do." },
        { status: 400 }
      );
    }

    const creditCost = byokGeminiKey ? 0 : 1;
    const wallet = await getCurrentUserWallet(req);
    const guest = !wallet ? await getGuestUsage() : null;
    const authConfigured = isSupabasePublicConfigured();

    if (!wallet && guest && creditCost > 0 && guest.remaining <= 0) {
      return NextResponse.json(
        {
          code: "REQUIRE_SIGNIN",
          error: authConfigured
            ? "You've used your 2 free guest tries! Sign in free to get 2 daily AI credits."
            : "Guest trial finished! Connect Supabase in .env.local to enable free sign-in.",
          guestRemaining: 0,
        },
        { status: 401 }
      );
    }

    if (wallet && creditCost > 0 && wallet.totalAvailableCredits < creditCost) {
      return NextResponse.json(
        {
          code: "DAILY_LIMIT_REACHED",
          error:
            "Daily free limit reached! Top up +25 credits for ₹29 to continue right now.",
          wallet,
        },
        { status: 402 }
      );
    }

    if (creditCost > 0 && !(await isPlatformApiQuotaHealthy())) {
      return NextResponse.json(
        {
          code: "PLATFORM_BUSY",
          error:
            "Our free AI pool hit today's safety cap. Try again tomorrow or add your own free Gemini key in Settings.",
        },
        { status: 503 }
      );
    }

    const result = await generateOptimizedPrompt({
      idea,
      target,
      style,
      byokGeminiKey: byokGeminiKey || undefined,
    });

    const outputTokens = countTokens(result.output, target);

    let updatedCredits: {
      dailyCreditsLeft: number;
      bonusCredits: number;
    } | null = null;
    let guestRemaining: number | null = guest ? guest.remaining : null;

    if (wallet) {
      updatedCredits = await consumeUserCreditAndStats({
        wallet,
        creditCost,
        tokensSaved: 0,
      });
    } else if (guest && creditCost > 0) {
      guestRemaining = await incrementGuestUsage(guest);
    }

    await Promise.allSettled([
      recordPromptRun({
        userId: wallet?.userId ?? null,
        guestSession: guest?.guestId ?? null,
        actionType: "generate",
        mode: `maker_${style}`,
        targetModel: target,
        inputText: idea,
        outputText: result.output,
        tokensBefore: countTokens(idea, target),
        tokensAfter: outputTokens,
        tokensSaved: 0,
        creditCost,
        engineUsed: result.engineUsed,
      }),
      logApiUsage({
        userId: wallet?.userId ?? null,
        provider: result.engineUsed,
        model: result.modelUsed,
        apiInputTokens: result.apiInputTokens,
        apiOutputTokens: result.apiOutputTokens,
        success: true,
      }),
      logAnalyticsEvent({
        userId: wallet?.userId ?? null,
        eventName: "prompt_generated",
        metadata: { target, style, outputTokens, engine: result.engineUsed },
      }),
    ]);

    return NextResponse.json({
      output: result.output,
      outputTokens,
      engineUsed: result.engineUsed,
      modelUsed: result.modelUsed,
      creditCost,
      guestRemaining,
      walletUpdate: updatedCredits,
    });
  } catch (err) {
    console.error("/api/generate error:", err);
    return NextResponse.json(
      { error: "Failed to generate prompt." },
      { status: 500 }
    );
  }
}
