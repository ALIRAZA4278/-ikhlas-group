"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { friendly, requireStaff, type ActionResult } from "@/lib/admin";

const roles = z.enum(["super_admin", "manager", "officer", "accounts", "viewer"]);
const programs = z.array(z.enum(["DPT", "BSN"])).min(1, "Pick at least one program.");

const NewStaff = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email().max(200),
  phone: z.string().trim().max(20).optional(),
  role: roles,
  programs,
});

export async function addStaff(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = NewStaff.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    phone: formData.get("phone") || undefined,
    role: formData.get("role"),
    programs: formData.getAll("programs"),
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message.startsWith("Pick") ? parsed.error.issues[0].message : "Check the name, email and role." };

  const { supabase } = await requireStaff(["super_admin"]);
  const d = parsed.data;
  const { error } = await supabase.from("staff_users").insert({
    name: d.name,
    email: d.email,
    phone: d.phone ?? null,
    role: d.role,
    programs: d.programs,
    in_round_robin: d.role === "officer",
  });
  if (error) return { ok: false, error: error.code === "23505" ? "A staff member with this email already exists." : friendly(error) };
  refresh();
  return { ok: true, message: `${d.name} added. They sign in at /admin/login with “Get a sign-in link”, using ${d.email}.` };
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
