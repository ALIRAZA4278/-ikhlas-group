import Link from "next/link";
import { AlertCircle, ArrowDownRight, ArrowUpRight, Banknote, Clock, FileSearch, PhoneOff, UserX } from "lucide-react";
import { programsWithoutOfficer, requireStaff } from "@/lib/admin";
import { LEAD_STATUS_LABEL, LEAD_STATUS_ORDER, STAGE_LABEL, type LeadStatus, type Stage } from "@/lib/admin-labels";
import { Card, PageHeader, Segmented, pct } from "./ui";
import { DateRange } from "./DateRange";

export const metadata = { title: { absolute: "Dashboard | IKHLAS Admin" } };

type Dashboard = {
  role: string;
  today: string;
  from?: string;
  to?: string;
  funnel: { stage: Stage; total: number; DPT: number; BSN: number }[];
  daily: { day: string; leads: number; submitted: number }[];
  leads_today: number;
  leads_7d: number;
  leads_prev_7d: number;
  lead_status: Partial<Record<LeadStatus, number>>;
  sources: { source: string; leads: number; submitted: number }[];
  queues: { unassigned: number; uncontacted_24h: number; follow_ups_due: number; payments_pending: number; documents_pending: number };
  officers: { id: string; name: string; assigned: number; contacted: number; submitted: number; converted: number; overdue: number }[];
};

const KPI_STAGES: { stage: Stage; label: string }[] = [
  { stage: "signed_up", label: "Sign-ups" },
  { stage: "form_submitted", label: "Forms submitted" },
  { stage: "fee_submitted", label: "Fees paid" },
  { stage: "fee_verified", label: "Fees verified" },
  { stage: "admission_confirmed", label: "Admissions confirmed" },
];

export default async function DashboardPage({ searchParams }: PageProps<"/admin">) {
  const { supabase, staff } = await requireStaff();
  const sp = await searchParams;
  const program = sp.program === "DPT" || sp.program === "BSN" ? sp.program : null;
  // Period: 7 / 30 / 90 days, all time (default) or custom dates (by sign-up date).
  const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
  const legacyDays = typeof sp.days === "string" && ["7", "30", "90"].includes(sp.days) ? sp.days : null;
  const rawRange = typeof sp.range === "string" ? sp.range : (legacyDays ?? "all");
  const range = rawRange === "custom" && isDate(sp.from) && isDate(sp.to) ? "custom" : ["7", "30", "90", "all"].includes(rawRange) ? rawRange : "all";
  const from = range === "custom" ? (sp.from as string) : null;
  const to = range === "custom" ? (sp.to as string) : null;
  const days = range === "custom" || range === "all" ? 30 : Number(range);
  const denied = sp.denied === "1";

  const loadDashboard = async () => {
    const r = await supabase.rpc("admin_dashboard", { p_program: program, p_days: days, p_from: from, p_to: to, p_all: range === "all" });
    // Database not updated yet (older function without the date range): fall back to the old call.
    if (r.error?.code === "PGRST202") return supabase.rpc("admin_dashboard", { p_program: program, p_days: days });
    return r;
  };

  const [{ data, error }, uncovered] = await Promise.all([
    loadDashboard(),
    staff.role === "super_admin" || staff.role === "manager" ? programsWithoutOfficer(supabase) : Promise.resolve([] as string[]),
  ]);
  if (error || !data) return <p className="text-sm text-red-700">Couldn&apos;t load the dashboard. Refresh to try again.</p>;
  const d = data as Dashboard;

  const fmt = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const periodLabel =
    range === "all" ? "all time" : range === "custom" && d.from && d.to ? (d.from === d.to ? `on ${fmt(d.from)}` : `${fmt(d.from)} – ${fmt(d.to)}`) : `in the last ${days} days`;
  const by = Object.fromEntries(d.funnel.map((f) => [f.stage, f])) as Record<Stage, Dashboard["funnel"][number]>;
  const signups = by.signed_up.total;
  const trend = d.leads_7d - d.leads_prev_7d;
  const maxDaily = Math.max(1, ...d.daily.map((x) => x.leads));
  const rangeLeads = d.daily.reduce((s, x) => s + x.leads, 0);
  const rangeSubmitted = d.daily.reduce((s, x) => s + x.submitted, 0);
  const isOfficer = staff.role === "officer";
  const qs = (p: Record<string, string | number | null>) => {
    const u = new URLSearchParams();
    const merged = { program, range: range === "all" ? null : range, from, to, ...p };
    for (const [k, v] of Object.entries(merged)) if (v != null && v !== "") u.set(k, String(v));
    return `/admin?${u}`;
  };
  const leadsLink = (filters: Record<string, string>) => `/admin/leads?${new URLSearchParams({ ...(program ? { program } : {}), ...filters })}`;

  const queues = [
    { label: "Unassigned leads", value: d.queues.unassigned, href: leadsLink({ officer: "none" }), icon: UserX, show: !isOfficer && staff.role !== "accounts" },
    { label: "New, not contacted in 24h", value: d.queues.uncontacted_24h, href: leadsLink({ status: "new", sort: "oldest" }), icon: PhoneOff, show: staff.role !== "accounts" },
    { label: "Follow-ups due today", value: d.queues.follow_ups_due, href: leadsLink({ due: "today" }), icon: Clock, show: staff.role !== "accounts" },
    { label: "Documents to review", value: d.queues.documents_pending, href: leadsLink({ docs: "pending" }), icon: FileSearch, show: staff.role !== "accounts" && staff.role !== "viewer" },
    { label: "Payments to verify", value: d.queues.payments_pending, href: "/admin/payments", icon: Banknote, show: ["super_admin", "manager", "accounts"].includes(staff.role) },
  ].filter((q) => q.show);

  return (
    <>
      {uncovered.length > 0 && (
        <p role="alert" className="mb-4 flex flex-wrap items-center gap-2 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <AlertCircle className="h-4 w-4" aria-hidden />
          No active admission officer for {uncovered.join(" and ")}: new sign-ups will stay unassigned.
          {staff.role === "super_admin" && <Link href="/admin/staff" className="font-semibold underline">Add an officer under Staff</Link>}
        </p>
      )}
      {denied && (
        <p role="alert" className="mb-4 flex items-center gap-2 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <AlertCircle className="h-4 w-4" aria-hidden /> Your role doesn&apos;t have access to that page.
        </p>
      )}
      <PageHeader
        title={isOfficer ? `Assalam-o-Alaikum, ${staff.name.split(" ")[0]}` : "Admissions dashboard"}
        subtitle={isOfficer ? "Numbers for the leads assigned to you." : "Session 2026–27 · all figures update live"}
        actions={
          <>
            <Segmented
              current={program ?? "all"}
              items={[
                { value: "all", label: "All", href: qs({ program: null }) },
                { value: "DPT", label: "DPT", href: qs({ program: "DPT" }) },
                { value: "BSN", label: "BS Nursing", href: qs({ program: "BSN" }) },
              ]}
            />
            <DateRange
              range={range}
              from={d.from ?? from ?? ""}
              to={d.to ?? to ?? d.today}
              today={d.today}
              hrefFor={{
                "7": qs({ range: "7", from: null, to: null }),
                "30": qs({ range: "30", from: null, to: null }),
                "90": qs({ range: "90", from: null, to: null }),
                all: qs({ range: null, from: null, to: null }),
                custom: qs({ range: "custom", from: null, to: null }),
              }}
            />
          </>
        }
      />

      <p className="-mt-2 mb-3 text-xs text-muted">Showing leads who signed up {periodLabel}. The work queues below always count every lead.</p>

      {/* KPIs: totals per stage reached, for leads who signed up in the period */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {KPI_STAGES.map(({ stage, label }) => {
          const f = by[stage];
          return (
            <div key={stage} className="rounded-xl border border-line bg-white p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
              <p className="mt-1 font-display text-3xl font-extrabold text-navy-900">{f.total}</p>
              <p className="mt-1 text-xs text-muted">
                {!program && (
                  <>
                    DPT {f.DPT} · BSN {f.BSN}
                    <br />
                  </>
                )}
                {stage !== "signed_up" && <span className="font-semibold text-teal-700">{pct(f.total, signups)} of sign-ups</span>}
              </p>
            </div>
          );
        })}
      </div>

      {queues.length > 0 && (
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {queues.map((q) => (
            <Link
              key={q.label}
              href={q.href}
              className={`flex items-center gap-3 rounded-xl border p-4 transition hover:shadow-sm ${q.value ? "border-amber-200 bg-amber-50/60" : "border-line bg-white"}`}
            >
              <q.icon className={`h-5 w-5 shrink-0 ${q.value ? "text-amber-700" : "text-slate-400"}`} aria-hidden />
              <span className="flex-1 text-sm font-medium text-navy-900">{q.label}</span>
              <span className="font-display text-xl font-extrabold text-navy-900">{q.value}</span>
            </Link>
          ))}
        </div>
      )}

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card
          title={`Daily leads · ${periodLabel}`}
          action={
            <span className="flex items-center gap-1 text-xs font-semibold">
              Today {d.leads_today} · 7d {d.leads_7d}
              {trend !== 0 &&
                (trend > 0 ? (
                  <span className="inline-flex items-center text-emerald-700"><ArrowUpRight className="h-3.5 w-3.5" aria-hidden />{trend}</span>
                ) : (
                  <span className="inline-flex items-center text-red-700"><ArrowDownRight className="h-3.5 w-3.5" aria-hidden />{-trend}</span>
                ))}
            </span>
          }
        >
          <div className="flex h-44 items-end gap-[2px]" role="img" aria-label={`${rangeLeads} leads and ${rangeSubmitted} submitted forms, ${periodLabel}`}>
            {d.daily.map((x) => (
              <div key={x.day} className="group relative flex h-full flex-1 flex-col justify-end" title={`${x.day}: ${x.leads} leads, ${x.submitted} submitted`}>
                <div className="relative w-full rounded-t bg-teal-600/80 group-hover:bg-teal-700" style={{ height: `${(x.leads / maxDaily) * 100}%`, minHeight: x.leads ? 3 : 0 }}>
                  {x.submitted > 0 && <div className="absolute inset-x-0 bottom-0 rounded-t bg-accent" style={{ height: `${(x.submitted / Math.max(1, x.leads)) * 100}%` }} />}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-[11px] text-muted">
            <span>{d.daily[0]?.day}</span>
            <span className="flex gap-3">
              <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-teal-600" /> Leads ({rangeLeads})</span>
              <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-accent" /> Later submitted ({rangeSubmitted})</span>
            </span>
            <span>{d.daily[d.daily.length - 1]?.day ?? d.today}</span>
          </div>
        </Card>

        <Card title={`Conversion funnel · ${periodLabel}`}>
          <ol className="space-y-2.5">
            {d.funnel.map((f, i) => {
              const prev = i ? d.funnel[i - 1].total : f.total;
              return (
                <li key={f.stage}>
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-navy-900">{STAGE_LABEL[f.stage]}</span>
                    <span className="text-muted">
                      <strong className="text-navy-900">{f.total}</strong>
                      {i > 0 && <> · {pct(f.total, prev)} of previous</>}
                    </span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-navy-800" style={{ width: signups ? `${(f.total / signups) * 100}%` : 0 }} />
                  </div>
                </li>
              );
            })}
          </ol>
        </Card>
      </div>

      <div className={`mt-6 grid gap-6 ${isOfficer ? "lg:grid-cols-2" : "lg:grid-cols-3"}`}>
        <Card title="Lead status">
          <ul className="space-y-1.5 text-sm">
            {LEAD_STATUS_ORDER.filter((s) => d.lead_status[s]).map((s) => (
              <li key={s}>
                <Link href={leadsLink({ status: s })} className="flex justify-between rounded px-1 hover:bg-slate-50">
                  <span>{LEAD_STATUS_LABEL[s]}</span>
                  <strong className="text-navy-900">{d.lead_status[s]}</strong>
                </Link>
              </li>
            ))}
            {!Object.keys(d.lead_status).length && <li className="text-muted">No leads yet.</li>}
          </ul>
        </Card>

        <Card title="Where leads come from">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted">
                <th className="pb-2 font-medium">Source</th>
                <th className="pb-2 text-right font-medium">Leads</th>
                <th className="pb-2 text-right font-medium">Submitted</th>
              </tr>
            </thead>
            <tbody>
              {d.sources.map((s) => (
                <tr key={s.source} className="border-t border-line">
                  <td className="py-1.5 capitalize">{s.source}</td>
                  <td className="py-1.5 text-right font-semibold">{s.leads}</td>
                  <td className="py-1.5 text-right text-muted">
                    {s.submitted} <span className="text-xs">({pct(s.submitted, s.leads)})</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!d.sources.length && <p className="text-sm text-muted">No leads yet.</p>}
        </Card>

        {!isOfficer && (
          <Card title="Officer performance">
            {d.officers.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-muted">
                      <th className="pb-2 font-medium">Officer</th>
                      <th className="pb-2 text-right font-medium" title="Assigned leads">Leads</th>
                      <th className="pb-2 text-right font-medium" title="Contacted at least once">Contacted</th>
                      <th className="pb-2 text-right font-medium" title="Form submitted or further">Submitted</th>
                      <th className="pb-2 text-right font-medium" title="Follow-ups overdue">Overdue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.officers.map((o) => (
                      <tr key={o.id} className="border-t border-line">
                        <td className="py-1.5">
                          <Link href={`/admin/leads?officer=${o.id}`} className="font-medium text-navy-900 hover:underline">{o.name}</Link>
                        </td>
                        <td className="py-1.5 text-right font-semibold">{o.assigned}</td>
                        <td className="py-1.5 text-right">{pct(o.contacted, o.assigned)}</td>
                        <td className="py-1.5 text-right">{o.submitted}</td>
                        <td className={`py-1.5 text-right ${o.overdue ? "font-bold text-red-700" : "text-muted"}`}>{o.overdue}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-muted">No officers yet. Add them under Staff.</p>
            )}
          </Card>
        )}
      </div>
    </>
  );
}
