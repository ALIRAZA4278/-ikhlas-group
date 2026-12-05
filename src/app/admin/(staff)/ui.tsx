import type { ReactNode } from "react";
import Link from "next/link";
import { LEAD_STATUS_LABEL, LEAD_STATUS_TONE, STAGE_LABEL, type LeadStatus, type Stage } from "@/lib/admin-labels";

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ title, action, children, className = "" }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-line bg-white ${className}`}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          {title && <h2 className="text-sm font-bold text-navy-900">{title}</h2>}
          {action}
        </div>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function StageBadge({ stage }: { stage: Stage }) {
  const tone =
    stage === "admission_confirmed"
      ? "bg-emerald-600 text-white ring-emerald-600"
      : stage === "fee_verified" || stage === "test_interview"
        ? "bg-teal-50 text-teal-800 ring-teal-200"
        : stage === "form_submitted" || stage === "fee_submitted"
          ? "bg-amber-50 text-amber-900 ring-amber-200"
          : "bg-slate-100 text-slate-700 ring-slate-200";
  return <span className={`inline-flex whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${tone}`}>{STAGE_LABEL[stage]}</span>;
}

export function LeadStatusBadge({ status }: { status: LeadStatus }) {
  return (
    <span className={`inline-flex whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${LEAD_STATUS_TONE[status]}`}>
      {LEAD_STATUS_LABEL[status]}
    </span>
  );
}

export function ProgramBadge({ program }: { program: "DPT" | "BSN" }) {
  return (
    <span className={`inline-flex rounded-md px-1.5 py-0.5 text-[11px] font-bold ${program === "DPT" ? "bg-navy-900 text-white" : "bg-teal-700 text-white"}`}>
      {program === "DPT" ? "DPT" : "BSN"}
    </span>
  );
}

export function Segmented({ items, current }: { items: { href: string; label: string; value: string }[]; current: string }) {
  return (
    <div className="inline-flex rounded-lg border border-line bg-white p-0.5 text-sm">
      {items.map((i) => (
        <Link
          key={i.value}
          href={i.href}
          aria-current={i.value === current ? "page" : undefined}
          className={`rounded-md px-3 py-1.5 font-medium ${i.value === current ? "bg-navy-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}
        >
          {i.label}
        </Link>
      ))}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-lg bg-slate-50 px-4 py-8 text-center text-sm text-muted">{children}</p>;
}

export const pct = (part: number, whole: number) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : "—");
