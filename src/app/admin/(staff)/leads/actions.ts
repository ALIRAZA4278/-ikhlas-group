"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { friendly, requireStaff, type ActionResult } from "@/lib/admin";
import { LEAD_STATUS_ORDER, type LeadStatus, type Stage } from "@/lib/admin-labels";
import { DOC_TYPES } from "@/lib/form-config";
import { emailReady, sendEmail } from "@/lib/email";
import { loadTemplates, officerName } from "@/lib/email-templates";
import { attemptedContactEmail, portalReadyEmail, reminderEmail } from "@/lib/lead-emails";
import { siteUrl } from "@/lib/supabase/server";

const uuid = z.string().uuid();
const leadStatus = z.enum(LEAD_STATUS_ORDER as [LeadStatus, ...LeadStatus[]]);

export async function assignLeads(applicantIds: string[], officerId: string | null): Promise<ActionResult> {
  const parsed = z.object({ ids: z.array(uuid).min(1).max(500), officer: uuid.nullable() }).safeParse({ ids: applicantIds, officer: officerId });
  if (!parsed.success) return { ok: false, error: "Select at least one lead and an officer." };
  const { supabase } = await requireStaff();
  const { data, error } = await supabase.rpc("staff_assign_leads", { p_applicants: parsed.data.ids, p_officer: parsed.data.officer });
  if (error) return { ok: false, error: friendly(error) };
  refresh();
  return { ok: true, message: `${data} lead${data === 1 ? "" : "s"} ${parsed.data.officer ? "assigned" : "unassigned"}.` };
}

const ActivitySchema = z.object({
  applicant_id: uuid,
  type: z.enum(["call", "whatsapp", "email", "walk_in", "note"]),
  outcome: z.string().trim().max(80).optional(),
  note: z.string().trim().max(2000).optional(),
  lead_status: z.union([leadStatus, z.literal("")]).optional(),
  // datetime-local value in Pakistan time, e.g. 2026-12-05T11:00
  follow_up: z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/), z.literal("")]).optional(),
});

export async function logActivity(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = ActivitySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: "Check the form and try again." };
  const d = parsed.data;
  const followUp = d.follow_up ? new Date(`${d.follow_up}:00+05:00`) : null;
  if (followUp && followUp.getTime() < Date.now() - 60_000) return { ok: false, error: "Follow-up time is in the past." };

  const { supabase } = await requireStaff();
  const { data: before } = await supabase.from("applicants").select("lead_status").eq("id", d.applicant_id).maybeSingle<{ lead_status: LeadStatus }>();
  const { error } = await supabase.rpc("staff_log_activity", {
    p_applicant: d.applicant_id,
    p_type: d.type,
    p_outcome: d.outcome || null,
    p_note: d.note || null,
    p_follow_up: followUp?.toISOString() ?? null,
    p_lead_status: d.lead_status || null,
  });
  if (error) return { ok: false, error: friendly(error) };

  // Lead just became "Attempted contact" (e.g. a call that wasn't answered): email the student once, automatically.
  let auto = "";
  if (before && before.lead_status !== "attempted_contact" && d.type !== "email" && emailReady()) {
    const { data: lead } = await supabase
      .from("applicants")
      .select("full_name, email, applicant_no, program, stage, lead_status, assigned_officer_id, applications(percent_complete)")
      .eq("id", d.applicant_id)
      .single<EmailTarget & { lead_status: LeadStatus; assigned_officer_id: string | null }>();
    if (lead?.lead_status === "attempted_contact") {
      const percent = lead.applications?.percent_complete ?? 0;
      const mail = attemptedContactEmail({ ...lead, officer_name: await officerName(supabase, lead.assigned_officer_id) }, percent, siteUrl(), await loadTemplates(supabase));
      if (mail) {
        const sent = await sendEmail({ to: lead.email, ...mail });
        if (sent.ok) {
          await supabase.rpc("staff_log_email", { p_applicant: d.applicant_id, p_template: "auto_attempted_contact", p_subject: mail.subject, p_body: mail.body, p_provider_id: sent.id });
          auto = ` The "we tried to reach you" email was sent to ${lead.email}.`;
        } else auto = ` The automatic email didn't go out: ${sent.error}`;
      }
    }
  }
  refresh();
  return { ok: true, message: `Saved to the lead's history.${auto}` };
}

export async function reviewDocument(documentId: string, approve: boolean, note?: string): Promise<ActionResult> {
  const parsed = z.object({ id: uuid, note: z.string().trim().max(500).optional() }).safeParse({ id: documentId, note });
  if (!parsed.success) return { ok: false, error: "Invalid request." };
  const { supabase } = await requireStaff();
  const { error } = await supabase.rpc("staff_review_document", { p_document: parsed.data.id, p_approve: approve, p_note: parsed.data.note ?? null });
  if (error) return { ok: false, error: friendly(error) };
  refresh();
  return { ok: true };
}

export async function setStage(applicantId: string, stage: "test_interview" | "admission_confirmed"): Promise<ActionResult> {
  const parsed = z.object({ id: uuid, stage: z.enum(["test_interview", "admission_confirmed"]) }).safeParse({ id: applicantId, stage });
  if (!parsed.success) return { ok: false, error: "Invalid request." };
  const { supabase } = await requireStaff();
  const { error } = await supabase.rpc("staff_set_stage", { p_applicant: parsed.data.id, p_stage: parsed.data.stage });
  if (error) return { ok: false, error: friendly(error) };
  refresh();
  return { ok: true };
}

const digits = (v: string) => v.replace(/[\s-]/g, "");
const DetailsSchema = z.object({
  id: uuid,
  full_name: z.string().trim().min(2, "Enter the full name.").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(200),
  mobile: z.string().transform(digits).pipe(z.string().regex(/^03\d{9}$/, "Mobile must look like 03XXXXXXXXX.")),
  cnic: z.string().transform(digits).pipe(z.string().regex(/^(\d{13})?$/, "CNIC must be 13 digits.")),
  city: z.string().trim().max(80),
});

export async function updateLead(details: z.input<typeof DetailsSchema>): Promise<ActionResult> {
  const parsed = DetailsSchema.safeParse(details);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the details and try again." };
  const d = parsed.data;
  const { supabase } = await requireStaff();
  const { data: loginChanged, error } = await supabase.rpc("staff_update_lead", {
    p_applicant: d.id,
    p_full_name: d.full_name,
    p_email: d.email,
    p_mobile: d.mobile,
    p_cnic: d.cnic,
    p_city: d.city,
  });
  if (error) return { ok: false, error: friendly(error) };
  refresh();
  return { ok: true, message: loginChanged ? "Saved. They now sign in to the portal with the new email." : "Saved." };
}

export async function claimLead(applicantId: string): Promise<ActionResult> {
  const id = uuid.safeParse(applicantId);
  if (!id.success) return { ok: false, error: "Invalid request." };
  const { supabase } = await requireStaff();
  const { error } = await supabase.rpc("staff_claim_lead", { p_applicant: id.data });
  if (error) return { ok: false, error: friendly(error) };
  refresh();
  return { ok: true };
}

// No refresh() here: the pop-up or page showing the lead has to navigate away first. The client does both.
export async function deleteLeads(applicantIds: string[], reason: string): Promise<ActionResult> {
  const parsed = z.object({ ids: z.array(uuid).min(1).max(500), reason: z.string().trim().min(1).max(300) }).safeParse({ ids: applicantIds, reason });
  if (!parsed.success) return { ok: false, error: "Give a reason for deleting." };
  const { supabase } = await requireStaff();
  const { data, error } = await supabase.rpc("staff_delete_leads", { p_applicants: parsed.data.ids, p_reason: parsed.data.reason });
  if (error) return { ok: false, error: friendly(error) };
  return { ok: true, message: `${data} lead${data === 1 ? "" : "s"} moved to Deleted leads.` };
}

export async function restoreLead(applicantId: string): Promise<ActionResult> {
  const id = uuid.safeParse(applicantId);
  if (!id.success) return { ok: false, error: "Invalid request." };
  const { supabase } = await requireStaff();
  const { error } = await supabase.rpc("staff_restore_lead", { p_applicant: id.data });
  if (error) return { ok: false, error: friendly(error) };
  refresh();
  return { ok: true };
}

const EmailSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("reminder"), applicant_id: uuid }),
  z.object({
    kind: z.literal("personal"),
    applicant_id: uuid,
    subject: z.string().trim().min(1, "Add a subject.").max(150),
    body: z.string().trim().min(1, "Write a message.").max(3700),
    template: z.string().trim().max(80).optional(),
  }),
]);

type EmailTarget = { full_name: string; email: string; applicant_no: string; program: "DPT" | "BSN"; stage: Stage; assigned_officer_id?: string | null; applications: { percent_complete: number } | null };

export async function emailLead(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = EmailSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the email and try again." };
  const d = parsed.data;
  const { supabase } = await requireStaff();

  // Check access before anything is sent. The address always comes from the database, never from the form.
  const { data: allowed } = await supabase.rpc("staff_can_access", { p_applicant: d.applicant_id });
  if (!allowed) return { ok: false, error: "You don't have access to this lead." };
  const { data: lead } = await supabase
    .from("applicants")
    .select("full_name, email, applicant_no, program, stage, assigned_officer_id, applications(percent_complete)")
    .eq("id", d.applicant_id)
    .single<EmailTarget>();
  if (!lead) return { ok: false, error: "Lead not found." };

  const mail =
    d.kind === "reminder"
      ? reminderEmail({ ...lead, officer_name: await officerName(supabase, lead.assigned_officer_id) }, lead.applications?.percent_complete ?? 0, siteUrl(), await loadTemplates(supabase))
      : { subject: d.subject, body: d.body };
  const sent = await sendEmail({ to: lead.email, ...mail });
  if (!sent.ok) return sent;

  const { error } = await supabase.rpc("staff_log_email", {
    p_applicant: d.applicant_id,
    p_template: d.kind === "personal" && d.template ? `template: ${d.template}` : d.kind,
    p_subject: mail.subject,
    p_body: mail.body,
    p_provider_id: sent.id,
  });
  refresh();
  return { ok: true, message: error ? "Email sent, but it couldn't be added to the history." : `Email sent to ${lead.email}.` };
}

const textMap = z.record(z.string().max(60), z.string().max(500));
const num = (msg: string) => z.string().trim().refine((v) => v === "" || /^\d+(\.\d+)?$/.test(v), msg).transform((v) => (v === "" ? null : Number(v)));
const ApplicationSchema = z.object({
  id: uuid,
  program: z.enum(["DPT", "BSN"]),
  personal: textMap,
  contact: textMap,
  academics: z
    .array(
      z.object({
        level: z.enum(["matric", "inter", "diploma", "other"]),
        board: z.string().max(200),
        board_city: z.enum(["", "karachi", "interior_sindh", "other_pakistan", "overseas"]),
        year: num("Year must be a number."),
        roll_no: z.string().max(60),
        marks_obtained: num("Marks must be numbers."),
        total_marks: num("Marks must be numbers."),
        result_awaited: z.boolean(),
      }),
    )
    .max(4),
  employment: z.array(z.object({ organization: z.string().max(200), position: z.string().max(200), duration: z.string().max(100), responsibilities: z.string().max(1000) })).max(20),
});

/** Staff fill in or correct the admission form on the applicant's behalf. */
export async function saveApplication(form: z.input<typeof ApplicationSchema>): Promise<ActionResult> {
  const parsed = ApplicationSchema.safeParse(form);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the form and try again." };
  const d = parsed.data;
  if (d.personal.father_cnic && !/^\d{13}$/.test(d.personal.father_cnic)) return { ok: false, error: "Father's CNIC must be 13 digits." };
  if (d.personal.dob && !/^\d{4}-\d{2}-\d{2}$/.test(d.personal.dob)) return { ok: false, error: "Check the date of birth." };
  const { supabase } = await requireStaff();
  const { error } = await supabase.rpc("staff_save_application", {
    p_applicant: d.id,
    p_program: d.program,
    p_personal: d.personal,
    p_contact: d.contact,
    p_academics: d.academics,
    p_employment: d.employment.filter((j) => j.organization.trim() || j.position.trim() || j.duration.trim()),
  });
  if (error) return { ok: false, error: friendly(error) };
  refresh();
  return { ok: true, message: "Form saved." };
}

export async function moveToNextStage(applicantId: string): Promise<ActionResult> {
  const id = uuid.safeParse(applicantId);
  if (!id.success) return { ok: false, error: "Invalid request." };
  const { supabase } = await requireStaff();
  const { error } = await supabase.rpc("staff_next_stage", { p_applicant: id.data });
  if (error) return { ok: false, error: friendly(error) };
  refresh();
  return { ok: true };
}

const PasswordSchema = z.object({ id: uuid, password: z.string().min(8, "Use at least 8 characters.").max(72), email: z.boolean() });

/** Sets a temporary portal password. The email never contains the password; staff pass it on themselves. */
export async function setPortalPassword(input: z.input<typeof PasswordSchema>): Promise<ActionResult> {
  const parsed = PasswordSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the password." };
  const d = parsed.data;
  const { supabase } = await requireStaff();
  const { data: loginEmail, error } = await supabase.rpc("staff_set_applicant_password", { p_applicant: d.id, p_password: d.password });
  if (error) return { ok: false, error: friendly(error) };

  let message = "Password saved.";
  if (d.email) {
    const { data: lead } = await supabase.from("applicants").select("full_name, applicant_no, program, stage, assigned_officer_id").eq("id", d.id).single<Omit<EmailTarget, "email" | "applications">>();
    const mail = portalReadyEmail(
      { ...(lead ?? { full_name: "Applicant", applicant_no: "", program: "DPT" as const, stage: "signed_up" as const }), email: loginEmail as string, officer_name: await officerName(supabase, lead?.assigned_officer_id) },
      siteUrl(),
      await loadTemplates(supabase),
    );
    const sent = await sendEmail({ to: loginEmail as string, ...mail });
    if (sent.ok) {
      await supabase.rpc("staff_log_email", { p_applicant: d.id, p_template: "portal_ready", p_subject: mail.subject, p_body: mail.body, p_provider_id: sent.id });
      message = `Password saved and email sent to ${loginEmail}.`;
    } else message = `Password saved, but the email didn't go out: ${sent.error}`;
  }
  refresh();
  return { ok: true, message };
}

const DocumentSchema = z.object({ id: uuid, type: z.string().refine((t) => t in DOC_TYPES), path: z.string().max(200) });

/** Records a file staff just uploaded to storage as the applicant's document. The database checks access and the path. */
export async function saveDocument(input: z.input<typeof DocumentSchema>): Promise<ActionResult> {
  const parsed = DocumentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid request." };
  const { supabase } = await requireStaff();
  const { error } = await supabase.rpc("staff_save_document", { p_applicant: parsed.data.id, p_doc_type: parsed.data.type, p_file_path: parsed.data.path });
  if (error) return { ok: false, error: friendly(error) };
  refresh();
  return { ok: true };
}

const ReceiptSchema = z.object({
  id: uuid,
  path: z.string().max(200),
  transaction_id: z.string().trim().min(1, "Enter the transaction ID.").max(80),
  amount: z.number().positive("Enter the amount paid.").max(10_000_000, "Check the amount paid."),
  paid_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter the payment date."),
  bank: z.string().trim().max(80),
});

/** Records a fee receipt staff just uploaded to storage. It still has to be verified by accounts or a manager. */
export async function saveReceipt(input: z.input<typeof ReceiptSchema>): Promise<ActionResult> {
  const parsed = ReceiptSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the receipt details." };
  const d = parsed.data;
  const { supabase } = await requireStaff();
  const { error } = await supabase.rpc("staff_save_receipt", {
    p_applicant: d.id,
    p_file_path: d.path,
    p_transaction_id: d.transaction_id,
    p_amount: d.amount,
    p_paid_on: d.paid_on,
    p_bank: d.bank || null,
  });
  if (error) return { ok: false, error: friendly(error) };
  refresh();
  return { ok: true };
}
