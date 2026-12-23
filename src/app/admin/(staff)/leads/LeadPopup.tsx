import Link from "next/link";
import { MessageCircle, Phone } from "lucide-react";
import { can, type Staff } from "@/lib/admin";
import { pkt, relative, waLink } from "@/lib/admin-labels";
import { emailReady } from "@/lib/email";
import { emailOptionsFor } from "@/lib/email-templates";
import { siteUrl, type createClient } from "@/lib/supabase/server";
import { Empty, LeadStatusBadge, ProgramBadge, StageBadge } from "../ui";
import { ActivityForm, AssignControl, StageActions } from "./[id]/LeadControls";
import { DeleteLeads, EmailForm, LeadDetails, PickUpButton } from "./[id]/LeadTools";
import { NextStep, PortalAccess } from "./[id]/PortalTools";
import { loadLead } from "./[id]/lead-data";
import { DocumentsPanel, FormPanel, HistoryPanel, PaymentsPanel } from "./[id]/panels";
import { LeadDialog, type LeadTab } from "./LeadDialog";

const h3 = "mb-2 text-sm font-bold text-navy-900";

export async function LeadPopup({ supabase, staff, id, closeHref }: { supabase: Awaited<ReturnType<typeof createClient>>; staff: Staff; id: string; closeHref: string }) {
  const data = await loadLead(supabase, staff, id);
  if (!data)
    return (
      <LeadDialog
        title="Lead"
        closeHref={closeHref}
        header={<p className="pb-4 text-lg font-bold text-navy-900">Lead</p>}
        tabs={[{ id: "none", label: "Lead", content: <Empty>This lead isn&apos;t available. It may have been deleted or assigned to someone else.</Empty> }]}
      />
    );

  const { lead, app, portal, canWork, canClaim, activities, officers, officerName } = data;
  const percent = app?.percent_complete ?? 0;
  const minFollowUp = new Date().toLocaleString("sv-SE", { timeZone: "Asia/Karachi" }).slice(0, 16).replace(" ", "T");
  // Officers can't read the form or history of a lead they haven't picked up.
  const canRead = staff.role !== "officer" || canWork;

  const tabs: LeadTab[] = [
    {
      id: "details",
      label: "Details",
      content: (
        <div className="space-y-6">
          {canClaim && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <PickUpButton applicantId={lead.id} />
            </div>
          )}
          <LeadDetails lead={lead} canEdit={canWork} />
          {portal && (
            <section className="border-t border-line pt-5">
              <h3 className={h3}>Portal login</h3>
              <PortalAccess applicantId={lead.id} login={portal} isSuperAdmin={staff.role === "super_admin"} sendingReady={emailReady()} />
            </section>
          )}
          <dl className="grid grid-cols-[6rem_1fr] gap-x-3 gap-y-2 border-t border-line pt-5 text-sm">
            <dt className="text-muted">Officer</dt>
            <dd className="text-ink">
              {can.assign(staff.role) ? (
                <AssignControl key={lead.assigned_officer_id ?? "none"} applicantId={lead.id} current={lead.assigned_officer_id} officers={officers} hideLabel />
              ) : lead.assigned_officer_id ? (
                (officerName[lead.assigned_officer_id] ?? "—")
              ) : (
                "Unassigned"
              )}
            </dd>
            {[
              ["Signed up", pkt(lead.created_at)],
              ["Came from", lead.utm_source || lead.how_heard || "Direct"],
              ["Last contact", lead.last_contacted_at ? pkt(lead.last_contacted_at) : "Not contacted yet"],
              ["Follow-up", lead.next_follow_up_at ? pkt(lead.next_follow_up_at) : "None set"],
            ].map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-muted">{k}</dt>
                <dd className="text-ink">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      ),
    },
  ];
  const mail = canWork ? await emailOptionsFor(supabase, { ...lead, email: lead.email }, percent, siteUrl()) : null;
  if (canWork && mail)
    tabs.push(
      { id: "log", label: "Call / comment", content: <ActivityForm applicantId={lead.id} currentStatus={lead.lead_status} minFollowUp={minFollowUp} /> },
      { id: "email", label: "Email", content: <EmailForm applicantId={lead.id} to={lead.email} reminder={mail.reminder} templates={mail.templates} sendingReady={emailReady()} /> },
    );
  if (canRead)
    tabs.push(
      {
        id: "form",
        label: `Admission form (${percent}%)`,
        content: (
          <div className="space-y-6">
            <FormPanel data={data} />
            <section>
              <h3 className={h3}>Documents</h3>
              <DocumentsPanel data={data} />
            </section>
            <section>
              <h3 className={h3}>Payments</h3>
              <PaymentsPanel data={data} staff={staff} />
            </section>
          </div>
        ),
      },
      { id: "history", label: `History (${activities.length})`, content: <HistoryPanel data={data} /> },
    );

  return (
    <LeadDialog
      title={lead.full_name}
      closeHref={closeHref}
      tabs={tabs}
      header={
        <div className="flex flex-wrap items-start justify-between gap-3 pr-10">
          <div className="min-w-0">
            <h2 className="break-words text-xl font-bold text-navy-900">{lead.full_name}</h2>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
              <ProgramBadge program={lead.program} /> <span className="font-mono">{lead.applicant_no}</span> <span>signed up {relative(lead.created_at)}</span>
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <StageBadge stage={lead.stage} />
              <LeadStatusBadge status={lead.lead_status} />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={`tel:${lead.mobile}`} className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3 py-2 text-sm font-semibold text-white hover:bg-navy-800">
              <Phone className="h-4 w-4" aria-hidden /> {lead.mobile}
            </a>
            <a href={waLink(lead.mobile)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg bg-[#1da851] px-3 py-2 text-sm font-semibold text-white hover:opacity-90">
              <MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp
            </a>
          </div>
          {canWork && (
            <div className="w-full">
              {can.confirmAdmission(staff.role) && (lead.stage === "fee_verified" || lead.stage === "test_interview") ? (
                <StageActions applicantId={lead.id} stage={lead.stage} />
              ) : (
                <NextStep key={lead.stage} applicantId={lead.id} stage={lead.stage} hasCnic={!!lead.cnic} />
              )}
            </div>
          )}
        </div>
      }
      footer={
        <>
          <Link href={`/admin/leads/${lead.id}`} className="text-sm font-semibold text-teal-700 hover:underline">Open full page</Link>
          {can.deleteLeads(staff.role) && <DeleteLeads ids={[lead.id]} afterHref={closeHref} />}
        </>
      }
    />
  );
}
