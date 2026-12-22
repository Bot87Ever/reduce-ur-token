import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Navbar } from "@/components/Navbar";
import { PostHogProvider } from "@/components/PostHogProvider";
import { ThemeProvider } from "@/components/ThemeProvider";
import { WalletProvider } from "@/components/WalletProvider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "reduce-ur-token — Shrink AI Prompts & Save Tokens",
  description:
    "Cut Claude, ChatGPT, Gemini & Cursor prompt tokens by 30-60% without losing meaning. Student-friendly ₹29 top-ups, Prompt Maker, and live token diff.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-slate-50 text-slate-900 dark:bg-[#090b10] dark:text-slate-100">
        <PostHogProvider>
          <ThemeProvider>
            <WalletProvider>
              <Navbar />
              <main className="flex-1">{children}</main>
              <footer className="border-t border-slate-200/80 py-6 text-center text-xs text-slate-500 dark:border-slate-800/80 dark:text-slate-400">
                <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 sm:flex-row">
                  <span>
                    <strong className="text-slate-700 dark:text-slate-200">
                      reduce-ur-token
                    </strong>{" "}
                    — Built for students, devs & AI builders
                  </span>
                  <div className="flex items-center gap-4">
                    <a href="/pricing" className="hover:underline">
                      ₹29 / ₹99 / ₹199 Plans
                    </a>
                    <a href="/profile" className="hover:underline">
                      Profile & History
                    </a>
                    <a href="/admin" className="hover:underline">
                      Admin
                    </a>
                  </div>
                </div>
              </footer>
            </WalletProvider>
          </ThemeProvider>
        </PostHogProvider>
      </body>
    </html>
  );
}
