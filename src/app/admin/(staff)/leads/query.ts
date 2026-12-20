import "server-only";
import type { createClient } from "@/lib/supabase/server";
import type { Staff } from "@/lib/admin";
import { LEAD_STATUS_ORDER, STAGE_ORDER } from "@/lib/admin-labels";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type Params = Record<string, string | string[] | undefined>;

export type LeadFilters = {
  q: string;
  program: string;
  stage: string;
  status: string;
  officer: string;
  due: string;
  docs: string;
  sort: string;
};

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

/** Reads and validates the lead-list filters from search params. */
export function parseLeadFilters(sp: Params | URLSearchParams): LeadFilters {
  const get = (k: string) => (sp instanceof URLSearchParams ? (sp.get(k) ?? undefined) : one(sp[k]));
  const program = get("program");
  const due = get("due");
  const sort = get("sort") ?? "";
  return {
    q: get("q")?.trim().slice(0, 80) ?? "",
    program: program === "DPT" || program === "BSN" ? program : "",
    stage: STAGE_ORDER.includes(get("stage") as never) ? get("stage")! : "",
    status: LEAD_STATUS_ORDER.includes(get("status") as never) ? get("status")! : "",
    officer: get("officer") ?? "",
    due: due === "today" || due === "overdue" ? due : "",
    docs: get("docs") === "pending" ? "pending" : "",
    sort: ["newest", "oldest", "follow_up", "contacted"].includes(sort) ? sort : "newest",
  };
}

/**
 * Builds the filtered, sorted applicants query. RLS limits officers to their own leads plus
 * unassigned ones; the list shows their own unless they open "Available to pick up" (officer=none). Returned inside an object: the builder is thenable, so returning
 * it bare from an async function would run it before the caller adds paging or limits.
 */
export async function leadsQuery(supabase: Supabase, staff: Staff, f: LeadFilters, columns: string, count = false) {
  let q = supabase.from("applicants").select(columns, count ? { count: "exact" } : undefined);

  if (f.q) {
    const safe = f.q.replace(/[,()*%\\:]/g, " ").trim();
    const digits = safe.replace(/\D/g, "");
    const terms = [`full_name.ilike.%${safe}%`, `email.ilike.%${safe}%`, `applicant_no.ilike.%${safe}%`];
    if (digits.length >= 4) terms.push(`mobile.ilike.%${digits}%`, `cnic.ilike.%${digits}%`);
    q = q.or(terms.join(","));
  }
  if (f.program) q = q.eq("program", f.program);
  if (f.stage) q = q.eq("stage", f.stage);
  if (f.status) q = q.eq("lead_status", f.status);
  if (staff.role === "officer" && f.officer !== "none") q = q.eq("assigned_officer_id", staff.id);
  else if (f.officer === "none") q = q.is("assigned_officer_id", null);
  else if (f.officer === "me") q = q.eq("assigned_officer_id", staff.id);
  else if (/^[0-9a-f-]{36}$/.test(f.officer)) q = q.eq("assigned_officer_id", f.officer);
  if (f.due) {
    const todayPk = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" });
    const cutoff = f.due === "today" ? new Date(`${todayPk}T23:59:59+05:00`) : new Date();
    q = q.lte("next_follow_up_at", cutoff.toISOString());
  }
  if (f.docs === "pending") {
    // Submitted (locked) applications that still have documents waiting for review.
    const { data: lockedApps } = await supabase.from("applications").select("applicant_id").eq("locked", true);
    const lockedIds = (lockedApps ?? []).map((r) => r.applicant_id as string);
    const { data: pending } = lockedIds.length
      ? await supabase.from("documents").select("applicant_id").eq("status", "uploaded").in("applicant_id", lockedIds)
      : { data: [] as { applicant_id: string }[] };
    const ids = [...new Set((pending ?? []).map((r) => r.applicant_id))];
    q = q.in("id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
  }

  const query = f.sort === "oldest"
    ? q.order("created_at", { ascending: true })
    : f.sort === "follow_up"
      ? q.order("next_follow_up_at", { ascending: true, nullsFirst: false })
      : f.sort === "contacted"
        ? q.order("last_contacted_at", { ascending: true, nullsFirst: true })
        : q.order("created_at", { ascending: false });
  return { query };
}
