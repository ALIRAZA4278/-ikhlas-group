import Link from "next/link";
import { ArrowRight, Check, CircleAlert } from "lucide-react";
import { DOC_TYPES } from "@/lib/form-config";
import { STAGES, requireApplicant } from "@/lib/portal";

export const metadata = { title: "My application" };

const NEXT_ACTION: Record<string, { title: string; text: string }> = {
  signed_up: { title: "Set your password", text: "Secure your account so you can come back to your form any time." },
  portal_activated: { title: "Start your admission form", text: "Six short sections. Everything saves as you go." },
  form_in_progress: { title: "Continue your admission form", text: "Pick up where you left off." },
  form_submitted: { title: "Pay the test fee", text: "Download your voucher, pay, and upload the receipt." },
  fee_submitted: { title: "Payment under verification", text: "Our accounts team is checking your receipt. We'll email you." },
  fee_verified: { title: "Fee verified", text: "Watch your email for your test or interview date." },
  test_interview: { title: "Test / interview scheduled", text: "Check your email for the date, time and venue." },
  admission_confirmed: { title: "Admission confirmed 🎉", text: "Download your confirmation letter and verification-day checklist." },
};

export default async function PortalHome() {
  const { supabase, applicant } = await requireApplicant();

  if (!applicant)
    return (
      <div className="mx-auto max-w-lg px-5 py-20 text-center">
        <CircleAlert className="mx-auto h-10 w-10 text-accent" aria-hidden />
        <h1 className="mt-4 text-2xl font-bold text-navy-900">No application found for this account</h1>
        <p className="mt-2 text-muted">If you signed up with a different email, log out and log in with that one, or WhatsApp us for help.</p>
      </div>
    );

  const current = STAGES.findIndex((s) => s.key === applicant.stage);
  const [{ data: appRow }, { data: flagged }, { data: lastPayment }] = await Promise.all([
    supabase.from("applications").select("percent_complete, submitted_at").eq("applicant_id", applicant.id).maybeSingle(),
    supabase.from("documents").select("doc_type, review_note").eq("applicant_id", applicant.id).eq("status", "reupload_requested"),
    supabase.from("payments").select("status, reject_reason, verified_at").eq("applicant_id", applicant.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const messages: { tone: "warn" | "ok"; text: string; href?: string; cta?: string }[] = [
    ...(flagged ?? []).map((d) => ({
      tone: "warn" as const,
      text: `Please re-upload your ${DOC_TYPES[d.doc_type]?.label ?? d.doc_type}${d.review_note ? `: ${d.review_note}` : "."}`,
      href: "/portal/form/documents",
      cta: "Re-upload",
    })),
    ...(lastPayment?.status === "rejected"
      ? [{ tone: "warn" as const, text: `Your fee receipt was not accepted${lastPayment.reject_reason ? `: ${lastPayment.reject_reason}` : "."} Please upload a new one.`, href: "/portal/fee", cta: "Upload receipt" }]
      : []),
    ...(lastPayment?.status === "verified" ? [{ tone: "ok" as const, text: "Your test fee has been verified. We'll email your test / interview details." }] : []),
  ];
  const percent = appRow?.percent_complete ?? 0;
  const next = NEXT_ACTION[applicant.stage];

  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm text-muted">Assalam-o-Alaikum,</p>
          <h1 className="text-3xl font-extrabold text-navy-900">{applicant.full_name}</h1>
          <p className="mt-1 text-sm text-muted">
            <span className="font-mono font-semibold text-navy-900">{applicant.applicant_no}</span> ·{" "}
            {applicant.program === "DPT" ? "Doctor of Physical Therapy" : "BS Nursing"} · Session 2026–27
          </p>
        </div>
      </div>

      {/* Progress */}
      <ol className="mt-8 grid grid-cols-4 gap-2 rounded-3xl border border-line bg-white p-5 sm:grid-cols-8">
        {STAGES.map((s, i) => {
          const done = i < current;
          const active = i === current;
          return (
            <li key={s.key} className="flex flex-col items-center text-center">
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold ${
                  done ? "bg-teal-700 text-white" : active ? "bg-accent text-navy-950 ring-4 ring-amber-100" : "bg-slate-100 text-slate-400"
                }`}
              >
                {done ? <Check className="h-4 w-4" aria-hidden /> : i + 1}
              </span>
              <span className={`mt-2 text-[11px] font-medium leading-tight ${active ? "text-navy-900" : "text-muted"}`}>{s.label}</span>
            </li>
          );
        })}
      </ol>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="rounded-3xl bg-navy-900 p-8 text-white">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Your next step</p>
          <h2 className="mt-3 text-2xl font-bold">{next.title}</h2>
          <p className="mt-2 text-slate-300">{next.text}</p>
          {(() => {
            const cta = (href: string, label: string) => (
              <Link href={href} className="mt-6 inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-bold text-navy-950 hover:bg-accent-600">
                {label} <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            );
            switch (applicant.stage) {
              case "signed_up":
                return cta("/portal/welcome", "Set password");
              case "portal_activated":
                return cta("/portal/form", "Start admission form");
              case "form_in_progress":
                return cta("/portal/form", "Continue where you left off");
              case "form_submitted":
                return cta("/portal/fee", "Pay fee & upload receipt");
              default:
                return cta("/portal/fee", "View payment status");
            }
          })()}
          {["form_in_progress", "portal_activated"].includes(applicant.stage) && (
            <div className="mt-6 max-w-sm">
              <div className="flex justify-between text-xs font-semibold text-slate-300">
                <span>Form complete</span>
                <span>{percent}%</span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-accent" style={{ width: `${percent}%` }} />
              </div>
            </div>
          )}
        </div>
        <div className="rounded-3xl border border-line bg-white p-8">
          <h2 className="font-bold text-navy-900">Messages from admissions</h2>
          {messages.length ? (
            <ul className="mt-3 space-y-3">
              {messages.map((m) => (
                <li key={m.text} className={`rounded-2xl p-4 text-sm ${m.tone === "warn" ? "bg-red-50 text-red-900" : "bg-teal-50 text-teal-900"}`}>
                  <p>{m.text}</p>
                  {m.href && (
                    <Link href={m.href} className="mt-2 inline-flex items-center gap-1 font-semibold underline">
                      {m.cta} <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted">No messages yet. Requests to re-upload documents, payment updates and test dates will appear here.</p>
          )}
        </div>
      </div>
    </div>
  );
}
