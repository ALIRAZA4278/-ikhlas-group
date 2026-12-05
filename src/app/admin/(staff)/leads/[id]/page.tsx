import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, Mail, MessageCircle, Phone } from "lucide-react";
import { applicationSummary } from "@/lib/application-summary";
import { can, requireStaff } from "@/lib/admin";
import { ACTIVITY_LABEL, STAGE_LABEL, STAGE_ORDER, pkt, relative, waLink, type LeadStatus, type Stage } from "@/lib/admin-labels";
import { DOC_TYPES, type AcademicRow, type EmploymentRow, type Progress } from "@/lib/form-config";
import { Card, Empty, LeadStatusBadge, ProgramBadge, StageBadge } from "../../ui";
import { PaymentReview } from "../../payments/PaymentReview";
import { ActivityForm, AssignControl, DocumentRow, StageActions } from "./LeadControls";

export const metadata = { title: "Lead" };

type Lead = {
  id: string;
  applicant_no: string;
  full_name: string;
  email: string;
  mobile: string;
  city: string | null;
  cnic: string | null;
  program: "DPT" | "BSN";
  stage: Stage;
  lead_status: LeadStatus;
  assigned_officer_id: string | null;
  last_contacted_at: string | null;
  next_follow_up_at: string | null;
  how_heard: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  fbclid: string | null;
  gclid: string | null;
  landing_page: string | null;
  referrer: string | null;
  device: string | null;
  created_at: string;
};

type Activity = { id: string; type: string; outcome: string | null; note: string | null; follow_up_at: string | null; created_at: string; staff: { name: string } | null };
type Doc = { id: string; doc_type: string; file_path: string; status: "uploaded" | "approved" | "reupload_requested"; review_note: string | null; created_at: string };
type Payment = { id: string; amount_paid: number | null; transaction_id: string | null; bank: string | null; paid_on: string | null; receipt_path: string | null; status: "submitted" | "verified" | "rejected"; reject_reason: string | null; created_at: string; verified_at: string | null };

export default async function LeadPage({ params }: PageProps<"/admin/leads/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase, staff } = await requireStaff(["super_admin", "manager", "officer", "viewer"]);

  const { data: lead } = await supabase.from("applicants").select("*").eq("id", id).maybeSingle<Lead>();
  if (!lead) notFound();

  const [app, academics, employment, documents, payments, activities, progress, officers, settings] = await Promise.all([
    supabase.from("applications").select("personal, contact, percent_complete, submitted_at, locked").eq("applicant_id", id).maybeSingle(),
    supabase.from("academic_records").select("level, board, board_city, year, roll_no, marks_obtained, total_marks, percentage, result_awaited").eq("applicant_id", id),
    supabase.from("employment_records").select("organization, position, duration, responsibilities").eq("applicant_id", id).order("created_at"),
    supabase.from("documents").select("id, doc_type, file_path, status, review_note, created_at").eq("applicant_id", id),
    supabase.from("payments").select("id, amount_paid, transaction_id, bank, paid_on, receipt_path, status, reject_reason, created_at, verified_at").eq("applicant_id", id).order("created_at", { ascending: false }),
    supabase.from("lead_activities").select("id, type, outcome, note, follow_up_at, created_at, staff:staff_users(name)").eq("applicant_id", id).order("created_at", { ascending: false }).limit(200),
    supabase.rpc("applicant_progress_for_staff", { p_applicant: id }),
    supabase.from("staff_users").select("id, name").eq("is_active", true).in("role", ["officer", "manager"]).order("name"),
    supabase.from("settings").select("fees").single(),
  ]);

  const docs = (documents.data ?? []) as Doc[];
  const pays = (payments.data ?? []) as Payment[];
  const prog = progress.data as Progress | null;
  const officerName = Object.fromEntries((officers.data ?? []).map((o) => [o.id, o.name]));

  // Signed URLs (10 min) for every stored file, one request per bucket.
  const paths = [...docs.map((d) => d.file_path), ...pays.map((p) => p.receipt_path).filter(Boolean)] as string[];
  const byBucket = new Map<string, string[]>();
  for (const p of paths) {
    const [bucket, ...rest] = p.split("/");
    byBucket.set(bucket, [...(byBucket.get(bucket) ?? []), rest.join("/")]);
  }
  const urls = new Map<string, string>();
  await Promise.all(
    [...byBucket].map(async ([bucket, list]) => {
      const { data } = await supabase.storage.from(bucket).createSignedUrls(list, 600);
      data?.forEach((s, i) => s.signedUrl && urls.set(`${bucket}/${list[i]}`, s.signedUrl));
    }),
  );

  const summary = applicationSummary({
    applicant: lead,
    personal: (app.data?.personal ?? {}) as Record<string, string>,
    contact: (app.data?.contact ?? {}) as Record<string, string>,
    academics: (academics.data ?? []) as AcademicRow[],
    employment: (employment.data ?? []) as EmploymentRow[],
  });
  const hasForm = (app.data?.percent_complete ?? 0) > 0;
  const required = prog?.required_docs ?? [];
  const docByType = new Map(docs.map((d) => [d.doc_type, d]));
  const docTypes = [...new Set([...required, ...docs.map((d) => d.doc_type)])];
  const photo = docByType.get("photo");
  const photoUrl = photo ? urls.get(photo.file_path) : null;
  const fee = (settings.data?.fees as Record<string, number | null> | null)?.[lead.program] ?? null;

  const canWork = can.workLeads(staff.role);
  const stageIndex = STAGE_ORDER.indexOf(lead.stage);
  const followOverdue = lead.next_follow_up_at && new Date(lead.next_follow_up_at) < new Date();
  const minFollowUp = new Date().toLocaleString("sv-SE", { timeZone: "Asia/Karachi" }).slice(0, 16).replace(" ", "T");
  const firstName = lead.full_name.split(" ")[0];
  const waText = encodeURIComponent(`Assalam-o-Alaikum ${firstName}, this is ${staff.name.split(" (")[0]} from IKHLAS admissions regarding your ${lead.program === "DPT" ? "DPT" : "BS Nursing"} application (${lead.applicant_no}).`);

  return (
    <>
      <Link href="/admin/leads" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-teal-700 hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Leads
      </Link>

      {/* Header */}
      <div className="rounded-xl border border-line bg-white p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex gap-4">
            {photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL, not worth the image optimizer
              <img src={photoUrl} alt="" className="h-16 w-16 shrink-0 rounded-lg object-cover ring-1 ring-line" />
            ) : (
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-slate-100 font-display text-xl font-bold text-slate-500">
                {lead.full_name.slice(0, 1)}
              </span>
            )}
            <div>
              <h1 className="text-2xl font-bold text-navy-900">{lead.full_name}</h1>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
                <ProgramBadge program={lead.program} />
                <span className="font-mono">{lead.applicant_no}</span>·<span>{lead.city ?? "—"}</span>·<span title={pkt(lead.created_at)}>signed up {relative(lead.created_at)}</span>
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <StageBadge stage={lead.stage} />
                <LeadStatusBadge status={lead.lead_status} />
                {lead.next_follow_up_at && (
                  <span className={`text-xs font-semibold ${followOverdue ? "text-red-700" : "text-violet-700"}`}>
                    Follow-up {pkt(lead.next_follow_up_at)}
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-3 lg:items-end">
            <div className="flex flex-wrap gap-2">
              <a href={`tel:${lead.mobile}`} className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3 py-2 text-sm font-semibold text-white hover:bg-navy-800">
                <Phone className="h-4 w-4" aria-hidden /> {lead.mobile}
              </a>
              <a href={`${waLink(lead.mobile)}?text=${waText}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg bg-[#1da851] px-3 py-2 text-sm font-semibold text-white hover:opacity-90">
                <MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp
              </a>
              <a href={`mailto:${lead.email}`} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-sm font-semibold text-navy-900 hover:bg-slate-50">
                <Mail className="h-4 w-4" aria-hidden /> Email
              </a>
            </div>
            {can.assign(staff.role) ? (
              <AssignControl applicantId={lead.id} current={lead.assigned_officer_id} officers={(officers.data ?? []).map((o) => ({ id: o.id, name: o.name }))} />
            ) : (
              <p className="text-xs text-muted">Officer: <strong className="text-navy-900">{lead.assigned_officer_id ? (officerName[lead.assigned_officer_id] ?? "—") : "Unassigned"}</strong></p>
            )}
          </div>
        </div>

        {/* Stage track */}
        <ol className="mt-5 grid grid-cols-4 gap-1 sm:grid-cols-8">
          {STAGE_ORDER.map((s, i) => (
            <li key={s} className="text-center">
              <div className={`h-1.5 rounded-full ${i <= stageIndex ? "bg-teal-600" : "bg-slate-200"}`} />
              <p className={`mt-1 text-[11px] leading-tight ${i === stageIndex ? "font-bold text-navy-900" : "text-muted"}`}>{STAGE_LABEL[s]}</p>
            </li>
          ))}
        </ol>
        {can.confirmAdmission(staff.role) && (
          <div className="mt-4">
            <StageActions applicantId={lead.id} stage={lead.stage} />
          </div>
        )}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.1fr_1fr]">
        {/* Left: work the lead */}
        <div className="space-y-6">
          {canWork && (
            <Card title="Log a call, message or note">
              <ActivityForm applicantId={lead.id} currentStatus={lead.lead_status} minFollowUp={minFollowUp} />
            </Card>
          )}
          <Card title={`History (${activities.data?.length ?? 0})`}>
            {activities.data?.length ? (
              <ol className="relative space-y-4 border-l border-line pl-5">
                {(activities.data as unknown as Activity[]).map((a) => (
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
            )}
          </Card>
        </div>

        {/* Right: application, documents, payments */}
        <div className="space-y-6">
          <Card
            title="Payments"
            action={fee != null && <span className="text-xs text-muted">Fee: Rs. {Number(fee).toLocaleString("en-PK")}</span>}
          >
            {pays.length ? (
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
              <Empty>{app.data?.locked ? "Form submitted, no receipt uploaded yet." : "No payment yet. Fee is paid after the form is submitted."}</Empty>
            )}
          </Card>

          <Card
            title="Documents"
            action={
              <span className="text-xs text-muted">
                {docs.filter((d) => d.status === "approved").length}/{required.length} approved
              </span>
            }
          >
            {docTypes.length ? (
              <ul className="divide-y divide-line">
                {docTypes.map((t) => {
                  const d = docByType.get(t);
                  if (!d)
                    return (
                      <li key={t} className="flex items-center justify-between py-2.5 text-sm">
                        <span className="font-medium text-navy-900">{DOC_TYPES[t]?.label ?? t}</span>
                        <span className="text-xs font-semibold text-slate-400">Not uploaded</span>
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
                    />
                  );
                })}
              </ul>
            ) : (
              <Empty>The applicant hasn&apos;t reached the documents step yet.</Empty>
            )}
          </Card>

          <Card
            title="Application form"
            action={
              <span className="text-xs text-muted">
                {app.data?.submitted_at ? <>Submitted {pkt(app.data.submitted_at)}</> : <>{app.data?.percent_complete ?? 0}% complete</>}
              </span>
            }
          >
            {hasForm ? (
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
                {prog && Object.values(prog.missing ?? {}).some((m) => m.length) && !app.data?.locked && (
                  <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
                    Still missing: {Object.values(prog.missing).flat().map((m) => DOC_TYPES[m]?.label ?? m.replace(/_/g, " ")).join(", ")}
                  </p>
                )}
              </div>
            ) : (
              <Empty>The applicant hasn&apos;t started the form yet.</Empty>
            )}
          </Card>

          <Card title="Lead source">
            <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-1 text-sm">
              {[
                ["How they heard", lead.how_heard],
                ["UTM source", lead.utm_source],
                ["UTM medium", lead.utm_medium],
                ["UTM campaign", lead.utm_campaign],
                ["UTM content", lead.utm_content],
                ["Ad click", lead.fbclid ? "Facebook / Instagram ad" : lead.gclid ? "Google ad" : null],
                ["Landing page", lead.landing_page],
                ["Referrer", lead.referrer],
                ["Device", lead.device],
                ["Email", lead.email],
                ["CNIC", lead.cnic],
                ["Last contacted", lead.last_contacted_at ? pkt(lead.last_contacted_at) : null],
              ].map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="text-muted">{k}</dt>
                  <dd className="break-all text-ink">{v || "—"}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </div>
      </div>
    </>
  );
}
