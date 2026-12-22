"use client";

import posthog from "posthog-js";

export function captureEvent(
  eventName: string,
  properties?: Record<string, unknown>
) {
  try {
    if (typeof window !== "undefined" && process.env.NEXT_PUBLIC_POSTHOG_KEY) {
      posthog.capture(eventName, properties);
    }
  } catch {
    // Ignore PostHog errors in offline/blocked browsers
  }

  // Mirror key funnel clicks to /api/track for /admin dashboard
  if (typeof window !== "undefined") {
    fetch("/api/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventName, metadata: properties ?? {} }),
    }).catch(() => null);
  }
}
