import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Mail, MessageCircle, Phone } from "lucide-react";
import { can, requireStaff } from "@/lib/admin";
import { STAGE_LABEL, STAGE_ORDER, pkt, relative, waLink } from "@/lib/admin-labels";
import { emailReady } from "@/lib/email";
import { emailOptionsFor } from "@/lib/email-templates";
import { siteUrl } from "@/lib/supabase/server";
import { Card, LeadStatusBadge, ProgramBadge, StageBadge } from "../../ui";
import { ActivityForm, AssignControl, StageActions } from "./LeadControls";
import { DeleteLeads, EmailForm, LeadDetails, PickUpButton } from "./LeadTools";
import { NextStep, PortalAccess } from "./PortalTools";
import { loadLead } from "./lead-data";
import { DocumentsPanel, FormPanel, HistoryPanel, PaymentsPanel } from "./panels";

export const metadata = { title: "Lead" };

export default async function LeadPage({ params }: PageProps<"/admin/leads/[id]">) {
  const { id } = await params;
  const { supabase, staff } = await requireStaff(["super_admin", "manager", "officer", "viewer"]);

  const data = await loadLead(supabase, staff, id);
  if (!data) notFound();
  const { lead, app, portal, docs, required, fee, photoUrl, officers, officerName, activities, canWork, canClaim } = data;
  const mail = canWork ? await emailOptionsFor(supabase, lead, app?.percent_complete ?? 0, siteUrl()) : null;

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
              <AssignControl applicantId={lead.id} current={lead.assigned_officer_id} officers={officers} />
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
        {canWork && (
          <div className="mt-4">
            {can.confirmAdmission(staff.role) && (lead.stage === "fee_verified" || lead.stage === "test_interview") ? (
              <StageActions applicantId={lead.id} stage={lead.stage} />
            ) : (
              <NextStep key={lead.stage} applicantId={lead.id} stage={lead.stage} hasCnic={!!lead.cnic} />
            )}
          </div>
        )}
        {can.deleteLeads(staff.role) && (
          <div className="mt-4">
            <DeleteLeads ids={[lead.id]} afterHref="/admin/leads" />
          </div>
        )}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.1fr_1fr]">
        {/* Left: work the lead */}
        <div className="space-y-6">
          {canClaim && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <PickUpButton applicantId={lead.id} />
            </div>
          )}
          {canWork && (
            <Card title="Log a call, message or note">
              <ActivityForm applicantId={lead.id} currentStatus={lead.lead_status} minFollowUp={minFollowUp} />
            </Card>
          )}
          {canWork && mail && (
            <Card title="Email this lead">
              <EmailForm applicantId={lead.id} to={lead.email} reminder={mail.reminder} templates={mail.templates} sendingReady={emailReady()} />
            </Card>
          )}
          <Card title={`History (${activities.length})`}>
            <HistoryPanel data={data} />
          </Card>
        </div>

        {/* Right: details, application, documents, payments */}
        <div className="space-y-6">
          <Card title="Details">
            <LeadDetails lead={lead} canEdit={canWork} />
          </Card>
          {portal && (
            <Card title="Portal login">
              <PortalAccess applicantId={lead.id} login={portal} isSuperAdmin={staff.role === "super_admin"} sendingReady={emailReady()} />
            </Card>
          )}
          <Card
            title="Payments"
            action={fee != null && <span className="text-xs text-muted">Fee: Rs. {Number(fee).toLocaleString("en-PK")}</span>}
          >
            <PaymentsPanel data={data} staff={staff} />
          </Card>

          <Card
            title="Documents"
            action={
              <span className="text-xs text-muted">
                {docs.filter((d) => d.status === "approved").length}/{required.length} approved
              </span>
            }
          >
            <DocumentsPanel data={data} />
          </Card>

          <Card
            title="Application form"
            action={
              <span className="text-xs text-muted">
                {app?.submitted_at ? <>Submitted {pkt(app.submitted_at)}</> : <>{app?.percent_complete ?? 0}% complete</>}
              </span>
            }
          >
            <FormPanel data={data} />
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
