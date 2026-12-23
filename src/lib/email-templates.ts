import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fillTemplate, pickableTemplates, reminderEmail, type EmailTemplate, type Mail, type MailLead } from "@/lib/lead-emails";

/** All email templates (staff can read them). Null if the table isn't there yet, so callers fall back to the built-in wording. */
export async function loadTemplates(supabase: SupabaseClient): Promise<EmailTemplate[] | null> {
  const { data, error } = await supabase.from("email_templates").select("id, key, name, subject, body, is_active").order("name");
  if (error) return null;
  return data as EmailTemplate[];
}

/** Name of the lead's assigned officer, for the {officer_name} placeholder. */
export async function officerName(supabase: SupabaseClient, officerId: string | null | undefined): Promise<string | null> {
  if (!officerId) return null;
  const { data } = await supabase.from("staff_users").select("name").eq("id", officerId).maybeSingle<{ name: string }>();
  return data?.name ?? null;
}

/** What a lead's Email tab needs: the stage reminder and the pickable templates, already filled in for this student. */
export async function emailOptionsFor(
  supabase: SupabaseClient,
  lead: MailLead & { assigned_officer_id?: string | null },
  percent: number,
  site: string,
): Promise<{ reminder: Mail; templates: { id: string; name: string; subject: string; body: string }[] }> {
  const [templates, officer] = await Promise.all([loadTemplates(supabase), officerName(supabase, lead.assigned_officer_id)]);
  const full = { ...lead, officer_name: officer };
  return {
    reminder: reminderEmail(full, percent, site, templates),
    templates: pickableTemplates(templates).map((t) => ({ id: t.id, name: t.name, ...fillTemplate(t, full, { percent, site }) })),
  };
}
