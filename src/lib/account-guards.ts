import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

/*
 * One email = one sign-in account. A person cannot be both a student and staff with the same
 * email: a student account is never allowed into /admin. These guards stop the two from mixing
 * (this happened in Dec 2026 and locked staff out).
 */

const norm = (email: string) => email.trim().toLowerCase();

/** True if the email belongs to a staff member (active or not). */
export async function isStaffEmail(email: string): Promise<boolean> {
  const { data } = await createAdminClient().from("staff_users").select("id").eq("email", norm(email)).limit(1);
  return !!data?.length;
}

/** The applicant number if the email belongs to a student account, else null. */
export async function studentNumberForEmail(email: string): Promise<string | null> {
  const { data } = await createAdminClient().from("applicants").select("applicant_no").eq("email", norm(email)).limit(1);
  return data?.[0]?.applicant_no ?? null;
}
