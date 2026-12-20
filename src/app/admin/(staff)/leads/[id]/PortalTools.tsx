"use client";

import { useState, useTransition } from "react";
import { ArrowRight, Check, Copy, KeyRound } from "lucide-react";
import type { ActionResult } from "@/lib/admin";
import { STAGE_LABEL, pkt, type Stage } from "@/lib/admin-labels";
import { moveToNextStage, setPortalPassword } from "../actions";

const NEXT: Partial<Record<Stage, Stage>> = { signed_up: "portal_activated", portal_activated: "form_in_progress", form_in_progress: "form_submitted" };
const WAITING: Partial<Record<Stage, string>> = {
  form_submitted: "Next: the fee receipt is uploaded, by the student or by you",
  fee_submitted: "Next: accounts verify the payment",
  fee_verified: "Next: a manager schedules the test or interview",
  test_interview: "Next: a manager confirms the admission",
};

/** One-click move to the next step, for whoever is working the lead. */
export function NextStep({ applicantId, stage, hasCnic }: { applicantId: string; stage: Stage; hasCnic: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const next = NEXT[stage];
  if (!next) return WAITING[stage] ? <p className="text-sm text-muted">{WAITING[stage]}</p> : null;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <button
        type="button"
        disabled={pending || !hasCnic}
        onClick={() => {
          if (next === "form_submitted" && !window.confirm("Submit the form for this student? Only do this if they have agreed that their details are correct.")) return;
          start(async () => {
            const res = await moveToNextStage(applicantId);
            setError(res.ok ? null : res.error);
          });
        }}
        className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-sm font-semibold text-white hover:bg-teal-600 disabled:opacity-50"
      >
        {pending ? "Moving…" : `Move to: ${STAGE_LABEL[next]}`} <ArrowRight className="h-4 w-4" aria-hidden />
      </button>
      {!hasCnic && <span className="text-sm text-amber-800">Add the CNIC first.</span>}
      {error && <span role="alert" className="text-sm text-red-700">{error}</span>}
    </div>
  );
}

export type PortalLogin = { email: string | null; last_sign_in_at: string | null; temporary: boolean; can_set: boolean };

// No look-alike characters, so it can be read out over the phone.
function generatePassword() {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint32Array(8));
  return `Ikh-${Array.from(bytes, (b) => chars[b % chars.length]).join("")}`;
}

/** The student's portal login: email, whether they've used it, and setting a temporary password. */
export function PortalAccess({ applicantId, login, isSuperAdmin, sendingReady }: { applicantId: string; login: PortalLogin; isSuperAdmin: boolean; sendingReady: boolean }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [email, setEmail] = useState(sendingReady);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();
  const done = result?.ok === true;

  return (
    <div className="space-y-3">
      <dl className="grid grid-cols-[6rem_1fr] gap-x-3 gap-y-2 text-sm">
        <dt className="text-muted">Login email</dt>
        <dd className={`break-words ${login.email ? "font-medium text-navy-900" : "text-slate-400"}`}>{login.email ?? "No portal account"}</dd>
        <dt className="text-muted">Password</dt>
        <dd className="text-ink">
          {!login.email ? "—" : login.temporary ? "Temporary, waiting for the student to choose their own" : login.last_sign_in_at ? "Private to the student. It can be replaced, not viewed" : "Not set up yet"}
        </dd>
        <dt className="text-muted">Last sign-in</dt>
        <dd className="text-ink">{login.last_sign_in_at ? pkt(login.last_sign_in_at) : "Never"}</dd>
      </dl>

      {!open ? (
        login.can_set ? (
          <button
            type="button"
            onClick={() => {
              setPassword(generatePassword());
              setResult(null);
              setOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-sm font-semibold text-navy-900 hover:bg-slate-50"
          >
            <KeyRound className="h-4 w-4" aria-hidden /> {login.last_sign_in_at ? "Change password" : "Set up portal password"}
          </button>
        ) : (
          login.email && !isSuperAdmin && <p className="text-xs text-muted">They already use their portal. If they forgot the password, a super admin can change it, or they can use “Reset password” on the login page.</p>
        )
      ) : (
        <form
          className="space-y-3 rounded-xl border border-line bg-slate-50 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => setResult(await setPortalPassword({ id: applicantId, password, email })));
          }}
        >
          <label className="block text-xs font-semibold text-slate-600">
            Temporary password
            <span className="mt-1 flex gap-2">
              <input value={password} readOnly={done} onChange={(e) => setPassword(e.target.value)} minLength={8} maxLength={72} required autoComplete="off" className="w-full rounded-lg border border-line bg-white px-3 py-2 font-mono text-sm font-normal text-ink focus:border-teal-600 focus:outline-none" />
              {done && (
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(password);
                    setCopied(true);
                  }}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-sm font-semibold text-navy-900"
                >
                  {copied ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />} {copied ? "Copied" : "Copy"}
                </button>
              )}
            </span>
          </label>
          {done ? (
            <>
              <p role="status" className="text-sm text-teal-800">{result.message}</p>
              <p className="text-xs text-muted">Give them this password on the call. It won&apos;t be shown again, and they&apos;ll choose their own the first time they sign in.</p>
              <button type="button" onClick={() => { setOpen(false); setPassword(""); setCopied(false); }} className="text-sm font-semibold text-teal-700 hover:underline">Done</button>
            </>
          ) : (
            <>
              <label className="flex items-start gap-2 text-sm text-ink">
                <input type="checkbox" checked={email} disabled={!sendingReady} onChange={(e) => setEmail(e.target.checked)} className="mt-0.5" />
                <span>Email them that their portal is ready{!sendingReady && <span className="block text-xs text-amber-800">Email sending isn&apos;t switched on yet.</span>}</span>
              </label>
              {login.last_sign_in_at && <p className="text-xs text-amber-800">This replaces their current password and signs them out everywhere.</p>}
              <div className="flex flex-wrap items-center gap-3">
                <button disabled={pending} className="rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60">{pending ? "Saving…" : "Save password"}</button>
                <button type="button" onClick={() => setOpen(false)} className="text-sm font-semibold text-slate-600 hover:underline">Cancel</button>
                {result && !result.ok && <span role="alert" className="text-sm text-red-700">{result.error}</span>}
              </div>
            </>
          )}
        </form>
      )}
    </div>
  );
}
