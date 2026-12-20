import { Check } from "lucide-react";
import { can, type Staff } from "@/lib/admin";
import { ACTIVITY_LABEL, pkt, relative } from "@/lib/admin-labels";
import { DOC_TYPES } from "@/lib/form-config";
import { PaymentReview } from "../../payments/PaymentReview";
import { Empty } from "../../ui";
import { ApplicationForm } from "./ApplicationForm";
import { DocumentUpload } from "./DocumentUpload";
import { DocumentRow } from "./LeadControls";
import { ReceiptUpload } from "./ReceiptUpload";
import type { LeadData } from "./lead-data";

// The parts of a lead shown in both the pop-up and the full page.

export function HistoryPanel({ data: { activities } }: { data: LeadData }) {
  return activities.length ? (
              <ol className="relative space-y-4 border-l border-line pl-5">
                {activities.map((a) => (
                  <li key={a.id} className="relative">
                    <span className={`absolute -left-[26px] top-1 h-3 w-3 rounded-full ring-4 ring-white ${a.type === "system" ? "bg-slate-300" : a.type === "status_change" ? "bg-violet-500" : "bg-teal-600"}`} />
                    <p className="text-xs text-muted">
                      <strong className="font-semibold text-navy-900">{ACTIVITY_LABEL[a.type] ?? a.type}</strong>
                      {a.outcome && <> · {a.outcome}</>} · {a.staff?.name ?? (a.type === "system" ? "System" : "—")} · <span title={pkt(a.created_at)}>{relative(a.created_at)}</span>
                    </p>
                    {a.note && <p className="mt-0.5 whitespace-pre-line text-sm text-ink">{a.note}</p>}
                    {a.follow_up_at && <p className="mt-0.5 text-xs font-medium text-violet-700">Follow-up set for {pkt(a.follow_up_at)}</p>}
                  </li>
                ))}
              </ol>
            ) : (
              <Empty>No activity yet.</Empty>
            );
}

export function PaymentsPanel({ data: { lead, pays, urls, fee, app, canWork }, staff }: { data: LeadData; staff: Staff }) {
  const canUpload = canWork && (lead.stage === "form_submitted" || lead.stage === "fee_submitted") && !pays.some((p) => p.status === "verified");
  const list = pays.length ? (
              <ul className="divide-y divide-line">
                {pays.map((p) => (
                  <li key={p.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span>
                        <strong className="text-navy-900">Rs. {Number(p.amount_paid ?? 0).toLocaleString("en-PK")}</strong> · Txn <span className="font-mono">{p.transaction_id}</span>
                        <span className="block text-xs text-muted">{p.bank ?? "—"} · paid {p.paid_on ?? "—"} · uploaded {relative(p.created_at)}</span>
                      </span>
                      <span className={`text-xs font-bold ${p.status === "verified" ? "text-emerald-700" : p.status === "rejected" ? "text-red-700" : "text-amber-700"}`}>
                        {p.status === "verified" ? "Verified" : p.status === "rejected" ? "Rejected" : "Waiting for verification"}
                      </span>
                    </div>
                    {p.reject_reason && <p className="mt-1 text-xs text-red-700">Reason: {p.reject_reason}</p>}
                    <div className="mt-2 flex flex-wrap items-start gap-3">
                      {p.receipt_path && urls.get(p.receipt_path) && (
                        <a href={urls.get(p.receipt_path)} target="_blank" rel="noopener noreferrer" className="rounded-md border border-line px-2.5 py-1 text-xs font-semibold text-navy-900 hover:bg-slate-50">
                          View receipt
                        </a>
                      )}
                      {p.status === "submitted" && can.verifyPayments(staff.role) && <PaymentReview paymentId={p.id} expected={fee} paid={p.amount_paid} />}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>{app?.locked ? "Form submitted, no receipt uploaded yet." : "No payment yet. Fee is paid after the form is submitted."}</Empty>
            );
  return (
    <div className="space-y-3">
      {list}
      {canUpload && <ReceiptUpload applicantId={lead.id} fee={fee} replacing={pays.some((p) => p.status === "submitted")} />}
    </div>
  );
}

export function DocumentsPanel({ data: { lead, required, docTypes, docByType, urls, canWork } }: { data: LeadData }) {
  return docTypes.length ? (
              <ul className="divide-y divide-line">
                {docTypes.map((t) => {
                  const d = docByType.get(t);
                  if (!d)
                    return (
                      <li key={t} className="flex flex-wrap items-center gap-2 py-2.5 text-sm">
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium text-navy-900">{DOC_TYPES[t]?.label ?? t}</span>
                          <span className="text-xs font-semibold text-slate-500">{required.includes(t) ? "Not uploaded" : "Optional"}</span>
                        </span>
                        {canWork && <DocumentUpload applicantId={lead.id} type={t} />}
                      </li>
                    );
                  return (
                    <DocumentRow
                      key={t}
                      id={d.id}
                      label={DOC_TYPES[t]?.label ?? t}
                      status={d.status}
                      note={d.review_note}
                      url={urls.get(d.file_path) ?? null}
                      canReview={canWork}
                    >
                      {canWork && <DocumentUpload applicantId={lead.id} type={t} status={d.status} />}
                    </DocumentRow>
                  );
                })}
              </ul>
            ) : (
              <Empty>The applicant hasn&apos;t reached the documents step yet.</Empty>
            );
}

export function FormPanel({ data: { hasForm, summary, prog, app, form, canWork } }: { data: LeadData }) {
  const view = hasForm ? (
              <div className="space-y-4">
                {summary.map((s) => {
                  const done = prog?.steps?.includes(s.step);
                  return (
                    <div key={s.slug}>
                      <h3 className="mb-1 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
                        {done && <Check className="h-3.5 w-3.5 text-teal-600" aria-hidden />} {s.title}
                      </h3>
                      <dl className="grid grid-cols-[minmax(0,10rem)_1fr] gap-x-3 gap-y-1 text-sm">
                        {s.rows.map(([k, v]) => (
                          <div key={k} className="contents">
                            <dt className="text-muted">{k}</dt>
                            <dd className={v ? "text-ink" : "text-slate-400"}>{v || "—"}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  );
                })}
                {prog && Object.values(prog.missing ?? {}).some((m) => m.length) && !app?.locked && (
                  <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
                    Still missing: {Object.values(prog.missing).flat().map((m) => DOC_TYPES[m]?.label ?? m.replace(/_/g, " ")).join(", ")}
                  </p>
                )}
              </div>
            ) : (
              <Empty>The applicant hasn&apos;t started the form yet.</Empty>
            );
  return <ApplicationForm data={form} canEdit={canWork}>{view}</ApplicationForm>;
}
