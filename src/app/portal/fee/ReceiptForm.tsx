"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Field, Input } from "@/components/form";
import { ACCEPT_DOCS, MAX_FILE_BYTES } from "@/lib/form-config";
import { createClient } from "@/lib/supabase/client";

export function ReceiptForm({ applicantId, defaultAmount }: { applicantId: string; defaultAmount: number | null }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <form
      className="mt-5 space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const file = fd.get("receipt") as File | null;
        const txn = String(fd.get("transaction_id") ?? "").trim();
        const amount = Number(fd.get("amount"));
        const paidOn = String(fd.get("paid_on") ?? "");
        const bank = String(fd.get("bank") ?? "").trim();

        if (!file || !file.size) return setError("Attach a photo, screenshot or PDF of your receipt.");
        if (!ACCEPT_DOCS.split(",").includes(file.type)) return setError("Receipt must be a PDF, JPG or PNG.");
        if (file.size > MAX_FILE_BYTES) return setError("Receipt file is larger than 5 MB.");
        if (!txn) return setError("Enter the transaction ID / reference printed on your receipt.");
        if (!(amount > 0)) return setError("Enter the amount you paid.");
        if (!paidOn) return setError("Enter the payment date.");
        setError(null);

        start(async () => {
          const sb = createClient();
          const ext = file.type === "application/pdf" ? "pdf" : file.type === "image/png" ? "png" : "jpg";
          const path = `${applicantId}/receipt-${Date.now()}.${ext}`;
          const up = await sb.storage.from("receipts").upload(path, file, { contentType: file.type });
          if (up.error) return setError("Upload failed. Please try again.");

          const { error: err } = await sb.from("payments").insert({
            applicant_id: applicantId,
            amount_paid: amount,
            transaction_id: txn.slice(0, 80),
            bank: bank.slice(0, 80) || null,
            paid_on: paidOn,
            receipt_path: `receipts/${path}`,
            status: "submitted",
          });
          if (err) {
            await sb.storage.from("receipts").remove([path]);
            return setError(err.message.includes("Submit your admission form") ? "Submit your admission form first." : "Couldn't save your receipt. Please try again.");
          }
          router.refresh();
        });
      }}
    >
      <Field label="Receipt (photo, screenshot or PDF)" required htmlFor="receipt" hint="Up to 5 MB">
        <input
          id="receipt"
          name="receipt"
          type="file"
          accept={ACCEPT_DOCS}
          className="block w-full text-sm text-slate-700 file:mr-4 file:rounded-full file:border-0 file:bg-navy-900 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-navy-800"
        />
      </Field>
      <Field label="Transaction ID / reference" required htmlFor="txn">
        <Input id="txn" name="transaction_id" maxLength={80} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Amount paid (Rs.)" required htmlFor="amt">
          <Input id="amt" name="amount" inputMode="numeric" defaultValue={defaultAmount ?? ""} />
        </Field>
        <Field label="Payment date" required htmlFor="paid">
          <Input id="paid" name="paid_on" type="date" max={new Date().toISOString().slice(0, 10)} />
        </Field>
      </div>
      <Field label="Bank / app used" htmlFor="bank">
        <Input id="bank" name="bank" placeholder="e.g. Meezan Bank, JazzCash" maxLength={80} />
      </Field>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <button disabled={pending} className="w-full rounded-full bg-accent py-3.5 text-sm font-bold text-navy-950 hover:bg-accent-600 disabled:opacity-60">
        {pending ? "Uploading…" : "Submit receipt for verification"}
      </button>
    </form>
  );
}
