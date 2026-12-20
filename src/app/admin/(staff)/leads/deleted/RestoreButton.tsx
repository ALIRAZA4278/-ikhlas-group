"use client";

import { useState, useTransition } from "react";
import { RotateCcw } from "lucide-react";
import { restoreLead } from "../actions";

export function RestoreButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await restoreLead(id);
            setError(res.ok ? null : res.error);
          })
        }
        className="inline-flex items-center gap-1.5 rounded-md border border-line px-2.5 py-1 text-xs font-semibold text-navy-900 hover:bg-slate-50 disabled:opacity-50"
      >
        <RotateCcw className="h-3.5 w-3.5" aria-hidden /> {pending ? "Restoring…" : "Restore"}
      </button>
      {error && <p role="alert" className="mt-1 text-xs text-red-700">{error}</p>}
    </>
  );
}
