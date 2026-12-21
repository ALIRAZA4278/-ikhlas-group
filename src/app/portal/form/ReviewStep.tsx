"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CircleAlert, Pencil, Send } from "lucide-react";
import { DOC_TYPES, FORM_STEPS, type Progress } from "@/lib/form-config";
import { track } from "@/lib/pixel";

export type ReviewSection = { step: number; slug: string; title: string; rows: [string, string][] };

export function ReviewStep({ sections, progress, locked, submittedAt }: { sections: ReviewSection[]; progress: Progress; locked: boolean; submittedAt: string | null }) {
  const router = useRouter();
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const incomplete = FORM_STEPS.filter((s) => s.n < 6 && (progress.missing[String(s.n) as "1"]?.length ?? 0) > 0);

  return (
    <section className="rounded-3xl border border-line bg-white">
      <header className="border-b border-line px-6 py-5 sm:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-700">Step 6 of 6</p>
        <h1 className="mt-1 text-2xl font-bold text-navy-900">Review & submit</h1>
        <p className="mt-1 text-sm text-muted">Check everything carefully. After you submit, the form locks and you move on to the fee payment.</p>
      </header>

      <div className="space-y-6 px-6 py-6 sm:px-8 sm:py-8">
        {incomplete.length > 0 && !locked && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900" role="status">
            <p className="flex items-center gap-2 font-semibold"><CircleAlert className="h-4 w-4" aria-hidden /> Finish these before you can submit:</p>
            <ul className="mt-3 space-y-2">
              {incomplete.map((s) => (
                <li key={s.slug}>
                  <Link href={`/portal/form/${s.slug}`} className="font-semibold underline underline-offset-2">{s.title}</Link>
                  {" — "}
                  {progress.missing[String(s.n) as "1"].map((m) => DOC_TYPES[m]?.label ?? m).join(", ")}
                </li>
              ))}
            </ul>
          </div>
        )}

        {sections.map((sec) => (
          <div key={sec.slug} className="rounded-2xl border border-line">
            <div className="flex items-center justify-between border-b border-line px-5 py-3">
              <h2 className="font-bold text-navy-900">{sec.step}. {sec.title}</h2>
              {!locked && (
                <Link href={`/portal/form/${sec.slug}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:underline">
                  <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit
                </Link>
              )}
            </div>
            <dl className="grid gap-x-6 gap-y-3 px-5 py-4 text-sm sm:grid-cols-2">
              {sec.rows.map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs font-medium uppercase tracking-wider text-muted">{k}</dt>
                  <dd className={`mt-0.5 ${v ? "text-navy-900" : "text-slate-400"}`}>{v || "—"}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}

        {locked ? (
          <div className="rounded-2xl bg-teal-50 p-6 text-teal-800">
            <p className="font-semibold">Submitted {submittedAt ? new Date(submittedAt).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" }) : ""}.</p>
            <p className="mt-1 text-sm">Next: pay the test fee and upload your receipt.</p>
            <Link href="/portal/fee" className="mt-4 inline-flex rounded-full bg-accent px-6 py-3 text-sm font-bold text-navy-950 hover:bg-accent-600">Go to fee payment</Link>
          </div>
        ) : (
          <div className="rounded-2xl bg-paper p-6">
            <h2 className="font-bold text-navy-900">Declaration</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">
              I declare that all information in this application is true, complete and correct to the best of my knowledge. I understand that
              admission is provisional until my documents are verified, and that false or incomplete information may lead to cancellation of my admission.
            </p>
            <label className="mt-4 flex items-start gap-3 text-sm font-medium text-navy-900">
              <input type="checkbox" className="mt-0.5 h-5 w-5 rounded accent-teal-700" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
              I agree to the declaration above.
            </label>
            {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            <button
              type="button"
              disabled={!agree || incomplete.length > 0 || pending}
              onClick={() =>
                start(async () => {
                  const { createClient } = await import("@/lib/supabase/client");
                  const { data, error: err } = await createClient().rpc("submit_my_application");
                  if (err || !data?.ok) {
                    setError(data?.error === "incomplete" ? "Some required items are still missing." : "Couldn't submit right now. Please try again.");
                    router.refresh();
                    return;
                  }
                  // The form locks after this, so it fires once per student.
                  track("CompleteRegistration");
                  router.push("/portal/fee?submitted=1");
                  router.refresh();
                })
              }
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-accent px-7 py-3.5 text-sm font-bold text-navy-950 shadow-lg shadow-amber-500/20 hover:bg-accent-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="h-4 w-4" aria-hidden /> {pending ? "Submitting…" : "Submit application"}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
