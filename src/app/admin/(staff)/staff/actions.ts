"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { friendly, requireStaff, type ActionResult } from "@/lib/admin";
import { studentNumberForEmail } from "@/lib/account-guards";
import { checkPassword } from "@/lib/password";
import { createAdminClient } from "@/lib/supabase/admin";

const roles = z.enum(["super_admin", "manager", "officer", "accounts", "viewer"]);
const programs = z.array(z.enum(["DPT", "BSN"])).min(1, "Pick at least one program.");

const NewStaff = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email().max(200),
  phone: z.string().trim().max(20).optional(),
  role: roles,
  programs,
});

const STAFF_MIN_PASSWORD = 10;

/**
 * Creates (or resets) the sign-in account for a staff email with the given password, so staff can
 * log in without an email link. Refuses emails that belong to an applicant account.
 */
async function setLoginPassword(email: string, password: string, authUserId: string | null): Promise<ActionResult> {
  const admin = createAdminClient();
  let userId = authUserId;

  if (!userId) {
    for (let page = 1; page <= 20 && !userId; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
      if (error) return { ok: false, error: "Couldn't reach the sign-in service. Try again." };
      userId = data.users.find((u) => u.email?.toLowerCase() === email)?.id ?? null;
      if (data.users.length < 200) break;
    }
  }

  if (userId) {
    const { data: applicant } = await admin.from("applicants").select("applicant_no").eq("auth_user_id", userId).maybeSingle();
    if (applicant) return { ok: false, error: `This email is registered as a student (${applicant.applicant_no}). Use a different email for staff.` };
    const { error } = await admin.auth.admin.updateUserById(userId, { password, email_confirm: true });
    if (error) return { ok: false, error: "Couldn't set the password. Try again." };
  } else {
    const { error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) return { ok: false, error: "Couldn't create the sign-in account. Try again." };
  }
  return { ok: true };
}

export async function addStaff(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = NewStaff.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    phone: formData.get("phone") || undefined,
    role: formData.get("role"),
    programs: formData.getAll("programs"),
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message.startsWith("Pick") ? parsed.error.issues[0].message : "Check the name, email and role." };
  const password = String(formData.get("password") ?? "");
  if (password) {
    const weak = checkPassword(password, STAFF_MIN_PASSWORD);
    if (weak) return { ok: false, error: weak };
  }

  const { supabase } = await requireStaff(["super_admin"]);
  const d = parsed.data;
  // Guard: a student email can't be staff (that person could never get into the admin panel).
  const studentNo = await studentNumberForEmail(d.email);
  if (studentNo) return { ok: false, error: `${d.email} is already registered as a student (${studentNo}). Use a different email for staff.` };
  const { error } = await supabase.from("staff_users").insert({
    name: d.name,
    email: d.email,
    phone: d.phone ?? null,
    role: d.role,
    programs: d.programs,
    in_round_robin: d.role === "officer",
  });
  if (error) return { ok: false, error: error.code === "23505" ? "A staff member with this email already exists." : friendly(error) };

  if (password) {
    const res = await setLoginPassword(d.email, password, null);
    refresh();
    if (!res.ok) return { ok: false, error: `${d.name} was added, but the password wasn't set: ${res.error}` };
    return { ok: true, message: `${d.name} added. They can sign in now at /admin/login with ${d.email} and the temporary password, then change it under My account.` };
  }
  refresh();
  return { ok: true, message: `${d.name} added. Use “Set password” in the list below to give them a temporary password (sign-in emails need SMTP).` };
}

const SetPassword = z.object({ id: z.string().uuid(), password: z.string().min(1).max(200) });

/** Super admin sets a temporary password for another staff member (works without email). */
export async function setStaffPassword(input: z.input<typeof SetPassword>): Promise<ActionResult> {
  const parsed = SetPassword.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Enter a password." };
  const weak = checkPassword(parsed.data.password, STAFF_MIN_PASSWORD);
  if (weak) return { ok: false, error: weak };

  const { supabase, staff } = await requireStaff(["super_admin"]);
  if (parsed.data.id === staff.id) return { ok: false, error: "Change your own password under My account." };
  const { data: row } = await supabase.from("staff_users").select("email, auth_user_id, is_active").eq("id", parsed.data.id).maybeSingle();
  if (!row) return { ok: false, error: "Staff member not found." };
  if (!row.is_active) return { ok: false, error: "Reactivate this staff member first." };

  const res = await setLoginPassword(row.email.toLowerCase(), parsed.data.password, row.auth_user_id);
  if (!res.ok) return res;
  return { ok: true, message: "Password set. They can sign in now with their email and this password." };
}

const Update = z.object({
  id: z.string().uuid(),
  role: roles.optional(),
  is_active: z.boolean().optional(),
  in_round_robin: z.boolean().optional(),
  programs: programs.optional(),
});

export async function updateStaff(input: z.input<typeof Update>): Promise<ActionResult> {
  const parsed = Update.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid change." };
  const { supabase, staff } = await requireStaff(["super_admin"]);
  const { id, ...changes } = parsed.data;

  if (id === staff.id && (changes.role !== undefined || changes.is_active === false)) {
    return { ok: false, error: "You can't change your own role or deactivate yourself. Ask another super admin." };
  }
  const { error } = await supabase.from("staff_users").update(changes).eq("id", id);
  if (error) return { ok: false, error: friendly(error) };
  refresh();
  return { ok: true };
}
