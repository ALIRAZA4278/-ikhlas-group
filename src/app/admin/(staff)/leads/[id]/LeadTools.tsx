"use client";

import { useRouter } from "next/navigation";
import { useActionState, useState, useTransition } from "react";
import { HandHelping, Mail, Pencil, Trash2 } from "lucide-react";
import type { ActionResult } from "@/lib/admin";
import { claimLead, deleteLeads, emailLead, updateLead } from "../actions";

const input = "w-full rounded-lg border border-line bg-white px-3 py-2 text-sm font-normal text-ink focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20";
const primary = "rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60";

function Result({ state }: { state: ActionResult | null }) {
  if (!state) return null;
  return <span role="status" className={`text-sm ${state.ok ? "text-teal-700" : "text-red-700"}`}>{state.ok ? state.message : state.error}</span>;
}

type Details = { id: string; full_name: string; email: string; mobile: string; cnic: string | null; city: string | null };

/** Contact details, with an Edit button that turns them into a form. */
export function LeadDetails({ lead, canEdit }: { lead: Details; canEdit: boolean }) {
  const [draft, setDraft] = useState<Details | null>(null);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, start] = useTransition();

  if (!draft)
    return (
      <div>
        <dl className="grid grid-cols-[6rem_1fr] gap-x-3 gap-y-2 text-sm">
          {[
            ["Name", lead.full_name],
            ["Email", lead.email],
            ["Mobile", lead.mobile],
            ["CNIC", lead.cnic],
            ["City", lead.city],
          ].map(([k, val]) => (
            <div key={k} className="contents">
              <dt className="text-muted">{k}</dt>
              <dd className={`break-words ${val ? "font-medium text-navy-900" : "text-slate-400"}`}>{val || (k === "CNIC" ? <span className="font-semibold text-amber-800">Missing (required)</span> : "Not given")}</dd>
            </div>
          ))}
        </dl>
        {canEdit && (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setResult(null);
                setDraft(lead);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-sm font-semibold text-navy-900 hover:bg-slate-50"
            >
              <Pencil className="h-4 w-4" aria-hidden /> Edit details
            </button>
            <Result state={result} />
          </div>
        )}
      </div>
    );

  const label = "block text-xs font-semibold text-slate-600";
  const field = (name: keyof Details) => ({
    name,
    value: draft[name] ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setDraft({ ...draft, [name]: e.target.value }),
    className: `${input} mt-1`,
  });
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await updateLead({ ...draft, cnic: draft.cnic ?? "", city: draft.city ?? "" });
          setResult(res);
          if (res.ok) setDraft(null);
        });
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={`${label} sm:col-span-2`}>Full name<input required maxLength={120} {...field("full_name")} /></label>
        <label className={`${label} sm:col-span-2`}>Email<input type="email" required maxLength={200} {...field("email")} /></label>
        <label className={label}>Mobile<input inputMode="tel" required maxLength={16} placeholder="03XXXXXXXXX" {...field("mobile")} /></label>
        <label className={label}>CNIC / B-Form (required)<input inputMode="numeric" maxLength={17} placeholder="13 digits" required={!!lead.cnic} {...field("cnic")} /></label>
        <label className={label}>City<input maxLength={80} {...field("city")} /></label>
      </div>
      <p className="text-xs text-muted">If they have already signed in to the portal, they keep signing in with the email they used before.</p>
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} className={primary}>{pending ? "Saving…" : "Save details"}</button>
        <button type="button" onClick={() => { setResult(null); setDraft(null); }} className="text-sm font-semibold text-slate-600 hover:underline">Cancel</button>
        <Result state={result} />
      </div>
    </form>
  );
}

export function PickUpButton({ applicantId, compact = false }: { applicantId: string; compact?: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const button = (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await claimLead(applicantId);
          setError(res.ok ? null : res.error);
        })
      }
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-teal-700 font-semibold text-white hover:bg-teal-600 disabled:opacity-60 ${compact ? "px-2.5 py-1 text-xs" : "px-4 py-2 text-sm"}`}
    >
      <HandHelping className="h-4 w-4" aria-hidden /> {pending ? "Picking up…" : "Pick up lead"}
    </button>
  );
  const problem = error && <p role="alert" className="mt-1 text-xs text-red-700">{error}</p>;
  if (compact) return <div>{button}{problem}</div>;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-amber-900">Nobody is working this lead yet. Pick it up to assign it to yourself.</p>
      <div>{button}{problem}</div>
    </div>
  );
}

/** Delete button that asks for a reason first, then goes to afterHref (if given) and refreshes. */
export function DeleteLeads({ ids, afterHref, onDone }: { ids: string[]; afterHref?: string; onDone?: (message: string) => void }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const what = ids.length === 1 ? "lead" : `${ids.length} leads`;

  if (!asking)
    return (
      <button type="button" onClick={() => setAsking(true)} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-red-200 bg-white px-3 text-sm font-semibold text-red-700 hover:bg-red-50">
        <Trash2 className="h-4 w-4" aria-hidden /> Delete {what}
      </button>
    );
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await deleteLeads(ids, reason);
          if (!res.ok) return setError(res.error);
          setAsking(false);
          setReason("");
          onDone?.(res.message ?? "Deleted.");
          if (afterHref) router.push(afterHref, { scroll: false });
          router.refresh();
        });
      }}
    >
      <input autoFocus value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="Why? e.g. duplicate, test entry" aria-label="Reason for deleting" className="h-8 w-60 rounded-md border border-line bg-white px-2 text-sm" />
      <button disabled={pending || !reason.trim()} className="h-8 rounded-md bg-red-600 px-3 text-sm font-semibold text-white disabled:opacity-50">{pending ? "Deleting…" : `Delete ${what}`}</button>
      <button type="button" onClick={() => setAsking(false)} className="text-sm font-semibold text-slate-600 hover:underline">Cancel</button>
      {error && <span role="alert" className="text-sm text-red-700">{error}</span>}
    </form>
  );
}

export function EmailForm({
  applicantId,
  to,
  reminder,
  templates = [],
  sendingReady,
}: {
  applicantId: string;
  to: string;
  reminder: { subject: string; body: string };
  templates?: { id: string; name: string; subject: string; body: string }[];
  sendingReady: boolean;
}) {
  const [kind, setKind] = useState<"reminder" | "personal">("reminder");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [templateId, setTemplateId] = useState("");
  const templateName = templates.find((t) => t.id === templateId)?.name ?? "";
  const [state, action, pending] = useActionState(async (prev: ActionResult | null, fd: FormData) => {
    const res = await emailLead(prev, fd);
    if (res.ok && fd.get("kind") === "personal") {
      setSubject("");
      setBody("");
      setTemplateId("");
    }
    return res;
  }, null);
  const mail = kind === "reminder" ? reminder : { subject, body };
  const mailto = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(mail.subject)}&body=${encodeURIComponent(mail.body.replace(/\r?\n/g, "\r\n"))}`;

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="applicant_id" value={applicantId} />
      <input type="hidden" name="kind" value={kind} />
      {kind === "personal" && templateName && <input type="hidden" name="template" value={templateName} />}
      <div className="inline-flex rounded-lg border border-line p-0.5 text-sm" role="group" aria-label="Type of email">
        {(["reminder", "personal"] as const).map((k) => (
          <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={`rounded-md px-3 py-1.5 font-medium ${kind === k ? "bg-navy-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}>
            {k === "reminder" ? "Reminder" : templates.length ? "Template / personal" : "Personal email"}
          </button>
        ))}
      </div>
      <p className="text-sm text-muted">To <strong className="break-all font-semibold text-navy-900">{to}</strong></p>
      {kind === "reminder" ? (
        <div className="rounded-lg border border-line bg-slate-50 p-4 text-sm">
          <p className="font-semibold text-navy-900">{reminder.subject}</p>
          <p className="mt-2 whitespace-pre-line break-words text-ink">{reminder.body}</p>
        </div>
      ) : (
        <>
          {templates.length > 0 && (
            <label className="block text-xs font-semibold text-slate-600">
              Start from a template
              <select
                value={templateId}
                onChange={(e) => {
                  const t = templates.find((x) => x.id === e.target.value);
                  setTemplateId(e.target.value);
                  setSubject(t?.subject ?? "");
                  setBody(t?.body ?? "");
                }}
                className={`${input} mt-1`}
              >
                <option value="">None, write my own</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
              <span className="mt-1 block font-normal text-muted">The student&apos;s details are filled in. You can change the text before sending.</span>
            </label>
          )}
          <label className="block text-xs font-semibold text-slate-600">Subject<input name="subject" required maxLength={150} value={subject} onChange={(e) => setSubject(e.target.value)} className={`${input} mt-1`} /></label>
          <label className="block text-xs font-semibold text-slate-600">Message<textarea name="body" required rows={7} maxLength={3500} value={body} onChange={(e) => setBody(e.target.value)} className={`${input} mt-1`} /></label>
        </>
      )}
      {sendingReady ? (
        <div className="flex flex-wrap items-center gap-3">
          <button disabled={pending} className={primary}>{pending ? "Sending…" : kind === "reminder" ? "Send reminder" : "Send email"}</button>
          <Result state={state} />
        </div>
      ) : (
        <div className="space-y-2">
          <a href={mailto} className={`${primary} inline-flex items-center gap-1.5`}><Mail className="h-4 w-4" aria-hidden /> Open in my email app</a>
          <p className="text-xs text-amber-800">Sending from here isn&apos;t switched on yet. This opens the same message in your own email app. Add a comment afterwards so the team knows it was sent.</p>
        </div>
      )}
    </form>
  );
}
