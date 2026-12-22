import { NextResponse } from "next/server";
import { sendFounderAlert } from "@/lib/alerts";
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
import { reducePrompt, type ReductionMode } from "@/lib/reducer";
import { isSupabasePublicConfigured } from "@/lib/supabase/server";
import { computeSavingsStats, type TargetModel } from "@/lib/tokenizer";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      input?: string;
      mode?: ReductionMode;
      target?: TargetModel;
      byokGeminiKey?: string;
    };

    const input = body.input?.trim() ?? "";
    const mode: ReductionMode = body.mode ?? "lossless";
    const target: TargetModel = body.target ?? "claude";
    const byokGeminiKey = body.byokGeminiKey?.trim() || "";

    if (!input) {
      return NextResponse.json(
        { error: "Please paste a prompt to reduce." },
        { status: 400 }
      );
    }

    if (input.length > 40000) {
      return NextResponse.json(
        { error: "Prompt is too long (max 40,000 characters per run)." },
        { status: 400 }
      );
    }

    const isFreeFormatOnly = mode === "format_only";
    const usesOwnKey = Boolean(byokGeminiKey);
    const creditCost = isFreeFormatOnly || usesOwnKey ? 0 : 1;

    const wallet = await getCurrentUserWallet(req);
    const guest = !wallet ? await getGuestUsage() : null;
    const authConfigured = isSupabasePublicConfigured();

    // 1. Enforce Guest 2-prompt trial before requiring Sign-in
    if (!wallet && guest && creditCost > 0) {
      if (guest.remaining <= 0) {
        await logAnalyticsEvent({
          userId: null,
          eventName: "guest_signin_gate_hit",
          metadata: { mode, target },
        });
        return NextResponse.json(
          {
            code: "REQUIRE_SIGNIN",
            error: authConfigured
              ? "You've used your 2 free guest tries! Sign in free to get 2 daily AI credits + save your history."
              : "You've used your 2 free guest tries! Connect Supabase in .env.local to enable free sign-in & daily credits.",
            guestRemaining: 0,
          },
          { status: 401 }
        );
      }
    }

    // 2. Enforce Signed-In Wallet Credits (Daily 2 + Purchased Bonus Credits)
    if (wallet && creditCost > 0 && wallet.totalAvailableCredits < creditCost) {
      await logAnalyticsEvent({
        userId: wallet.userId,
        eventName: "daily_limit_reached",
        metadata: { email: wallet.email, mode, target },
      });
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

    // 3. Protect Platform Free-Tier API Quota (our Gemini/Groq credits)
    if (creditCost > 0 && !(await isPlatformApiQuotaHealthy())) {
      return NextResponse.json(
        {
          code: "PLATFORM_BUSY",
          error:
            "Our free AI pool hit today's safety limit. Try Format-Only mode (unlimited) or paste your own free Gemini key in Settings.",
        },
        { status: 503 }
      );
    }

    // 4. Execute Reduction
    const result = await reducePrompt({
      input,
      mode,
      target,
      byokGeminiKey: byokGeminiKey || undefined,
    });

    const stats = computeSavingsStats(input, result.output, target);

    // 5. Deduct credits & persist logs
    let updatedCredits: {
      dailyCreditsLeft: number;
      bonusCredits: number;
    } | null = null;
    let guestRemaining: number | null = guest ? guest.remaining : null;

    if (wallet) {
      updatedCredits = await consumeUserCreditAndStats({
        wallet,
        creditCost,
        tokensSaved: stats.tokensSaved,
      });
    } else if (guest && creditCost > 0) {
      guestRemaining = await incrementGuestUsage(guest);
    }

    await Promise.allSettled([
      recordPromptRun({
        userId: wallet?.userId ?? null,
        guestSession: guest?.guestId ?? null,
        actionType: "reduce",
        mode,
        targetModel: target,
        inputText: input,
        outputText: result.output,
        tokensBefore: stats.tokensBefore,
        tokensAfter: stats.tokensAfter,
        tokensSaved: stats.tokensSaved,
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
        eventName: "prompt_reduced",
        metadata: {
          mode,
          target,
          tokensSaved: stats.tokensSaved,
          percentSaved: stats.percentSaved,
          engine: result.engineUsed,
        },
      }),
    ]);

    if (
      wallet &&
      updatedCredits &&
      updatedCredits.dailyCreditsLeft === 0 &&
      updatedCredits.bonusCredits === 0
    ) {
      void sendFounderAlert(
        `⚡ User ${wallet.email || wallet.userId} just used all daily credits (potential ₹29 top-up).`
      );
    }

    return NextResponse.json({
      output: result.output,
      engineUsed: result.engineUsed,
      modelUsed: result.modelUsed,
      notes: result.notes,
      stats,
      creditCost,
      guestRemaining,
      walletUpdate: updatedCredits,
    });
  } catch (err) {
    console.error("/api/optimize error:", err);
    return NextResponse.json(
      { error: "Failed to optimize prompt. Please try again." },
      { status: 500 }
    );
  }
}
