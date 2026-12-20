"use client";

import { useState, useTransition } from "react";
import { FileUp, RefreshCw } from "lucide-react";
import { ACCEPT_DOCS, MAX_FILE_BYTES } from "@/lib/form-config";
import { createClient } from "@/lib/supabase/client";
import { saveReceipt } from "../actions";

const input = "mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm font-normal text-ink focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20";
const label = "block text-xs font-semibold text-slate-600";

/** Staff add a fee receipt for the applicant, or replace one that is still waiting. Accounts or a manager verify it as usual. */
export function ReceiptUpload({ applicantId, fee, replacing }: { applicantId: string; fee: number | null; replacing: boolean }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const Icon = replacing ? RefreshCw : FileUp;

  if (!open)
    return (
      <button
        type="button"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
        className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-sm font-semibold text-navy-900 hover:bg-slate-50"
      >
        <Icon className="h-4 w-4" aria-hidden /> {replacing ? "Replace receipt" : "Upload fee receipt"}
      </button>
    );

  return (
    <form
      className="space-y-3 rounded-xl border border-line bg-slate-50 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const file = fd.get("receipt") as File | null;
        const amount = Number(fd.get("amount"));
        if (!file?.size) return setError("Attach a photo, screenshot or PDF of the receipt.");
        if (!ACCEPT_DOCS.split(",").includes(file.type)) return setError("Receipt must be a PDF, JPG or PNG.");
        if (file.size > MAX_FILE_BYTES) return setError("Receipt file is larger than 5 MB.");
        if (!(amount > 0)) return setError("Enter the amount paid, numbers only.");
        setError(null);
        start(async () => {
          const ext = file.type === "application/pdf" ? "pdf" : file.type === "image/png" ? "png" : "jpg";
          const path = `${applicantId}/receipt-${Date.now()}.${ext}`;
          const up = await createClient().storage.from("receipts").upload(path, file, { contentType: file.type, upsert: false });
          if (up.error) return setError("Upload failed. Please try again.");
          const res = await saveReceipt({
            id: applicantId,
            path: `receipts/${path}`,
            transaction_id: String(fd.get("transaction_id")),
            amount,
            paid_on: String(fd.get("paid_on")),
            bank: String(fd.get("bank")),
          });
          if (res.ok) setOpen(false);
          else setError(res.error);
        });
      }}
    >
      <label className={label}>
        Receipt (PDF, JPG or PNG, up to 5 MB)
        <input name="receipt" type="file" accept={ACCEPT_DOCS} className="mt-1 block w-full text-sm font-normal text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-navy-900 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-white" />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={label}>Transaction ID / reference<input name="transaction_id" required maxLength={80} className={input} /></label>
        <label className={label}>Amount paid (Rs.)<input name="amount" inputMode="numeric" required defaultValue={fee ?? ""} className={input} /></label>
        <label className={label}>Payment date<input name="paid_on" type="date" required max={new Date().toISOString().slice(0, 10)} className={input} /></label>
        <label className={label}>Bank / app used<input name="bank" maxLength={80} placeholder="e.g. Meezan Bank, JazzCash" className={input} /></label>
      </div>
      {replacing && <p className="text-xs text-muted">The earlier receipt stays in the list, marked as replaced.</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} className="rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60">{pending ? "Uploading…" : "Submit for verification"}</button>
        <button type="button" onClick={() => setOpen(false)} className="text-sm font-semibold text-slate-600 hover:underline">Cancel</button>
        {error && <span role="alert" className="text-sm text-red-700">{error}</span>}
      </div>
    </form>
  );
}
