import { requireStaff } from "@/lib/admin";
import { loadTemplates } from "@/lib/email-templates";
import { PLACEHOLDERS } from "@/lib/lead-emails";
import { siteUrl } from "@/lib/supabase/server";
import { PageHeader } from "../ui";
import { TemplateEditor } from "./TemplateEditor";

export const metadata = { title: "Email templates" };

/** What each built-in template is for (also sets their order on the page). */
const SYSTEM_HELP: Record<string, string> = {
  attempted_contact: "Sent automatically when a lead becomes “Attempted contact” (for example, a call that wasn't answered). Switch it off to stop the automatic email.",
  reminder_signed_up: "The “Reminder” in a lead's Email tab when the student hasn't opened the portal yet.",
  reminder_form_not_started: "The “Reminder” when the portal is open but the form hasn't been started.",
  reminder_form_in_progress: "The “Reminder” when the form is partly filled.",
  reminder_form_submitted: "The “Reminder” after the form is submitted, while the fee receipt is pending.",
  reminder_general: "The “Reminder” for every later stage.",
  portal_ready: "Sent when staff set a portal password and choose to email the student. Never put a password in it.",
};
const order = Object.keys(SYSTEM_HELP);

export default async function EmailTemplatesPage() {
  const { supabase } = await requireStaff(["super_admin"]);
  const templates = await loadTemplates(supabase);
  if (!templates)
    return (
      <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
        The email templates table isn&apos;t in the database yet. Run the migration <code>20261223000020_email_templates.sql</code> in the Supabase SQL Editor, then refresh this page.
      </p>
    );

  const system = templates.filter((t) => t.key).sort((a, b) => order.indexOf(a.key ?? "") - order.indexOf(b.key ?? ""));
  const custom = templates.filter((t) => !t.key);
  const site = siteUrl();

  return (
    <div className="max-w-4xl">
      <PageHeader title="Email templates" subtitle="Edit the emails the CRM sends, and add ready-made emails staff can pick in a lead's Email tab." />

      <details className="mb-6 rounded-xl border border-line bg-white p-4 text-sm">
        <summary className="cursor-pointer font-semibold text-navy-900">Placeholders you can use</summary>
        <p className="mt-2 text-muted">Type these anywhere in the subject or email. Each one is replaced with the student&apos;s details when the email is sent.</p>
        <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
          {PLACEHOLDERS.map((p) => (
            <li key={p.tag}>
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-navy-900">{p.tag}</code> <span className="text-muted">{p.help}</span>
            </li>
          ))}
        </ul>
      </details>

      <section className="mb-8">
        <h2 className="mb-3 text-base font-bold text-navy-900">Your templates ({custom.length})</h2>
        <div className="space-y-3">
          <TemplateEditor template={null} site={site} />
          {custom.map((t) => (
            <TemplateEditor key={t.id} template={t} site={site} />
          ))}
          {!custom.length && <p className="text-sm text-muted">No templates of your own yet. Staff will find them under “Template / personal” in a lead&apos;s Email tab.</p>}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-base font-bold text-navy-900">Built-in emails</h2>
        <div className="space-y-3">
          {system.map((t) => (
            <TemplateEditor key={t.id} template={t} help={SYSTEM_HELP[t.key ?? ""]} site={site} />
          ))}
        </div>
      </section>
    </div>
  );
}
