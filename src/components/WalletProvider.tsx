"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type { UserWallet } from "@/lib/credits";
import { captureEvent } from "@/lib/analytics";
import { authFetch } from "@/lib/authClient";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { UpgradeModal } from "./UpgradeModal";

export interface PromptRunRecord {
  id: string;
  action_type: "reduce" | "generate";
  mode: string;
  target_model: string;
  input_text: string;
  output_text: string;
  tokens_before: number;
  tokens_after: number;
  tokens_saved: number;
  credit_cost: number;
  engine_used: string;
  created_at: string;
}

export interface OrderRecord {
  id: string;
  plan_id: string;
  amount_inr: number;
  credits_granted: number;
  razorpay_order_id: string;
  razorpay_payment_id: string | null;
  status: "created" | "paid" | "failed";
  created_at: string;
  paid_at: string | null;
}

interface WalletContextValue {
  loading: boolean;
  configured: {
    supabase: boolean;
    razorpay: boolean;
    ai: boolean;
  };
  isAdmin: boolean;
  wallet: UserWallet | null;
  guest: { guestId: string; used: number; remaining: number } | null;
  history: PromptRunRecord[];
  orders: OrderRecord[];
  refresh: () => Promise<void>;
  openUpgrade: (reason?: "limit" | "manual") => void;
}

const WalletContext = createContext<WalletContextValue>({
  loading: true,
  configured: { supabase: false, razorpay: false, ai: false },
  isAdmin: false,
  wallet: null,
  guest: null,
  history: [],
  orders: [],
  refresh: async () => {},
  openUpgrade: () => {},
});

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [configured, setConfigured] = useState({
    supabase: false,
    razorpay: false,
    ai: false,
  });
  const [isAdmin, setIsAdmin] = useState(false);
  const [wallet, setWallet] = useState<UserWallet | null>(null);
  const [guest, setGuest] = useState<{
    guestId: string;
    used: number;
    remaining: number;
  } | null>(null);
  const [history, setHistory] = useState<PromptRunRecord[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [upgradeReason, setUpgradeReason] = useState<"limit" | "manual">(
    "manual"
  );

  const refresh = useCallback(async () => {
    try {
      const res = await authFetch("/api/me", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setConfigured(
        data.configured ?? { supabase: false, razorpay: false, ai: false }
      );
      setIsAdmin(Boolean(data.isAdmin));
      setWallet(data.wallet ?? null);
      setGuest(data.guest ?? null);
      setHistory(data.history ?? []);
      setOrders(data.orders ?? []);
    } catch {
      // Ignore transient network errors
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await authFetch("/api/me", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (cancelled) return;
        setConfigured(
          data.configured ?? { supabase: false, razorpay: false, ai: false }
        );
        setIsAdmin(Boolean(data.isAdmin));
        setWallet(data.wallet ?? null);
        setGuest(data.guest ?? null);
        setHistory(data.history ?? []);
        setOrders(data.orders ?? []);

        if (
          data.wallet &&
          typeof window !== "undefined" &&
          new URLSearchParams(window.location.search).get("upgrade") === "1"
        ) {
          setUpgradeReason("manual");
          setUpgradeOpen(true);
          const cleanUrl = window.location.pathname;
          window.history.replaceState({}, "", cleanUrl);
        }
      } catch {
        // Ignore transient network errors
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    const supabase = getSupabaseBrowserClient();
    const authSub = supabase
      ? supabase.auth.onAuthStateChange(() => {
          void refresh();
        })
      : null;

    return () => {
      cancelled = true;
      authSub?.data.subscription.unsubscribe();
    };
  }, [refresh]);

  const openUpgrade = useCallback((reason: "limit" | "manual" = "manual") => {
    setUpgradeReason(reason);
    setUpgradeOpen(true);
    captureEvent("upgrade_modal_opened", { reason });
  }, []);

  return (
    <WalletContext.Provider
      value={{
        loading,
        configured,
        isAdmin,
        wallet,
        guest,
        history,
        orders,
        refresh,
        openUpgrade,
      }}
    >
      {children}
      <UpgradeModal
        open={upgradeOpen}
        reason={upgradeReason}
        isSignedIn={Boolean(wallet)}
        onClose={() => setUpgradeOpen(false)}
        onSuccess={() => void refresh()}
      />
    </WalletContext.Provider>
  );
}

export function useWallet() {
  return useContext(WalletContext);
}
