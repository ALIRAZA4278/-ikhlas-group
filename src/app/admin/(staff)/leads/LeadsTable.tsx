"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { MessageCircle } from "lucide-react";
import { relative, pkt, waLink, type LeadStatus, type Stage } from "@/lib/admin-labels";
import { LeadStatusBadge, ProgramBadge, StageBadge } from "../ui";
import { DeleteLeads, PickUpButton } from "./[id]/LeadTools";
import { assignLeads } from "./actions";

export type LeadRow = {
  id: string;
  applicant_no: string;
  full_name: string;
  email: string;
  mobile: string;
  city: string | null;
  program: "DPT" | "BSN";
  stage: Stage;
  lead_status: LeadStatus;
  created_at: string;
  last_contacted_at: string | null;
  next_follow_up_at: string | null;
  utm_source: string | null;
  how_heard: string | null;
  assigned_officer_id: string | null;
  applications: { percent_complete: number } | null;
};

export function LeadsTable({
  rows,
  officerName,
  officers,
  canAssign,
  canClaim,
  canDelete,
  showOfficer,
  listHref,
  now,
}: {
  rows: LeadRow[];
  officerName: Record<string, string>;
  officers: { id: string; name: string }[];
  canAssign: boolean;
  canClaim: boolean;
  canDelete: boolean;
  showOfficer: boolean;
  /** This list with its current filters. The pop-up opens on top of it. */
  listHref: string;
  now: number;
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [officer, setOfficer] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const [opening, startOpen] = useTransition();
  const [openingId, setOpeningId] = useState<string | null>(null);
  const popupHref = (id: string) => `${listHref}${listHref.includes("?") ? "&" : "?"}lead=${id}`;
  const open = (id: string) => {
    setOpeningId(id);
    startOpen(() => router.push(popupHref(id), { scroll: false }));
  };
  const allChecked = rows.length > 0 && rows.every((r) => selected.has(r.id));

  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  if (!rows.length) return <p className="rounded-xl border border-line bg-white px-4 py-12 text-center text-sm text-muted">No leads match these filters.</p>;

  return (
    <div className="rounded-xl border border-line bg-white">
      {canAssign && (
        <div className={`flex flex-wrap items-center gap-2 border-b border-line px-3 py-2 text-sm ${selected.size ? "bg-amber-50/60" : ""}`}>
          <span className="font-medium text-navy-900">{selected.size ? `${selected.size} selected` : canDelete ? "Select leads to assign or delete" : "Select leads to assign"}</span>
          <select
            value={officer}
            onChange={(e) => setOfficer(e.target.value)}
            className="h-8 rounded-md border border-line bg-white px-2 text-sm"
            aria-label="Assign to"
            disabled={!selected.size}
          >
            <option value="">Assign to…</option>
            {officers.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            <option value="none">— Unassign —</option>
          </select>
          <button
            type="button"
            disabled={!selected.size || !officer || pending}
            onClick={() =>
              start(async () => {
                const res = await assignLeads([...selected], officer === "none" ? null : officer);
                setMsg(res.ok ? { ok: true, text: res.message ?? "Done." } : { ok: false, text: res.error });
                if (res.ok) {
                  setSelected(new Set());
                  setOfficer("");
                }
              })
            }
            className="h-8 rounded-md bg-navy-900 px-3 font-semibold text-white disabled:opacity-40"
          >
            {pending ? "Saving…" : "Apply"}
          </button>
          {canDelete && selected.size > 0 && (
            <DeleteLeads
              ids={[...selected]}
              onDone={(text) => {
                setMsg({ ok: true, text });
                setSelected(new Set());
              }}
            />
          )}
          {msg && <span role="status" className={msg.ok ? "text-teal-700" : "text-red-700"}>{msg.text}</span>}
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[960px] text-sm">
          <thead className="bg-slate-50 text-left text-xs text-muted">
            <tr>
              {canAssign && (
                <th className="w-8 px-3 py-2">
                  <input
                    type="checkbox"
                    aria-label="Select all on this page"
                    checked={allChecked}
                    onChange={() => setSelected(allChecked ? new Set() : new Set(rows.map((r) => r.id)))}
                  />
                </th>
              )}
              <th className="px-3 py-2 font-medium">Applicant</th>
              <th className="px-3 py-2 font-medium">Contact</th>
              <th className="px-3 py-2 font-medium">Stage</th>
              <th className="px-3 py-2 font-medium">Lead status</th>
              {showOfficer && <th className="px-3 py-2 font-medium">Officer</th>}
              <th className="px-3 py-2 font-medium">Last contact</th>
              <th className="px-3 py-2 font-medium">Follow-up</th>
              <th className="px-3 py-2 font-medium">Signed up</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const overdue = r.next_follow_up_at && new Date(r.next_follow_up_at).getTime() < now;
              const percent = r.applications?.percent_complete ?? 0;
              return (
                <tr
                  key={r.id}
                  onClick={(e) => {
                    // Anywhere on the row opens the pop-up, except its own links, buttons and checkbox.
                    if (!(e.target as HTMLElement).closest("a, button, input")) open(r.id);
                  }}
                  className={`cursor-pointer border-t border-line align-top hover:bg-slate-50/70 ${selected.has(r.id) ? "bg-amber-50/40" : ""} ${opening && openingId === r.id ? "animate-pulse bg-teal-50" : ""}`}
                >
                  {canAssign && (
                    <td className="px-3 py-2.5">
                      <input type="checkbox" aria-label={`Select ${r.full_name}`} checked={selected.has(r.id)} onChange={() => toggle(r.id)} />
                    </td>
                  )}
                  <td className="px-3 py-2.5">
                    <Link
                      href={popupHref(r.id)}
                      scroll={false}
                      prefetch={false}
                      onClick={(e) => {
                        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                        e.preventDefault();
                        open(r.id);
                      }}
                      className="font-semibold text-navy-900 hover:underline"
                    >
                      {r.full_name}
                    </Link>
                    <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
                      <ProgramBadge program={r.program} />
                      <span className="font-mono">{r.applicant_no}</span>
                    </div>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <a href={`tel:${r.mobile}`} className="font-mono text-navy-900 hover:underline">{r.mobile}</a>
                      <a href={waLink(r.mobile)} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${r.full_name}`} className="text-[#1da851]">
                        <MessageCircle className="h-4 w-4" aria-hidden />
                      </a>
                    </div>
                    <div className="text-xs text-muted">{r.city ?? "—"} · {r.utm_source || r.how_heard || "direct"}</div>
                  </td>
                  <td className="px-3 py-2.5">
                    <StageBadge stage={r.stage} />
                    {(r.stage === "form_in_progress" || r.stage === "portal_activated") && (
                      <div className="mt-1 flex items-center gap-1.5 text-[11px] text-muted">
                        <span className="h-1.5 w-14 overflow-hidden rounded-full bg-slate-100">
                          <span className="block h-full bg-teal-600" style={{ width: `${percent}%` }} />
                        </span>
                        {percent}%
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2.5"><LeadStatusBadge status={r.lead_status} /></td>
                  {showOfficer && (
                    <td className="px-3 py-2.5">
                      {r.assigned_officer_id ? officerName[r.assigned_officer_id] ?? "—" : canClaim ? <PickUpButton applicantId={r.id} compact /> : <span className="font-semibold text-amber-700">Unassigned</span>}
                    </td>
                  )}
                  <td className="px-3 py-2.5 text-muted">{relative(r.last_contacted_at)}</td>
                  <td className={`px-3 py-2.5 ${overdue ? "font-semibold text-red-700" : "text-muted"}`}>
                    {r.next_follow_up_at ? pkt(r.next_follow_up_at) : "—"}
                  </td>
                  <td className="px-3 py-2.5 text-muted" title={pkt(r.created_at)}>{relative(r.created_at)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
