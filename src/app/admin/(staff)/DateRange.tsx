"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

/**
 * Dashboard period picker: 7d / 30d / 90d / All time presets, plus custom From–To dates.
 * Custom dates apply as soon as both are picked (no Apply button).
 */
export function DateRange({
  range,
  from,
  to,
  today,
  hrefFor,
}: {
  range: string;
  from: string;
  to: string;
  today: string;
  hrefFor: Record<string, string>;
}) {
  const router = useRouter();
  const [custom, setCustom] = useState(range === "custom");
  const [f, setF] = useState(from);
  const [t, setT] = useState(to);

  const go = (nf: string, nt: string) => {
    if (!nf || !nt) return;
    const [a, b] = nf <= nt ? [nf, nt] : [nt, nf];
    router.push(`${hrefFor.custom}&from=${a}&to=${b}`);
  };

  const presets = [
    { value: "7", label: "7d" },
    { value: "30", label: "30d" },
    { value: "90", label: "90d" },
    { value: "all", label: "All time" },
  ];
  const btn = (active: boolean) => `rounded-md px-3 py-1.5 font-medium ${active ? "bg-navy-900 text-white" : "text-slate-600 hover:bg-slate-100"}`;
  const input = "h-8 rounded-md border border-line bg-white px-2 text-sm text-ink";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex flex-wrap rounded-lg border border-line bg-white p-0.5 text-sm">
        {presets.map((p) => (
          <Link key={p.value} href={hrefFor[p.value]} onClick={() => setCustom(false)} aria-current={!custom && range === p.value ? "page" : undefined} className={btn(!custom && range === p.value)}>
            {p.label}
          </Link>
        ))}
        <button type="button" onClick={() => setCustom(true)} aria-pressed={custom} className={btn(custom)}>
          Custom
        </button>
      </div>
      {custom && (
        <div className="flex items-center gap-1.5 text-sm">
          <label className="sr-only" htmlFor="range-from">From</label>
          <input id="range-from" type="date" value={f} max={today} onChange={(e) => { setF(e.target.value); go(e.target.value, t); }} className={input} />
          <span className="text-muted">to</span>
          <label className="sr-only" htmlFor="range-to">To</label>
          <input id="range-to" type="date" value={t} max={today} onChange={(e) => { setT(e.target.value); go(f, e.target.value); }} className={input} />
        </div>
      )}
    </div>
  );
}
