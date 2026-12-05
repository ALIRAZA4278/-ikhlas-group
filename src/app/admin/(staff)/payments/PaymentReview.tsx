"use client";

import { useState, useTransition } from "react";
import { Check, X } from "lucide-react";
import { reviewPayment } from "./actions";

const REASONS = ["Receipt unreadable", "Amount doesn't match the fee", "Transaction ID not found in bank statement", "Wrong account", "Duplicate receipt"];

export function PaymentReview({ paymentId, expected, paid }: { paymentId: string; expected: number | null; paid: number | null }) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const mismatch = expected != null && paid != null && Number(paid) !== Number(expected);

  const run = (approve: boolean) =>
    start(async () => {
      const res = await reviewPayment(paymentId, approve, approve ? undefined : reason);
      setMsg(res.ok ? { ok: true, text: res.message ?? "Done." } : { ok: false, text: res.error });
    });

  if (msg?.ok) return <p role="status" className="text-sm font-semibold text-teal-700">{msg.text}</p>;

  return (
    <div className="space-y-2">
      {mismatch && <p className="text-xs font-semibold text-amber-800">Paid Rs. {Number(paid).toLocaleString("en-PK")} but the fee is Rs. {Number(expected).toLocaleString("en-PK")}.</p>}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (mismatch && !window.confirm("The amount doesn't match the fee. Verify anyway?")) return;
            run(true);
          }}
          className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          <Check className="h-4 w-4" aria-hidden /> Verify
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => setRejecting((r) => !r)}
          className="inline-flex items-center gap-1 rounded-md border border-red-200 px-3 py-1.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
        >
          <X className="h-4 w-4" aria-hidden /> Reject
        </button>
      </div>
      {rejecting && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1">
            {REASONS.map((r) => (
              <button key={r} type="button" onClick={() => setReason(r)} className="rounded-full border border-line px-2 py-0.5 text-xs text-slate-700 hover:bg-slate-50">
                {r}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={500}
              placeholder="Reason shown to the applicant"
              aria-label="Rejection reason"
              className="w-full rounded-lg border border-line px-3 py-1.5 text-sm"
            />
            <button type="button" disabled={pending || !reason.trim()} onClick={() => run(false)} className="shrink-0 rounded-lg bg-red-600 px-3 text-sm font-semibold text-white disabled:opacity-50">
              {pending ? "Saving…" : "Reject"}
            </button>
          </div>
        </div>
      )}
      {msg && !msg.ok && <p role="alert" className="text-sm text-red-700">{msg.text}</p>}
    </div>
  );
}
