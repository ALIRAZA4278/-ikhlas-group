import type { NextRequest } from "next/server";
import { requireStaff } from "@/lib/admin";
import { LEAD_STATUS_LABEL, STAGE_LABEL, pkt, type LeadStatus, type Stage } from "@/lib/admin-labels";
import { leadsQuery, parseLeadFilters } from "../query";

type Row = {
  applicant_no: string;
  full_name: string;
  program: string;
  stage: Stage;
  lead_status: LeadStatus;
  mobile: string;
  email: string;
  city: string | null;
  cnic: string | null;
  how_heard: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  assigned_officer_id: string | null;
  last_contacted_at: string | null;
  next_follow_up_at: string | null;
  created_at: string;
  applications: { percent_complete: number } | null;
};

// Prefix values a spreadsheet would treat as a formula, then quote.
const cell = (v: unknown) => {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

export async function GET(request: NextRequest) {
  const { supabase, staff } = await requireStaff(["super_admin", "manager", "officer", "viewer"]);
  const f = parseLeadFilters(request.nextUrl.searchParams);

  const [{ data: officers }, { query }] = await Promise.all([
    supabase.from("staff_users").select("id, name"),
    leadsQuery(
      supabase,
      staff,
      f,
      "applicant_no, full_name, program, stage, lead_status, mobile, email, city, cnic, how_heard, utm_source, utm_medium, utm_campaign, assigned_officer_id, last_contacted_at, next_follow_up_at, created_at, applications(percent_complete)",
    ),
  ]);
  const { data, error } = await query.limit(5000);
  if (error) return new Response("Couldn't export leads.", { status: 500 });

  const officerName = Object.fromEntries((officers ?? []).map((o) => [o.id, o.name]));
  const header = ["Applicant no", "Name", "Program", "Stage", "Lead status", "Form %", "Mobile", "Email", "City", "CNIC", "Officer", "How heard", "UTM source", "UTM medium", "UTM campaign", "Last contacted", "Next follow-up", "Signed up"];
  const lines = ((data ?? []) as unknown as Row[]).map((r) =>
    [
      r.applicant_no,
      r.full_name,
      r.program,
      STAGE_LABEL[r.stage],
      LEAD_STATUS_LABEL[r.lead_status],
      r.applications?.percent_complete ?? 0,
      r.mobile,
      r.email,
      r.city,
      r.cnic,
      r.assigned_officer_id ? officerName[r.assigned_officer_id] : "",
      r.how_heard,
      r.utm_source,
      r.utm_medium,
      r.utm_campaign,
      r.last_contacted_at ? pkt(r.last_contacted_at) : "",
      r.next_follow_up_at ? pkt(r.next_follow_up_at) : "",
      pkt(r.created_at),
    ]
      .map(cell)
      .join(","),
  );

  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" });
  return new Response("﻿" + [header.map(cell).join(","), ...lines].join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="ikhlas-leads-${today}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
