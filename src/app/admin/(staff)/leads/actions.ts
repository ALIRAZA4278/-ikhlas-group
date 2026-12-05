"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { friendly, requireStaff, type ActionResult } from "@/lib/admin";
import { LEAD_STATUS_ORDER, type LeadStatus } from "@/lib/admin-labels";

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
  const { error } = await supabase.rpc("staff_log_activity", {
    p_applicant: d.applicant_id,
    p_type: d.type,
    p_outcome: d.outcome || null,
    p_note: d.note || null,
    p_follow_up: followUp?.toISOString() ?? null,
    p_lead_status: d.lead_status || null,
  });
  if (error) return { ok: false, error: friendly(error) };
  refresh();
  return { ok: true, message: "Saved to the lead's history." };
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
