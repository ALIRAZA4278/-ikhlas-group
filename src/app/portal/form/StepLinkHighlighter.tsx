"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";

/** Marks the current step link as active (layout is a Server Component and can't read the path). */
export function StepLinkHighlighter({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const slug = pathname.split("/").pop();
    ref.current?.querySelectorAll<HTMLElement>("[data-step]").forEach((el) => {
      const active = el.dataset.step === slug;
      el.dataset.active = String(active);
      if (active) el.setAttribute("aria-current", "step");
      else el.removeAttribute("aria-current");
    });
  }, [pathname]);
  return <div ref={ref}>{children}</div>;
}
