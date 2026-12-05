"use client";

import { useEffect } from "react";

const KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "fbclid", "gclid"] as const;
export const ATTRIBUTION_KEY = "ikhlas_attribution";

/** Stores first-touch attribution so the Apply form can attach it to the lead. */
export function UtmCapture() {
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const hasNew = KEYS.some((k) => params.get(k));
      const existing = localStorage.getItem(ATTRIBUTION_KEY);
      if (existing && !hasNew) return;

      const data: Record<string, string> = {
        landing_page: window.location.pathname + window.location.search,
        referrer: document.referrer || "",
        first_seen: new Date().toISOString(),
      };
      KEYS.forEach((k) => {
        const v = params.get(k);
        if (v) data[k] = v.slice(0, 200);
      });
      localStorage.setItem(ATTRIBUTION_KEY, JSON.stringify(data));
    } catch {
      /* storage blocked — ignore */
    }
  }, []);
  return null;
}
