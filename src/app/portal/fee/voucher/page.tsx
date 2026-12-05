import { redirect } from "next/navigation";
import { site } from "@/lib/site";
import { loadApplication, loadSettings } from "@/lib/portal";
import { PrintButton } from "./PrintButton";

export const metadata = { title: "Fee voucher" };

const money = (n: number | null | undefined) => (n == null ? "To be announced" : `Rs. ${n.toLocaleString("en-PK")}`);

export default async function VoucherPage() {
  const { applicant, application } = await loadApplication();
  if (!application.locked) redirect("/portal/form/review");
  const settings = await loadSettings();
  const fee = settings?.fees?.[applicant.program] ?? null;
  const bank = settings?.bank ?? { title: null, bank: null, account: null, iban: null };
  const issued = new Date().toLocaleDateString("en-PK", { dateStyle: "medium" });

  const rows: [string, string][] = [
    ["Applicant no. / reference", applicant.applicant_no],
    ["Issued", issued],
    ["Name", applicant.full_name],
    ["Program", applicant.program === "DPT" ? "Doctor of Physical Therapy" : "BS Nursing"],
    ["CNIC / B-Form", applicant.cnic ?? "—"],
    ["Mobile", applicant.mobile],
    ["Account title", bank.title ?? "To be announced"],
    ["Bank", bank.bank ?? "To be announced"],
    ["Account no.", bank.account ?? "To be announced"],
    ["IBAN", bank.iban ?? "To be announced"],
  ];
  const props = { rows, session: settings?.session_name ?? "2026-27", amount: money(fee) };

  return (
    <div className="mx-auto max-w-3xl px-5 py-8 print:max-w-none print:p-0">
      <div className="mb-6 flex justify-end print:hidden">
        <PrintButton />
      </div>
      <div className="space-y-6">
        <Copy label="Applicant copy" {...props} />
        <Copy label="Bank copy" {...props} />
      </div>
    </div>
  );
}

function Copy({ label, rows, session, amount }: { label: string; rows: [string, string][]; session: string; amount: string }) {
  return (
    <div className="break-inside-avoid rounded-2xl border-2 border-dashed border-slate-300 p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-display text-lg font-extrabold text-navy-900">{site.name}</p>
          <p className="text-xs text-muted">{site.address.line1}, Karachi · {site.phone}</p>
        </div>
        <span className="rounded-full bg-navy-900 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white">{label}</span>
      </div>
      <h1 className="mt-4 text-sm font-bold uppercase tracking-wider text-teal-700">Admission test fee voucher · Session {session}</h1>
      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt className="text-[11px] uppercase tracking-wider text-muted">{k}</dt>
            <dd className="font-semibold text-navy-900">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 flex items-center justify-between rounded-xl bg-paper px-4 py-3">
        <span className="text-sm font-semibold text-navy-900">Amount payable</span>
        <span className="font-display text-xl font-extrabold text-navy-900">{amount}</span>
      </div>
      <p className="mt-3 text-[11px] text-muted">Write the reference number in the remarks field. Upload the paid receipt in your admission portal.</p>
    </div>
  );

}
