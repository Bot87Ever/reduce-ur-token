"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export type ThemeMode = "light" | "dark" | "system";

interface ThemeContextValue {
  theme: ThemeMode;
  resolvedTheme: "light" | "dark";
  setTheme: (next: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "system",
  resolvedTheme: "dark",
  setTheme: () => {},
  toggleTheme: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>("dark");
  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">("dark");

  const applyTheme = (mode: ThemeMode) => {
    const prefersDark =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches;
    const active: "light" | "dark" =
      mode === "system" ? (prefersDark ? "dark" : "light") : mode;

    setResolvedTheme(active);
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle("dark", active === "dark");
    }
  };

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const syncFromStorage = () => {
      const stored =
        (localStorage.getItem("rut_theme") as ThemeMode | null) || "dark";
      const active: "light" | "dark" =
        stored === "system" ? (media.matches ? "dark" : "light") : stored;
      setThemeState(stored);
      setResolvedTheme(active);
      document.documentElement.classList.toggle("dark", active === "dark");
    };

    const raf = requestAnimationFrame(syncFromStorage);
    const onChange = () => {
      const current =
        (localStorage.getItem("rut_theme") as ThemeMode | null) || "dark";
      if (current === "system") syncFromStorage();
    };
    media.addEventListener("change", onChange);
    return () => {
      cancelAnimationFrame(raf);
      media.removeEventListener("change", onChange);
    };
  }, []);

  const setTheme = (next: ThemeMode) => {
    setThemeState(next);
    localStorage.setItem("rut_theme", next);
    applyTheme(next);
  };

  const toggleTheme = () => {
    const next: ThemeMode = resolvedTheme === "dark" ? "light" : "dark";
    setTheme(next);
  };

  return (
    <ThemeContext.Provider
      value={{ theme, resolvedTheme, setTheme, toggleTheme }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
