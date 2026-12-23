import type { Stage } from "@/lib/admin-labels";

/*
 * Email wording for applicants. The text lives in the `email_templates` table so admins can edit it
 * (Admin → Email templates). The built-in wording below is only a fallback for when a template is
 * missing or switched off.
 */

export type EmailTemplate = { id: string; key: string | null; name: string; subject: string; body: string; is_active: boolean };
export type MailLead = { full_name: string; applicant_no: string; program: "DPT" | "BSN"; stage: Stage; email?: string; officer_name?: string | null };
export type Mail = { subject: string; body: string };

export const WHATSAPP = "0345 9599914";

/** The placeholders admins can use, with a short explanation for the editor. */
export const PLACEHOLDERS: { tag: string; help: string }[] = [
  { tag: "{first_name}", help: "Student's first name" },
  { tag: "{full_name}", help: "Student's full name" },
  { tag: "{applicant_no}", help: "e.g. IGC-26-0038" },
  { tag: "{program}", help: "Doctor of Physical Therapy (DPT) or BS Nursing" },
  { tag: "{email}", help: "Student's email / portal login" },
  { tag: "{portal_link}", help: "Portal sign-in link" },
  { tag: "{percent}", help: "How much of the admission form is filled" },
  { tag: "{officer_name}", help: "Assigned admission officer" },
  { tag: "{whatsapp}", help: `IKHLAS WhatsApp (${WHATSAPP})` },
];

const programName = (p: "DPT" | "BSN") => (p === "DPT" ? "Doctor of Physical Therapy (DPT)" : "BS Nursing");

/** Fills the placeholders in a template for one student. Unknown placeholders are left as typed. */
export function fillTemplate(t: { subject: string; body: string }, lead: MailLead, ctx: { percent?: number; site: string }): Mail {
  const values: Record<string, string> = {
    first_name: lead.full_name.trim().split(/\s+/)[0] ?? "",
    full_name: lead.full_name.trim(),
    applicant_no: lead.applicant_no,
    program: programName(lead.program),
    email: lead.email ?? "",
    portal_link: `${ctx.site}/login`,
    percent: String(ctx.percent ?? 0),
    officer_name: lead.officer_name || "IKHLAS Admissions",
    whatsapp: WHATSAPP,
  };
  const fill = (s: string) => s.replace(/\{([a-z_]+)\}/g, (m, k: string) => (k in values ? values[k] : m));
  return { subject: fill(t.subject).replace(/[\r\n]+/g, " ").trim(), body: fill(t.body) };
}

const byKey = (templates: EmailTemplate[] | null | undefined, key: string) => templates?.find((t) => t.key === key && t.is_active);

/** Which reminder fits the applicant's stage. */
export function reminderKey(stage: Stage, percent: number) {
  switch (stage) {
    case "signed_up":
      return "reminder_signed_up";
    case "portal_activated":
    case "form_in_progress":
      return percent > 0 ? "reminder_form_in_progress" : "reminder_form_not_started";
    case "form_submitted":
      return "reminder_form_submitted";
    default:
      return "reminder_general";
  }
}

const sign = (body: string) => `${body}\n\nYour applicant number is {applicant_no}. If you need help, reply to this email or WhatsApp us on {whatsapp}.\n\nIKHLAS Admissions`;
const FALLBACK: Record<string, Mail> = {
  reminder_signed_up: { subject: "Finish setting up your IKHLAS admission portal", body: sign("Assalam-o-Alaikum {first_name},\n\nYou signed up for {program} but haven't opened your admission portal yet. Enter this email address here and we'll send you a login link:\n{portal_link}?mode=link") },
  reminder_form_not_started: { subject: "Your IKHLAS admission form isn't finished yet", body: sign("Assalam-o-Alaikum {first_name},\n\nYou haven't started your admission form for {program} yet. You can fill it in here, and your answers save as you go:\n{portal_link}") },
  reminder_form_in_progress: { subject: "Your IKHLAS admission form isn't finished yet", body: sign("Assalam-o-Alaikum {first_name},\n\nYour admission form for {program} is {percent}% complete. Your answers are saved, so you can carry on where you stopped:\n{portal_link}") },
  reminder_form_submitted: { subject: "Your IKHLAS application is waiting for the fee receipt", body: sign("Assalam-o-Alaikum {first_name},\n\nWe've received your admission form for {program}. The next step is to pay the fee and upload your receipt. The amount and bank details are in your portal:\n{portal_link}") },
  reminder_general: { subject: "Your IKHLAS application", body: sign("Assalam-o-Alaikum {first_name},\n\nThis is a reminder about your application for {program}. You can see its current status and any next steps in your portal:\n{portal_link}") },
  portal_ready: {
    subject: "Your IKHLAS admission portal is ready",
    body: sign("Assalam-o-Alaikum {first_name},\n\nYour admission portal is ready. Sign in here:\n{portal_link}\n\nYour login email: {email}\nYour password: use the temporary password our admission team gave you. You'll choose your own when you sign in.\n\nDon't have the password? Set a new one here:\n{portal_link}?mode=reset"),
  },
};

/** The ready-made reminder. Its wording follows how far the applicant has got. */
export function reminderEmail(lead: MailLead, percent: number, site: string, templates?: EmailTemplate[] | null): Mail {
  const key = reminderKey(lead.stage, percent);
  return fillTemplate(byKey(templates, key) ?? FALLBACK[key], lead, { percent, site });
}

/** Sent when staff set up a portal login. Deliberately leaves the password out of the email. */
export function portalReadyEmail(lead: MailLead, site: string, templates?: EmailTemplate[] | null): Mail {
  return fillTemplate(byKey(templates, "portal_ready") ?? FALLBACK.portal_ready, lead, { site });
}

/** The automatic "we tried to reach you" email. Null when that template is switched off or missing. */
export function attemptedContactEmail(lead: MailLead, percent: number, site: string, templates?: EmailTemplate[] | null): Mail | null {
  const t = byKey(templates, "attempted_contact");
  return t ? fillTemplate(t, lead, { percent, site }) : null;
}

/** Templates staff can pick in the Email tab: the custom ones plus the automatic contact email. */
export function pickableTemplates(templates: EmailTemplate[] | null | undefined) {
  return (templates ?? []).filter((t) => t.is_active && (t.key === null || t.key === "attempted_contact"));
}
