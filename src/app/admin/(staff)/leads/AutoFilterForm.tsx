"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";

/**
 * Filter bar that applies itself: a dropdown change applies at once, typing in the search box applies after a short
 * pause (or on Enter). No Apply button. Empty values and the default sort are left out of the URL.
 */
export function AutoFilterForm({ action, className, children }: { action: string; className?: string; children: ReactNode }) {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const params = useSearchParams();

  // Keep the fields in step with the URL (Clear link, Back/Forward), without touching the field being typed in.
  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    for (const el of Array.from(form.elements)) {
      if (el === document.activeElement) continue;
      if (el instanceof HTMLSelectElement) {
        const v = params.get(el.name);
        if (v != null && Array.from(el.options).some((o) => o.value === v)) el.value = v;
        else el.selectedIndex = 0;
      } else if (el instanceof HTMLInputElement && el.type !== "hidden") el.value = params.get(el.name) ?? "";
    }
  }, [params]);

  const apply = (form: HTMLFormElement) => {
    if (timer.current) clearTimeout(timer.current);
    const params = new URLSearchParams();
    for (const [k, v] of new FormData(form)) {
      const value = String(v).trim();
      if (value && !(k === "sort" && value === "newest")) params.set(k, value);
    }
    const qs = params.toString();
    router.push(`${action}${qs ? `?${qs}` : ""}`);
  };

  return (
    <form
      ref={formRef}
      action={action}
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        apply(e.currentTarget);
      }}
      onChange={(e) => {
        const form = e.currentTarget;
        if ((e.target as HTMLElement).tagName === "INPUT") {
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => apply(form), 600);
        } else apply(form);
      }}
    >
      {children}
    </form>
  );
}
