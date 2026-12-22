"use client";

import { getSupabaseBrowserClient } from "./supabase/client";

const TOKEN_STORAGE_KEY = "rut_access_token";

export function setStoredAccessToken(token: string | null) {
  if (typeof window === "undefined") return;
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export async function getActiveAccessToken(): Promise<string | null> {
  if (typeof window === "undefined") return null;

  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    try {
      const { data } = await supabase.auth.getSession();
      if (data.session?.access_token) {
        localStorage.setItem(TOKEN_STORAGE_KEY, data.session.access_token);
        return data.session.access_token;
      }
    } catch {
      // Fallback to stored token
    }
  }

  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

/**
 * Wrapper around fetch() that automatically attaches the Supabase Bearer token
 * alongside browser cookies so auth works even under strict cookie/privacy shields.
 */
export async function authFetch(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<Response> {
  const token = await getActiveAccessToken();
  const headers = new Headers(init?.headers);
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  return fetch(input, {
    ...init,
    headers,
    credentials: "include",
  });
}
