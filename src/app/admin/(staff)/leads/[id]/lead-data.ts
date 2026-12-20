import "server-only";
import { can, type Staff } from "@/lib/admin";
import type { LeadStatus, Stage } from "@/lib/admin-labels";
import { applicationSummary } from "@/lib/application-summary";
import type { PortalLogin } from "./PortalTools";
import type { AcademicRow, EmploymentRow, Progress } from "@/lib/form-config";
import type { createClient } from "@/lib/supabase/server";

export type Lead = {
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

export type Activity = { id: string; type: string; outcome: string | null; note: string | null; follow_up_at: string | null; created_at: string; staff: { name: string } | null };
export type Doc = { id: string; doc_type: string; file_path: string; status: "uploaded" | "approved" | "reupload_requested"; review_note: string | null; created_at: string };
export type Payment = { id: string; amount_paid: number | null; transaction_id: string | null; bank: string | null; paid_on: string | null; receipt_path: string | null; status: "submitted" | "verified" | "rejected"; reject_reason: string | null; created_at: string; verified_at: string | null };

export type LeadData = NonNullable<Awaited<ReturnType<typeof loadLead>>>;

/** Everything staff see about one lead, for the pop-up and the full page. Null if it's hidden from this person. */
export async function loadLead(supabase: Awaited<ReturnType<typeof createClient>>, staff: Staff, id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const { data: lead } = await supabase.from("applicants").select("*").eq("id", id).maybeSingle<Lead>();
  if (!lead) return null;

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
  // Officers can look at unassigned leads, but only work the ones they've picked up.
  const canWork = can.workLeads(staff.role) && (staff.role !== "officer" || lead.assigned_officer_id === staff.id);
  const docTypes = [...new Set([...required, ...docs.map((d) => d.doc_type), ...(canWork ? ["experience_certificate", "other_document"] : [])])];
  const photo = docByType.get("photo");
  const photoUrl = photo ? urls.get(photo.file_path) : null;
  const fee = (settings.data?.fees as Record<string, number | null> | null)?.[lead.program] ?? null;

  const portal = canWork ? ((await supabase.rpc("staff_portal_login", { p_applicant: id })).data as PortalLogin | null) : null;

  return {
    lead,
    portal,
    form: {
      id: lead.id,
      program: lead.program,
      personal: (app.data?.personal ?? {}) as Record<string, string>,
      contact: (app.data?.contact ?? {}) as Record<string, string>,
      academics: (academics.data ?? []) as AcademicRow[],
      employment: (employment.data ?? []) as EmploymentRow[],
      locked: app.data?.locked ?? false,
    },
    app: app.data,
    summary,
    hasForm,
    required,
    docs,
    docTypes,
    docByType,
    pays,
    prog,
    urls,
    photoUrl,
    fee,
    activities: (activities.data ?? []) as unknown as Activity[],
    officers: (officers.data ?? []).map((o) => ({ id: o.id as string, name: o.name as string })),
    officerName: officerName as Record<string, string>,
    canWork,
    canClaim: can.claim(staff.role) && !lead.assigned_officer_id,
  };
}
