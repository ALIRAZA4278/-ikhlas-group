import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { AcademicRow, DocumentRow, EmploymentRow, Progress } from "@/lib/form-config";

export const STAGES = [
  { key: "signed_up", label: "Signed up" },
  { key: "portal_activated", label: "Portal activated" },
  { key: "form_in_progress", label: "Form in progress" },
  { key: "form_submitted", label: "Form submitted" },
  { key: "fee_submitted", label: "Fee receipt sent" },
  { key: "fee_verified", label: "Fee verified" },
  { key: "test_interview", label: "Test / interview" },
  { key: "admission_confirmed", label: "Confirmed" },
] as const;

export type Applicant = {
  id: string;
  applicant_no: string;
  full_name: string;
  email: string;
  mobile: string;
  cnic: string | null;
  city: string | null;
  program: "DPT" | "BSN";
  stage: (typeof STAGES)[number]["key"];
  created_at: string;
};

export type Application = {
  personal: Record<string, string>;
  contact: Record<string, string>;
  steps_completed: number[];
  percent_complete: number;
  declaration_accepted: boolean;
  submitted_at: string | null;
  locked: boolean;
};

/**
 * Loads the signed-in applicant (RLS limits the row to their own). Redirects if not signed in, and sends
 * anyone using a temporary password from staff to choose their own first.
 */
export async function requireApplicant({ allowTemporaryPassword = false } = {}) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) redirect("/login");

  const { data } = await supabase
    .from("applicants")
    .select("id, applicant_no, full_name, email, mobile, cnic, city, program, stage, created_at")
    .eq("auth_user_id", claims.claims.sub)
    .maybeSingle<Applicant>();

  // Staff who land here from an email link (e.g. their first sign-in) belong in the admin area.
  if (!data) {
    const { data: role } = await supabase.rpc("link_staff_account");
    if (role) redirect("/admin/account?welcome=1");
  }
  if (data && !allowTemporaryPassword) {
    const { data: temporary } = await supabase.rpc("my_password_is_temporary");
    if (temporary) redirect("/portal/welcome");
  }

  return { supabase, applicant: data, userId: claims.claims.sub };
}

/** Everything the admission form needs, in one round of parallel queries. */
export const loadApplication = cache(async () => {
  const { supabase, applicant } = await requireApplicant();
  if (!applicant) redirect("/portal");

  const [app, academics, employment, documents, progress] = await Promise.all([
    supabase.from("applications").select("personal, contact, steps_completed, percent_complete, declaration_accepted, submitted_at, locked").eq("applicant_id", applicant.id).single<Application>(),
    supabase.from("academic_records").select("level, board, board_city, year, roll_no, marks_obtained, total_marks, percentage, result_awaited").eq("applicant_id", applicant.id),
    supabase.from("employment_records").select("id, organization, position, duration, responsibilities").eq("applicant_id", applicant.id).order("created_at"),
    supabase.from("documents").select("doc_type, file_path, status, review_note, created_at").eq("applicant_id", applicant.id),
    supabase.rpc("my_progress"),
  ]);

  return {
    supabase,
    applicant,
    application: app.data ?? {
      personal: {},
      contact: {},
      steps_completed: [],
      percent_complete: 0,
      declaration_accepted: false,
      submitted_at: null,
      locked: false,
    },
    academics: (academics.data ?? []) as AcademicRow[],
    employment: (employment.data ?? []) as EmploymentRow[],
    documents: (documents.data ?? []) as DocumentRow[],
    progress: progress.data as Progress,
  };
});

export async function loadSettings() {
  const supabase = await createClient();
  const { data } = await supabase.from("settings").select("session_name, fees, bank, deadlines, test_dates").single();
  return data as {
    session_name: string;
    fees: Record<string, number | null>;
    bank: { title: string | null; bank: string | null; account: string | null; iban: string | null };
    deadlines: Record<string, string>;
    test_dates: Record<string, string>;
  } | null;
}
