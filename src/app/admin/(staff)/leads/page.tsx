import Link from "next/link";
import { Search } from "lucide-react";
import { can, requireStaff } from "@/lib/admin";
import { LEAD_STATUS_LABEL, LEAD_STATUS_ORDER, STAGE_LABEL, STAGE_ORDER } from "@/lib/admin-labels";
import { PageHeader } from "../ui";
import { LeadsTable, type LeadRow } from "./LeadsTable";
import { leadsQuery, parseLeadFilters } from "./query";

export const metadata = { title: "Leads" };

const PAGE_SIZE = 50;

export default async function LeadsPage({ searchParams }: PageProps<"/admin/leads">) {
  const { supabase, staff } = await requireStaff(["super_admin", "manager", "officer", "viewer"]);
  const sp = await searchParams;
  const f = parseLeadFilters(sp);
  const page = Math.max(1, Number(typeof sp.page === "string" ? sp.page : 1) || 1);

  const { data: officers } = await supabase.from("staff_users").select("id, name, role").eq("is_active", true).in("role", ["officer", "manager"]).order("name");

  const { query } = await leadsQuery(
    supabase,
    staff,
    f,
    "id, applicant_no, full_name, email, mobile, city, program, stage, lead_status, created_at, last_contacted_at, next_follow_up_at, utm_source, how_heard, assigned_officer_id, applications(percent_complete)",
    true,
  );

  const { data, count, error } = await query.range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  const rows = (data ?? []) as unknown as LeadRow[];
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const officerName = Object.fromEntries((officers ?? []).map((o) => [o.id, o.name]));
  const href = (p: Partial<typeof f> & { page?: number }) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...f, page: undefined, ...p })) if (v && !(k === "sort" && v === "newest") && !(k === "page" && v === 1)) u.set(k, String(v));
    const s = u.toString();
    return `/admin/leads${s ? `?${s}` : ""}`;
  };
  const anyFilter = f.q || f.program || f.stage || f.status || f.officer || f.due || f.docs;
  const select = "h-9 rounded-lg border border-line bg-white px-2.5 text-sm text-ink";

  return (
    <>
      <PageHeader
        title={staff.role === "officer" ? "My leads" : "Leads"}
        subtitle={`${total} lead${total === 1 ? "" : "s"}${anyFilter ? (total === 1 ? " matches your filters" : " match your filters") : ""}`}
        actions={
          <a href={`/admin/leads/export?${new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][])}`} className="rounded-lg border border-line bg-white px-3 py-2 text-sm font-semibold text-navy-900 hover:bg-slate-50">
            Export CSV
          </a>
        }
      />

      <form className="mb-4 flex flex-wrap items-center gap-2" action="/admin/leads">
        <label className="relative min-w-60 flex-1">
          <span className="sr-only">Search</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <input name="q" defaultValue={f.q} placeholder="Name, mobile, email, CNIC or IGC-26-…" className="h-9 w-full rounded-lg border border-line bg-white pl-9 pr-3 text-sm" />
        </label>
        <select name="program" defaultValue={f.program} className={select} aria-label="Program">
          <option value="">All programs</option>
          <option value="DPT">DPT</option>
          <option value="BSN">BS Nursing</option>
        </select>
        <select name="stage" defaultValue={f.stage} className={select} aria-label="Stage">
          <option value="">Any stage</option>
          {STAGE_ORDER.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}
        </select>
        <select name="status" defaultValue={f.status} className={select} aria-label="Lead status">
          <option value="">Any lead status</option>
          {LEAD_STATUS_ORDER.map((s) => <option key={s} value={s}>{LEAD_STATUS_LABEL[s]}</option>)}
        </select>
        {staff.role !== "officer" && (
          <select name="officer" defaultValue={f.officer} className={select} aria-label="Officer">
            <option value="">Any officer</option>
            <option value="none">Unassigned</option>
            {(officers ?? []).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        )}
        <select name="due" defaultValue={f.due} className={select} aria-label="Follow-up">
          <option value="">Any follow-up</option>
          <option value="today">Due today or earlier</option>
          <option value="overdue">Overdue now</option>
        </select>
        <select name="sort" defaultValue={f.sort} className={select} aria-label="Sort">
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="follow_up">Next follow-up</option>
          <option value="contacted">Longest since contact</option>
        </select>
        {f.docs && <input type="hidden" name="docs" value={f.docs} />}
        <button className="h-9 rounded-lg bg-navy-900 px-4 text-sm font-semibold text-white hover:bg-navy-800">Apply</button>
        {anyFilter && <Link href="/admin/leads" className="text-sm font-semibold text-teal-700 hover:underline">Clear</Link>}
      </form>
      {f.docs && <p className="mb-3 text-sm text-muted">Showing submitted applications with documents waiting for review.</p>}

      {error ? (
        <p className="text-sm text-red-700">Couldn&apos;t load leads. Refresh to try again.</p>
      ) : (
        <LeadsTable
          rows={rows}
          officerName={officerName}
          officers={(officers ?? []).map((o) => ({ id: o.id, name: o.name }))}
          canAssign={can.assign(staff.role)}
          showOfficer={staff.role !== "officer"}
          now={new Date().getTime()}
        />
      )}

      {pages > 1 && (
        <nav aria-label="Pages" className="mt-4 flex items-center justify-between text-sm">
          <span className="text-muted">Page {page} of {pages}</span>
          <span className="flex gap-2">
            {page > 1 && <Link href={href({ page: page - 1 })} className="rounded-lg border border-line bg-white px-3 py-1.5 font-semibold">Previous</Link>}
            {page < pages && <Link href={href({ page: page + 1 })} className="rounded-lg border border-line bg-white px-3 py-1.5 font-semibold">Next</Link>}
          </span>
        </nav>
      )}
    </>
  );
}
