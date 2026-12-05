import Link from "next/link";
import { requireStaff } from "@/lib/admin";
import { pkt, relative } from "@/lib/admin-labels";
import { Empty, PageHeader, ProgramBadge, Segmented } from "../ui";
import { PaymentReview } from "./PaymentReview";

export const metadata = { title: "Payments" };

type Row = {
  id: string;
  amount_paid: number | null;
  transaction_id: string | null;
  bank: string | null;
  paid_on: string | null;
  receipt_path: string | null;
  status: "submitted" | "verified" | "rejected";
  reject_reason: string | null;
  created_at: string;
  verified_at: string | null;
  applicant: { id: string; full_name: string; applicant_no: string; program: "DPT" | "BSN"; mobile: string } | null;
  verifier: { name: string } | null;
};

export default async function PaymentsPage({ searchParams }: PageProps<"/admin/payments">) {
  const { supabase } = await requireStaff(["super_admin", "manager", "accounts"]);
  const sp = await searchParams;
  const status = sp.status === "verified" || sp.status === "rejected" ? sp.status : "submitted";

  const [{ data }, { data: settings }, counts] = await Promise.all([
    supabase
      .from("payments")
      .select(
        "id, amount_paid, transaction_id, bank, paid_on, receipt_path, status, reject_reason, created_at, verified_at, applicant:applicants(id, full_name, applicant_no, program, mobile), verifier:staff_users!payments_verified_by_fkey(name)",
      )
      .eq("status", status)
      .order("created_at", { ascending: status === "submitted" })
      .limit(200),
    supabase.from("settings").select("fees").single(),
    Promise.all(
      (["submitted", "verified", "rejected"] as const).map((s) => supabase.from("payments").select("id", { count: "exact", head: true }).eq("status", s)),
    ),
  ]);
  const rows = (data ?? []) as unknown as Row[];
  const fees = (settings?.fees ?? {}) as Record<string, number | null>;
  const [nSubmitted, nVerified, nRejected] = counts.map((c) => c.count ?? 0);

  // Signed receipt links (10 min), one request.
  const paths = rows.map((r) => r.receipt_path?.replace(/^receipts\//, "")).filter(Boolean) as string[];
  const signed = paths.length ? (await supabase.storage.from("receipts").createSignedUrls(paths, 600)).data ?? [] : [];
  const url = new Map(paths.map((p, i) => [`receipts/${p}`, signed[i]?.signedUrl ?? undefined]));

  return (
    <>
      <PageHeader
        title="Payments"
        subtitle="Check each receipt against the bank statement, then verify or reject. Verifying moves the applicant to “Fee verified”."
        actions={
          <Segmented
            current={status}
            items={[
              { value: "submitted", label: `To verify (${nSubmitted})`, href: "/admin/payments" },
              { value: "verified", label: `Verified (${nVerified})`, href: "/admin/payments?status=verified" },
              { value: "rejected", label: `Rejected (${nRejected})`, href: "/admin/payments?status=rejected" },
            ]}
          />
        }
      />
      {rows.length ? (
        <div className="overflow-x-auto rounded-xl border border-line bg-white">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="bg-slate-50 text-left text-xs text-muted">
              <tr>
                <th className="px-3 py-2 font-medium">Applicant</th>
                <th className="px-3 py-2 font-medium">Amount</th>
                <th className="px-3 py-2 font-medium">Transaction</th>
                <th className="px-3 py-2 font-medium">Receipt</th>
                <th className="px-3 py-2 font-medium">{status === "submitted" ? "Uploaded" : "Reviewed"}</th>
                <th className="px-3 py-2 font-medium">{status === "submitted" ? "Action" : status === "rejected" ? "Reason" : "By"}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const fee = r.applicant ? fees[r.applicant.program] : null;
                return (
                  <tr key={r.id} className="border-t border-line align-top">
                    <td className="px-3 py-3">
                      {r.applicant ? (
                        <>
                          <Link href={`/admin/leads/${r.applicant.id}`} className="font-semibold text-navy-900 hover:underline">{r.applicant.full_name}</Link>
                          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
                            <ProgramBadge program={r.applicant.program} />
                            <span className="font-mono">{r.applicant.applicant_no}</span>
                          </div>
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <strong className="text-navy-900">Rs. {Number(r.amount_paid ?? 0).toLocaleString("en-PK")}</strong>
                      {fee != null && <div className="text-xs text-muted">Fee Rs. {Number(fee).toLocaleString("en-PK")}</div>}
                    </td>
                    <td className="px-3 py-3">
                      <span className="font-mono">{r.transaction_id ?? "—"}</span>
                      <div className="text-xs text-muted">{r.bank ?? "—"} · paid {r.paid_on ?? "—"}</div>
                    </td>
                    <td className="px-3 py-3">
                      {r.receipt_path && url.get(r.receipt_path) ? (
                        <a href={url.get(r.receipt_path)} target="_blank" rel="noopener noreferrer" className="rounded-md border border-line px-2.5 py-1 text-xs font-semibold text-navy-900 hover:bg-slate-50">
                          Open receipt
                        </a>
                      ) : (
                        <span className="text-xs text-muted">—</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-muted" title={pkt(r.verified_at ?? r.created_at)}>
                      {relative(status === "submitted" ? r.created_at : (r.verified_at ?? r.created_at))}
                    </td>
                    <td className="px-3 py-3">
                      {status === "submitted" ? (
                        <PaymentReview paymentId={r.id} expected={fee} paid={r.amount_paid} />
                      ) : status === "rejected" ? (
                        <span className="text-red-700">{r.reject_reason}</span>
                      ) : (
                        <span className="text-muted">{r.verifier?.name ?? "—"}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty>{status === "submitted" ? "Nothing to verify right now." : "Nothing here yet."}</Empty>
      )}
    </>
  );
}
