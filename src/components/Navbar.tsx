"use client";

import {
  Coins,
  LayoutDashboard,
  Moon,
  Scissors,
  Shield,
  Sparkles,
  Sun,
  User,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "./ThemeProvider";
import { useWallet } from "./WalletProvider";

export function Navbar() {
  const pathname = usePathname();
  const { resolvedTheme, toggleTheme } = useTheme();
  const { wallet, guest, isAdmin, openUpgrade } = useWallet();

  const navItems = [
    { href: "/", label: "Studio", icon: Scissors },
    { href: "/pricing", label: "Pricing", icon: Coins },
    { href: "/profile", label: "Profile & History", icon: User },
  ];

  const creditLabel = wallet
    ? `${wallet.totalAvailableCredits} credits`
    : `${guest?.remaining ?? 2} free tries`;

  const lowCredits = wallet
    ? wallet.totalAvailableCredits === 0
    : (guest?.remaining ?? 2) === 0;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/85">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm">
              <Scissors className="h-4 w-4" />
            </span>
            <div className="leading-tight">
              <span className="block text-sm font-bold tracking-tight text-slate-900 dark:text-white sm:text-base">
                reduce-ur-token
              </span>
              <span className="hidden text-[11px] text-slate-500 dark:text-slate-400 sm:block">
                Shrink prompts • Keep meaning
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                    active
                      ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
            {isAdmin && (
              <Link
                href="/admin"
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  pathname === "/admin"
                    ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                    : "text-amber-600 hover:bg-amber-500/10 dark:text-amber-400"
                }`}
              >
                <Shield className="h-4 w-4" />
                Admin
              </Link>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => openUpgrade(lowCredits ? "limit" : "manual")}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              lowCredits
                ? "border-amber-400/60 bg-amber-500/15 text-amber-700 hover:bg-amber-500/25 dark:text-amber-300"
                : "border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200/70 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-800"
            }`}
            title="Click to top up credits (starts at ₹29)"
          >
            <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
            <span>{creditLabel}</span>
            {lowCredits && (
              <span className="rounded bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                ₹29
              </span>
            )}
          </button>

          <button
            onClick={toggleTheme}
            aria-label="Toggle dark or light mode"
            className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {resolvedTheme === "dark" ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-slate-700" />
            )}
          </button>

          {wallet ? (
            <Link
              href="/profile"
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {wallet.fullName || wallet.email?.split("@")[0] || "Profile"}
              </span>
            </Link>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500"
            >
              Sign In
            </Link>
          )}
        </div>
      </div>

      {/* Mobile bottom-strip nav */}
      <div className="flex items-center justify-around border-t border-slate-200/70 px-2 py-1.5 dark:border-slate-800/70 md:hidden">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium ${
                active
                  ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </Link>
          );
        })}
        {isAdmin && (
          <Link
            href="/admin"
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-amber-600 dark:text-amber-400"
          >
            <Shield className="h-3.5 w-3.5" />
            Admin
          </Link>
        )}
      </div>
    </header>
  );
}
