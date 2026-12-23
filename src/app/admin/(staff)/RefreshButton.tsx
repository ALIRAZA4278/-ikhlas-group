"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { RotateCw } from "lucide-react";

/** Reloads the page's data from the server (keeps filters, search and scroll). */
export function RefreshButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      onClick={() => start(() => router.refresh())}
      disabled={pending}
      aria-label="Refresh leads"
      title="Load the latest leads"
      className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-2 text-sm font-semibold text-navy-900 hover:bg-slate-50 disabled:opacity-70"
    >
      <RotateCw className={`h-4 w-4 ${pending ? "animate-spin motion-reduce:animate-none" : ""}`} aria-hidden />
      {pending ? "Refreshing…" : "Refresh"}
    </button>
  );
}
