import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, Clock, Landmark, Printer, XCircle } from "lucide-react";
import { loadApplication, loadSettings } from "@/lib/portal";
import { ReceiptForm } from "./ReceiptForm";

export const metadata = { title: "Test fee" };

type Payment = {
  id: string;
  amount_paid: number | null;
  transaction_id: string | null;
  bank: string | null;
  paid_on: string | null;
  status: "submitted" | "verified" | "rejected";
  reject_reason: string | null;
  created_at: string;
};

const money = (n: number | null | undefined) => (n == null ? "To be announced" : `Rs. ${n.toLocaleString("en-PK")}`);

export default async function FeePage({ searchParams }: PageProps<"/portal/fee">) {
  const { supabase, applicant, application } = await loadApplication();
  if (!application.locked) redirect("/portal/form/review");

  const [settings, paymentsRes] = await Promise.all([
    loadSettings(),
    supabase.from("payments").select("id, amount_paid, transaction_id, bank, paid_on, status, reject_reason, created_at").eq("applicant_id", applicant.id).order("created_at", { ascending: false }),
  ]);
  const payments = (paymentsRes.data ?? []) as Payment[];
  const latest = payments[0];
  const fee = settings?.fees?.[applicant.program] ?? null;
  const bank = settings?.bank ?? { title: null, bank: null, account: null, iban: null };
  const canUpload = !latest || latest.status === "rejected";
  const sp = await searchParams;

  return (
    <div className="mx-auto max-w-4xl px-5 py-10 sm:px-8">
      <Link href="/portal" className="text-sm font-medium text-teal-700 hover:underline">← Portal home</Link>

      {sp.submitted && !latest && (
        <div className="mt-4 flex gap-3 rounded-2xl bg-teal-50 p-5 text-teal-800" role="status">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <p><strong>Application submitted.</strong> One last step: pay the test fee and upload your receipt below.</p>
        </div>
      )}

      <h1 className="mt-6 text-3xl font-extrabold text-navy-900">Pay your test fee</h1>
      <p className="mt-1 text-muted">Pay at any branch or by online transfer, then upload a photo or screenshot of the receipt.</p>

      <div className="mt-8 grid gap-6 md:grid-cols-[1.1fr_1fr]">
        <div className="rounded-3xl bg-navy-900 p-7 text-white">
          <div className="flex items-center gap-3">
            <Landmark className="h-6 w-6 text-accent" aria-hidden />
            <h2 className="text-lg font-bold">Payment details</h2>
          </div>
          <dl className="mt-6 space-y-4 text-sm">
            {[
              ["Amount", money(fee)],
              ["Account title", bank.title ?? "To be announced"],
              ["Bank", bank.bank ?? "To be announced"],
              ["Account no.", bank.account ?? "To be announced"],
              ["IBAN", bank.iban ?? "To be announced"],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 border-b border-white/10 pb-3">
                <dt className="text-slate-400">{k}</dt>
                <dd className="text-right font-semibold">{v}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-4">
              <dt className="text-slate-400">Payment reference</dt>
              <dd className="font-mono text-base font-bold text-accent">{applicant.applicant_no}</dd>
            </div>
          </dl>
          <p className="mt-5 text-xs text-slate-400">Write your reference number in the remarks / purpose field so we can match your payment.</p>
          <Link href="/portal/fee/voucher" target="_blank" className="mt-6 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-navy-900 hover:bg-slate-100">
            <Printer className="h-4 w-4" aria-hidden /> Print / save fee voucher
          </Link>
        </div>

        <div className="rounded-3xl border border-line bg-white p-7">
          {latest && (
            <div
              className={`mb-6 flex gap-3 rounded-2xl p-4 text-sm ${
                latest.status === "verified" ? "bg-teal-50 text-teal-800" : latest.status === "rejected" ? "bg-red-50 text-red-800" : "bg-amber-50 text-amber-900"
              }`}
              role="status"
            >
              {latest.status === "verified" ? <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden /> : latest.status === "rejected" ? <XCircle className="h-5 w-5 shrink-0" aria-hidden /> : <Clock className="h-5 w-5 shrink-0" aria-hidden />}
              <div>
                <p className="font-semibold">
                  {latest.status === "verified" ? "Payment verified" : latest.status === "rejected" ? "Receipt not accepted" : "Payment under verification"}
                </p>
                <p className="mt-0.5">
                  {latest.status === "rejected"
                    ? `Reason: ${latest.reject_reason ?? "Please upload a clearer receipt."} Upload a new receipt below.`
                    : latest.status === "verified"
                      ? "We'll email your test / interview details."
                      : `Txn ${latest.transaction_id ?? "—"} · ${money(latest.amount_paid)} · uploaded ${new Date(latest.created_at).toLocaleDateString("en-PK")}. Usually verified within 1–2 working days.`}
                </p>
              </div>
            </div>
          )}
          {canUpload ? (
            <>
              <h2 className="text-lg font-bold text-navy-900">Upload your receipt</h2>
              <ReceiptForm applicantId={applicant.id} defaultAmount={fee} />
            </>
          ) : (
            <p className="text-sm text-muted">You&apos;ve uploaded your receipt. If something is wrong, WhatsApp the admission office.</p>
          )}
        </div>
      </div>
    </div>
  );
}
