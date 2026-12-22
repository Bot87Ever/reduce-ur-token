export type PlanId = "topup_29" | "weekly_99" | "monthly_199";
export type UserTier = "free" | "weekly_99" | "monthly_199";

export interface PricingPlan {
  id: PlanId;
  name: string;
  badge: string;
  priceInr: number;
  amountPaise: number;
  billingLabel: string;
  creditsGranted: number;
  durationDays: number | null; // null = never expires (top-up bonus credits)
  shortPitch: string;
  features: string[];
  highlighted?: boolean;
}

export const GUEST_FREE_AI_LIMIT = 2;
export const DAILY_FREE_AI_CREDITS = 2;

export const PRICING_PLANS: Record<PlanId, PricingPlan> = {
  topup_29: {
    id: "topup_29",
    name: "Quick Top-Up",
    badge: "Student Saver",
    priceInr: 29,
    amountPaise: 2900,
    billingLabel: "one-time pack",
    creditsGranted: 25,
    durationDays: null,
    shortPitch: "Hit your daily limit? Keep working right now without stopping.",
    features: [
      "+25 instant AI reduction/maker credits",
      "Credits never expire — use anytime",
      "Unlimited Format-Only reductions",
      "Full prompt history & diff view",
    ],
  },
  weekly_99: {
    id: "weekly_99",
    name: "Weekly Pass",
    badge: "Most Popular",
    priceInr: 99,
    amountPaise: 9900,
    billingLabel: "for 7 days",
    creditsGranted: 200,
    durationDays: 7,
    shortPitch: "Ideal for exam projects, hackathons, and heavy coding weeks.",
    highlighted: true,
    features: [
      "+200 AI credits added to your wallet",
      "Active Weekly Pro badge for 7 days",
      "Priority fast Gemini + Groq routing",
      "Full saved prompt history & exports",
    ],
  },
  monthly_199: {
    id: "monthly_199",
    name: "Monthly Pro",
    badge: "Best Value",
    priceInr: 199,
    amountPaise: 19900,
    billingLabel: "per month",
    creditsGranted: 1000,
    durationDays: 30,
    shortPitch: "Built for daily Claude, ChatGPT & Cursor power builders.",
    features: [
      "+1,000 AI credits added to your wallet",
      "Active Monthly Pro badge for 30 days",
      "All 3 reduction modes + Prompt Maker",
      "Lifetime savings tracker & priority support",
    ],
  },
};

export const PRICING_LIST: PricingPlan[] = [
  PRICING_PLANS.topup_29,
  PRICING_PLANS.weekly_99,
  PRICING_PLANS.monthly_199,
];
