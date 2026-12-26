"use client";
import { bioPath } from "@/lib/base-path";

import { useEffect } from "react";

/**
 * Fire-and-forget analytics beacons.
 *
 * Uses sendBeacon where available so a tap still reports if the visitor
 * navigates immediately, and silently gives up on failure: a visitor must
 * never see an error because a metric did not record.
 */
export default function ClickTracker({ linkCount, profile }: { linkCount: number; profile: string }) {
  useEffect(() => {
    if (window.self !== window.top) {
      // The editor's phone preview scrolls like a phone: no scrollbar.
      document.documentElement.style.scrollbarWidth = "none";
      return;
    }

    const record = (key: string) => {
      const body = JSON.stringify({ key, profile });
      try {
        if (navigator.sendBeacon) {
          navigator.sendBeacon(bioPath("/api/track"), new Blob([body], { type: "application/json" }));
        } else {
          void fetch(bioPath("/api/track"), { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true }).catch(() => undefined);
        }
      } catch {
        /* ignore */
      }
    };

    // One page view per mount.
    record("profile");

    // Taps are bound once per rendered destination, keyed by its index so the
    // server can resolve the current title.
    const onClick = (event: MouseEvent) => {
      const anchor = (event.target as HTMLElement | null)?.closest?.("a.profile-link, a.profile-link-icon");
      if (!anchor) return;
      const key = anchor.getAttribute("data-track-key");
      if (key) record(key);
    };

    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [linkCount, profile]);

  return null;
}
