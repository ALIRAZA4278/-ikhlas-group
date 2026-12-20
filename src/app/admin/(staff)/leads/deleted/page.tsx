import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireStaff } from "@/lib/admin";
import { pkt, type LeadStatus, type Stage } from "@/lib/admin-labels";
import { Empty, LeadStatusBadge, PageHeader, ProgramBadge, StageBadge } from "../../ui";
import { RestoreButton } from "./RestoreButton";

export const metadata = { title: "Deleted leads" };

type Row = {
  id: string;
  applicant_no: string;
  full_name: string;
  email: string;
  mobile: string;
  cnic: string | null;
  program: "DPT" | "BSN";
  stage: Stage;
  lead_status: LeadStatus;
  officer: string | null;
  deleted_at: string;
  deleted_by: string | null;
  delete_reason: string | null;
};

export default async function DeletedLeadsPage() {
  const { supabase } = await requireStaff(["super_admin", "manager"]);
  const { data, error } = await supabase.rpc("staff_deleted_leads");
  const rows = (data ?? []) as Row[];

  return (
    <>
      <Link href="/admin/leads" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-teal-700 hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Leads
      </Link>
      <PageHeader title="Deleted leads" subtitle="Deleted leads stay here with their form, documents and history. Restore one if it was deleted by mistake. Only the developer can remove them for good." />
      {error ? (
        <p className="text-sm text-red-700">Couldn&apos;t load deleted leads. Refresh to try again.</p>
      ) : !rows.length ? (
        <Empty>No deleted leads.</Empty>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line bg-white">
          <table className="w-full min-w-[960px] text-sm">
            <thead className="bg-slate-50 text-left text-xs text-muted">
              <tr>
                {["Applicant", "Contact", "Stage", "Lead status", "Officer", "Deleted", "Reason"].map((h) => (
                  <th key={h} className="px-3 py-2 font-medium">{h}</th>
                ))}
                <th className="px-3 py-2"><span className="sr-only">Restore</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-line align-top">
                  <td className="px-3 py-2.5">
                    <span className="font-semibold text-navy-900">{r.full_name}</span>
                    <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
                      <ProgramBadge program={r.program} />
                      <span className="font-mono">{r.applicant_no}</span>
                    </div>
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="font-mono text-navy-900">{r.mobile}</span>
                    <div className="text-xs text-muted">{r.email}</div>
                    {r.cnic && <div className="text-xs text-muted">CNIC {r.cnic}</div>}
                  </td>
                  <td className="px-3 py-2.5"><StageBadge stage={r.stage} /></td>
                  <td className="px-3 py-2.5"><LeadStatusBadge status={r.lead_status} /></td>
                  <td className="px-3 py-2.5 text-muted">{r.officer ?? "Unassigned"}</td>
                  <td className="px-3 py-2.5">
                    {pkt(r.deleted_at)}
                    <div className="text-xs text-muted">by {r.deleted_by ?? "—"}</div>
                  </td>
                  <td className="max-w-56 break-words px-3 py-2.5">{r.delete_reason}</td>
                  <td className="px-3 py-2.5 text-right"><RestoreButton id={r.id} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
