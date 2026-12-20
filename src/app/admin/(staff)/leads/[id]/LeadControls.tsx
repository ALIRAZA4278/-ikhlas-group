"use client";

import { useActionState, useState, useTransition, type ReactNode } from "react";
import { Check, Eye, RotateCcw } from "lucide-react";
import { ACTIVITY_TYPES, CLOSED_STATUSES, LEAD_STATUS_LABEL, LEAD_STATUS_ORDER, OUTCOMES, type LeadStatus } from "@/lib/admin-labels";
import { assignLeads, logActivity, reviewDocument, setStage } from "../actions";

const input = "w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20";

export function ActivityForm({ applicantId, currentStatus, minFollowUp }: { applicantId: string; currentStatus: LeadStatus; minFollowUp: string }) {
  const [state, action, pending] = useActionState(logActivity, null);
  const [type, setType] = useState("call");

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="applicant_id" value={applicantId} />
      <fieldset>
        <legend className="sr-only">Activity type</legend>
        <div className="flex flex-wrap gap-1.5">
          {ACTIVITY_TYPES.map((t) => (
            <label
              key={t.value}
              className={`cursor-pointer rounded-md border px-3 py-1.5 text-sm font-medium has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-teal-600 ${
                type === t.value ? "border-navy-900 bg-navy-900 text-white" : "border-line bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <input type="radio" name="type" value={t.value} checked={type === t.value} onChange={() => setType(t.value)} className="sr-only" />
              {t.label}
            </label>
          ))}
        </div>
      </fieldset>
      {type !== "note" && (
        <label className="block text-xs font-semibold text-slate-600">
          Outcome
          <select name="outcome" className={`${input} mt-1`} defaultValue="">
            <option value="">—</option>
            {OUTCOMES.map((o) => <option key={o}>{o}</option>)}
          </select>
        </label>
      )}
      <label className="block text-xs font-semibold text-slate-600">
        Comment
        <textarea name="note" rows={3} maxLength={2000} placeholder="What was discussed, objections, documents promised…" className={`${input} mt-1`} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-xs font-semibold text-slate-600">
          Lead status
          <select name="lead_status" className={`${input} mt-1`} defaultValue="">
            <option value="">Keep: {LEAD_STATUS_LABEL[currentStatus]}</option>
            <optgroup label="Still open">
              {LEAD_STATUS_ORDER.filter((s) => s !== currentStatus && !CLOSED_STATUSES.includes(s)).map((s) => <option key={s} value={s}>{LEAD_STATUS_LABEL[s]}</option>)}
            </optgroup>
            <optgroup label="Close the lead">
              {LEAD_STATUS_ORDER.filter((s) => s !== currentStatus && CLOSED_STATUSES.includes(s)).map((s) => <option key={s} value={s}>{LEAD_STATUS_LABEL[s]}</option>)}
            </optgroup>
          </select>
        </label>
        <label className="block text-xs font-semibold text-slate-600">
          Next follow-up (PKT)
          <input type="datetime-local" name="follow_up" min={minFollowUp} className={`${input} mt-1`} />
        </label>
      </div>
      <div className="flex items-center gap-3">
        <button disabled={pending} className="rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60">
          {pending ? "Saving…" : "Save activity"}
        </button>
        {state && (
          <span role="status" className={`text-sm ${state.ok ? "text-teal-700" : "text-red-700"}`}>
            {state.ok ? state.message : state.error}
          </span>
        )}
      </div>
    </form>
  );
}

export function AssignControl({ applicantId, current, officers, hideLabel = false }: { applicantId: string; current: string | null; officers: { id: string; name: string }[]; hideLabel?: boolean }) {
  const [value, setValue] = useState(current ?? "");
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label htmlFor="assign" className={hideLabel ? "sr-only" : "text-xs font-semibold text-slate-600"}>Officer</label>
      <select
        id="assign"
        value={value}
        disabled={pending}
        onChange={(e) => {
          const next = e.target.value;
          setValue(next);
          start(async () => {
            const res = await assignLeads([applicantId], next || null);
            setMsg(res.ok ? "Saved" : res.error);
            if (!res.ok) setValue(current ?? "");
          });
        }}
        className="h-8 rounded-md border border-line bg-white px-2 text-sm"
      >
        <option value="">Unassigned</option>
        {officers.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
      </select>
      {msg && <span role="status" className="text-xs text-muted">{pending ? "Saving…" : msg}</span>}
    </div>
  );
}

export function DocumentRow({
  id,
  label,
  status,
  note,
  url,
  canReview,
  children,
}: {
  id: string;
  label: string;
  status: "uploaded" | "approved" | "reupload_requested";
  note: string | null;
  url: string | null;
  canReview: boolean;
  children?: ReactNode;
}) {
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const run = (approve: boolean) =>
    start(async () => {
      const res = await reviewDocument(id, approve, approve ? undefined : reason);
      if (!res.ok) setError(res.error);
      else {
        setError(null);
        setAsking(false);
        setReason("");
      }
    });

  const tone = status === "approved" ? "text-emerald-700" : status === "reupload_requested" ? "text-red-700" : "text-amber-700";
  const statusText = status === "approved" ? "Approved" : status === "reupload_requested" ? "Re-upload requested" : "Waiting for review";

  return (
    <li className="py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="min-w-40 flex-1">
          <span className="block text-sm font-medium text-navy-900">{label}</span>
          <span className={`text-xs font-semibold ${tone}`}>{statusText}</span>
          {status === "reupload_requested" && note && <span className="text-xs text-muted"> · “{note}”</span>}
        </span>
        {url && (
          <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-md border border-line px-2.5 py-1 text-xs font-semibold text-navy-900 hover:bg-slate-50">
            <Eye className="h-3.5 w-3.5" aria-hidden /> View
          </a>
        )}
        {canReview && status === "uploaded" && (
          <>
            <button type="button" disabled={pending} onClick={() => run(true)} className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
              <Check className="h-3.5 w-3.5" aria-hidden /> Approve
            </button>
            <button type="button" disabled={pending} onClick={() => setAsking((a) => !a)} className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
              <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Request re-upload
            </button>
          </>
        )}
        {children}
      </div>
      {asking && (
        <div className="mt-2 flex gap-2">
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={500}
            placeholder="What's wrong? e.g. blurry, back side missing, wrong document"
            aria-label={`Reason for re-upload of ${label}`}
            className={input}
          />
          <button type="button" disabled={pending || !reason.trim()} onClick={() => run(false)} className="shrink-0 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white disabled:opacity-50">
            {pending ? "Sending…" : "Send"}
          </button>
        </div>
      )}
      {error && <p role="alert" className="mt-1 text-xs text-red-700">{error}</p>}
    </li>
  );
}

export function StageActions({ applicantId, stage }: { applicantId: string; stage: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const move = (to: "test_interview" | "admission_confirmed", confirmText: string) => {
    if (!window.confirm(confirmText)) return;
    start(async () => {
      const res = await setStage(applicantId, to);
      setError(res.ok ? null : res.error);
    });
  };
  if (stage !== "fee_verified" && stage !== "test_interview") return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {stage === "fee_verified" && (
        <button type="button" disabled={pending} onClick={() => move("test_interview", "Mark this applicant as scheduled for test / interview?")} className="rounded-lg border border-line bg-white px-3 py-1.5 text-sm font-semibold text-navy-900 hover:bg-slate-50 disabled:opacity-50">
          Mark test / interview scheduled
        </button>
      )}
      <button type="button" disabled={pending} onClick={() => move("admission_confirmed", "Confirm admission for this applicant? This marks the lead as converted.")} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
        Confirm admission
      </button>
      {error && <span role="alert" className="text-sm text-red-700">{error}</span>}
    </div>
  );
}
