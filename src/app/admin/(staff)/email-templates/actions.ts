"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { friendly, requireStaff, type ActionResult } from "@/lib/admin";

const Template = z.object({
  id: z.union([z.string().uuid(), z.literal("")]),
  name: z.string().trim().min(1, "Give the template a name.").max(80, "Name is too long (80 characters max)."),
  subject: z.string().trim().min(1, "Add a subject.").max(150, "Subject is too long (150 characters max)."),
  body: z.string().trim().min(1, "Write the email.").max(5000, "Email is too long (5,000 characters max)."),
  is_active: z.literal("on").optional(),
});

/** Creates a new template, or saves changes to an existing one (built-in templates keep their key). */
export async function saveTemplate(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = Template.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the template and try again." };
  const d = parsed.data;
  const { supabase } = await requireStaff(["super_admin"]);
  const row = { name: d.name, subject: d.subject, body: d.body.replace(/\r\n/g, "\n"), is_active: d.is_active === "on" };
  const { error } = d.id ? await supabase.from("email_templates").update(row).eq("id", d.id) : await supabase.from("email_templates").insert(row);
  if (error) return { ok: false, error: friendly(error) };
  refresh();
  return { ok: true, message: d.id ? "Template saved." : "Template created." };
}

/** Deletes a custom template. Built-in templates can't be deleted (switch them off instead). */
export async function deleteTemplate(id: string): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(id).success) return { ok: false, error: "Template not found." };
  const { supabase } = await requireStaff(["super_admin"]);
  const { data, error } = await supabase.from("email_templates").delete().eq("id", id).is("key", null).select("id");
  if (error) return { ok: false, error: friendly(error) };
  if (!data?.length) return { ok: false, error: "Built-in templates can't be deleted. Switch them off instead." };
  refresh();
  return { ok: true, message: "Template deleted." };
}
