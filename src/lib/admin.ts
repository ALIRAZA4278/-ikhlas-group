import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { StaffRole } from "@/lib/admin-labels";

export type Staff = {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  programs: string[];
};

const STAFF_COLS = "id, name, email, role, programs";

/**
 * Loads the signed-in staff member. Links the auth account to a staff_users row by email on
 * first login. Redirects to the staff login if signed out or not staff.
 */
export const requireStaff = cache(async (allowed?: StaffRole[]) => {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) redirect("/admin/login");

  const find = () => supabase.from("staff_users").select(STAFF_COLS).eq("auth_user_id", claims.claims.sub).eq("is_active", true).maybeSingle<Staff>();

  let { data: staff } = await find();
  if (!staff) {
    const { data: role } = await supabase.rpc("link_staff_account");
    if (role) ({ data: staff } = await find());
  }
  if (!staff) redirect("/admin/login?error=not_staff");
  if (allowed && !allowed.includes(staff.role)) redirect("/admin?denied=1");

  return { supabase, staff };
});

export const can = {
  assign: (r: StaffRole) => r === "super_admin" || r === "manager",
  verifyPayments: (r: StaffRole) => r === "super_admin" || r === "manager" || r === "accounts",
  workLeads: (r: StaffRole) => r === "super_admin" || r === "manager" || r === "officer",
  claim: (r: StaffRole) => r === "officer" || r === "manager",
  deleteLeads: (r: StaffRole) => r === "super_admin" || r === "manager",
  confirmAdmission: (r: StaffRole) => r === "super_admin" || r === "manager",
  manageStaff: (r: StaffRole) => r === "super_admin",
  seeLeads: (r: StaffRole) => r !== "accounts",
};

/**
 * Programs (DPT / BS Nursing) with no active officer in round-robin, when auto-assign is on.
 * New sign-ups for these programs would be left unassigned, so the dashboard warns about it.
 */
export async function programsWithoutOfficer(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string[]> {
  const [{ data: settings }, { data: officers }] = await Promise.all([
    supabase.from("settings").select("auto_assign").maybeSingle(),
    supabase.from("staff_users").select("programs").eq("role", "officer").eq("is_active", true).eq("in_round_robin", true),
  ]);
  if (settings?.auto_assign === false) return [];
  const covered = new Set((officers ?? []).flatMap((o) => o.programs as string[]));
  return (["DPT", "BSN"] as const).filter((p) => !covered.has(p)).map((p) => (p === "DPT" ? "DPT" : "BS Nursing"));
}

/** Signed URL (10 min) for a stored file path like "documents/<applicant>/<file>". */
export async function signedUrl(supabase: Awaited<ReturnType<typeof createClient>>, filePath: string | null) {
  if (!filePath) return null;
  const [bucket, ...rest] = filePath.split("/");
  const { data } = await supabase.storage.from(bucket).createSignedUrl(rest.join("/"), 600);
  return data?.signedUrl ?? null;
}

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

/** Turns a Postgres/Supabase error into a message staff can act on. */
export function friendly(err: { message: string; code?: string } | null): string {
  if (!err) return "Something went wrong.";
  if (err.code === "42501") return err.message.includes("permission denied") ? "You don't have permission to do that." : err.message;
  if (err.code === "23505") return "That already exists.";
  if (err.code === "P0001") return err.message;
  return "Couldn't save. Please try again.";
}
