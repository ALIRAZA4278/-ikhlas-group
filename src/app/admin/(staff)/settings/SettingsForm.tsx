"use client";

import { useActionState } from "react";
import { saveSettings } from "./actions";

export type SettingsValues = {
  session_name: string;
  fees: { DPT: number | null; BSN: number | null };
  bank: { title: string | null; bank: string | null; account: string | null; iban: string | null };
  deadlines: { applications_close?: string | null };
  test_dates: { DPT?: string | null; BSN?: string | null };
  auto_assign: boolean;
};

const input = "mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink";
const label = "block text-xs font-semibold text-slate-600";

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <fieldset className="rounded-xl border border-line bg-white p-5">
      <legend className="px-1 text-sm font-bold text-navy-900">{title}</legend>
      {hint && <p className="mb-3 text-xs text-muted">{hint}</p>}
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

export function SettingsForm({ values }: { values: SettingsValues }) {
  const [state, action, pending] = useActionState(saveSettings, null);
  return (
    <form action={action} className="space-y-6">
      <Section title="Session & fees" hint="Shown on the applicant's fee page and voucher. Leave a fee empty to show “To be announced”.">
        <label className={label}>
          Session
          <input name="session_name" defaultValue={values.session_name} required className={input} />
        </label>
        <span />
        <label className={label}>
          DPT test fee (Rs.)
          <input name="fee_DPT" inputMode="numeric" defaultValue={values.fees.DPT ?? ""} className={input} />
        </label>
        <label className={label}>
          BS Nursing test fee (Rs.)
          <input name="fee_BSN" inputMode="numeric" defaultValue={values.fees.BSN ?? ""} className={input} />
        </label>
      </Section>

      <Section title="Bank account for fee payment">
        <label className={label}>
          Account title
          <input name="bank_title" defaultValue={values.bank.title ?? ""} className={input} />
        </label>
        <label className={label}>
          Bank
          <input name="bank_name" defaultValue={values.bank.bank ?? ""} placeholder="e.g. Meezan Bank, Gulshan branch" className={input} />
        </label>
        <label className={label}>
          Account number
          <input name="bank_account" defaultValue={values.bank.account ?? ""} className={input} />
        </label>
        <label className={label}>
          IBAN
          <input name="bank_iban" defaultValue={values.bank.iban ?? ""} placeholder="PK36…" className={`${input} font-mono`} />
        </label>
      </Section>

      <Section title="Dates">
        <label className={label}>
          Applications close
          <input type="date" name="applications_close" defaultValue={values.deadlines.applications_close ?? ""} className={input} />
        </label>
        <span />
        <label className={label}>
          DPT test / interview date
          <input type="date" name="test_DPT" defaultValue={values.test_dates.DPT ?? ""} className={input} />
        </label>
        <label className={label}>
          BS Nursing test / interview date
          <input type="date" name="test_BSN" defaultValue={values.test_dates.BSN ?? ""} className={input} />
        </label>
      </Section>

      <Section title="Lead assignment">
        <label className="flex items-start gap-2 text-sm sm:col-span-2">
          <input type="checkbox" name="auto_assign" defaultChecked={values.auto_assign} className="mt-1" />
          <span>
            <strong className="text-navy-900">Auto-assign new leads</strong>
            <span className="block text-xs text-muted">Each new sign-up goes to the next active officer for that program (round-robin). Turn off to assign every lead by hand.</span>
          </span>
        </label>
      </Section>

      <div className="flex items-center gap-3">
        <button disabled={pending} className="rounded-lg bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60">
          {pending ? "Saving…" : "Save settings"}
        </button>
        {state && <p role="status" className={`text-sm ${state.ok ? "text-teal-700" : "text-red-700"}`}>{state.ok ? state.message : state.error}</p>}
      </div>
    </form>
  );
}
