"use client";

import { useActionState, useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { ActionResult } from "@/lib/admin";
import { fillTemplate, type EmailTemplate } from "@/lib/lead-emails";
import { deleteTemplate, saveTemplate } from "./actions";

const input = "w-full rounded-lg border border-line bg-white px-3 py-2 text-sm font-normal text-ink focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20";
const primary = "rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60";

const SAMPLE_STUDENT = {
  full_name: "Ayesha Khan",
  applicant_no: "IGC-26-0001",
  program: "DPT" as const,
  stage: "form_in_progress" as const,
  email: "ayesha@example.com",
  officer_name: "Sana Ahmed",
};
const NEW_BODY =
  "Assalam-o-Alaikum {first_name},\n\n\n\nYour applicant number is {applicant_no}. If you need help, reply to this email or WhatsApp us on {whatsapp}.\n\nIKHLAS Admissions";

function Result({ state }: { state: ActionResult | null }) {
  if (!state) return null;
  return <p role="status" className={`text-sm ${state.ok ? "text-teal-700" : "text-red-700"}`}>{state.ok ? state.message : state.error}</p>;
}

/** Edit form for one template. With template = null it's the "New template" form. */
export function TemplateEditor({ template, help, site }: { template: EmailTemplate | null; help?: string; site: string }) {
  const isNew = !template;
  const [open, setOpen] = useState(false);
  const [subject, setSubject] = useState(template?.subject ?? "");
  const [body, setBody] = useState(template?.body ?? NEW_BODY);
  const [preview, setPreview] = useState(false);
  const [deleting, startDelete] = useTransition();
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [state, action, pending] = useActionState(async (prev: ActionResult | null, fd: FormData) => {
    const res = await saveTemplate(prev, fd);
    if (res.ok) {
      setOpen(false);
      if (isNew) {
        setSubject("");
        setBody(NEW_BODY);
      }
    }
    return res;
  }, null);
  const filled = fillTemplate({ subject, body }, SAMPLE_STUDENT, { percent: 45, site });

  if (!open)
    return isNew ? (
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-teal-600 px-4 py-2 text-sm font-semibold text-teal-700 hover:bg-teal-50">
          <Plus className="h-4 w-4" aria-hidden /> New template
        </button>
        {state?.ok && <Result state={state} />}
      </div>
    ) : (
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-white px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-navy-900">
            {template.name}
            {!template.is_active && <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-600">Off</span>}
          </p>
          <p className="truncate text-xs text-muted">{template.subject}</p>
          {help && <p className="mt-1 text-xs text-muted">{help}</p>}
        </div>
        {state?.ok && <Result state={state} />}
        <button type="button" onClick={() => setOpen(true)} className="rounded-lg border border-line px-3 py-1.5 text-sm font-semibold text-navy-900 hover:bg-slate-50">
          Edit
        </button>
      </div>
    );

  return (
    <form action={action} className="space-y-3 rounded-xl border border-teal-600/40 bg-white p-4">
      <input type="hidden" name="id" value={template?.id ?? ""} />
      {help && <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-muted">{help}</p>}
      <label className="block text-xs font-semibold text-slate-600">
        Template name (only staff see this)
        <input name="name" required maxLength={80} defaultValue={template?.name ?? ""} placeholder="e.g. Test date reminder" className={`${input} mt-1`} />
      </label>
      <label className="block text-xs font-semibold text-slate-600">
        Subject
        <input name="subject" required maxLength={150} value={subject} onChange={(e) => setSubject(e.target.value)} className={`${input} mt-1`} />
      </label>
      <label className="block text-xs font-semibold text-slate-600">
        Email
        <textarea name="body" required rows={12} maxLength={5000} value={body} onChange={(e) => setBody(e.target.value)} className={`${input} mt-1`} />
      </label>
      <label className="flex items-center gap-2 text-sm text-ink">
        <input type="checkbox" name="is_active" defaultChecked={template?.is_active ?? true} className="h-4 w-4 accent-teal-700" />
        {template?.key === "attempted_contact" ? "On: send this email automatically" : "On: staff can use this email"}
      </label>

      <div>
        <button type="button" onClick={() => setPreview((v) => !v)} className="text-sm font-semibold text-teal-700 hover:underline">
          {preview ? "Hide preview" : "Preview with a sample student"}
        </button>
        {preview && (
          <div className="mt-2 rounded-lg border border-line bg-slate-50 p-4 text-sm">
            <p className="font-semibold text-navy-900">{filled.subject}</p>
            <p className="mt-2 whitespace-pre-line break-words text-ink">{filled.body}</p>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} className={primary}>{pending ? "Saving…" : isNew ? "Create template" : "Save changes"}</button>
        <button type="button" onClick={() => setOpen(false)} className="text-sm font-semibold text-slate-600 hover:underline">
          Cancel
        </button>
        <Result state={state} />
        {deleteError && <p className="text-sm text-red-700">{deleteError}</p>}
        {template && !template.key && (
          <button
            type="button"
            disabled={deleting}
            onClick={() => {
              if (!window.confirm(`Delete the template "${template.name}"? This can't be undone.`)) return;
              startDelete(async () => {
                const r = await deleteTemplate(template.id);
                if (!r.ok) setDeleteError(r.error);
              });
            }}
            className="ml-auto inline-flex items-center gap-1.5 text-sm font-semibold text-red-700 hover:underline disabled:opacity-60"
          >
            <Trash2 className="h-4 w-4" aria-hidden /> {deleting ? "Deleting…" : "Delete"}
          </button>
        )}
      </div>
    </form>
  );
}
