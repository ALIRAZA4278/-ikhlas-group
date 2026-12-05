import Link from "next/link";
import { Check, Landmark } from "lucide-react";
import { FORM_STEPS } from "@/lib/form-config";
import { loadApplication } from "@/lib/portal";
import { StepLinkHighlighter } from "./StepLinkHighlighter";

export default async function FormLayout({ children }: LayoutProps<"/portal/form">) {
  const { applicant, application, progress } = await loadApplication();
  const done = new Set(progress?.steps ?? []);
  const percent = progress?.percent ?? 0;

  return (
    <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/portal" className="text-sm font-medium text-teal-700 hover:underline">← Portal home</Link>
          <p className="mt-1 text-sm text-muted">
            <span className="font-mono font-semibold text-navy-900">{applicant.applicant_no}</span> · Admission form · Session 2026–27
          </p>
        </div>
        <div className="w-full sm:w-64">
          <div className="flex justify-between text-xs font-semibold text-navy-900">
            <span>Form complete</span>
            <span>{percent}%</span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-200">
            <div className="h-full rounded-full bg-teal-600 transition-all" style={{ width: `${percent}%` }} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[250px_1fr]">
        <nav aria-label="Form steps" className="min-w-0 lg:sticky lg:top-6 lg:self-start">
          <StepLinkHighlighter>
            <ol className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
              {FORM_STEPS.map((s) => {
                const complete = done.has(s.n);
                const missing = progress?.missing?.[String(s.n) as "1"]?.length ?? 0;
                return (
                  <li key={s.slug} className="shrink-0">
                    <Link
                      href={`/portal/form/${s.slug}`}
                      data-step={s.slug}
                      className="flex items-center gap-3 rounded-2xl border border-transparent px-3 py-2.5 text-sm transition hover:bg-white data-[active=true]:border-line data-[active=true]:bg-white data-[active=true]:shadow-sm"
                    >
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                          complete ? "bg-teal-700 text-white" : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {complete ? <Check className="h-4 w-4" aria-label="Complete" /> : s.n}
                      </span>
                      <span className="leading-tight">
                        <span className="block whitespace-nowrap font-semibold text-navy-900">{s.title}</span>
                        <span className="hidden text-xs text-muted lg:block">
                          {complete ? "Complete" : s.n === 4 ? "Optional" : s.n === 6 ? "Final step" : `${missing} item${missing === 1 ? "" : "s"} left`}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
              <li className="shrink-0 lg:mt-2 lg:border-t lg:border-line lg:pt-2">
                <Link
                  href="/portal/fee"
                  className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm hover:bg-white ${application.locked ? "" : "pointer-events-none opacity-50"}`}
                  aria-disabled={!application.locked}
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100 text-accent-600">
                    <Landmark className="h-4 w-4" aria-hidden />
                  </span>
                  <span className="leading-tight">
                    <span className="block whitespace-nowrap font-semibold text-navy-900">Pay test fee</span>
                    <span className="hidden text-xs text-muted lg:block">{application.locked ? "Unlocked" : "After you submit"}</span>
                  </span>
                </Link>
              </li>
            </ol>
          </StepLinkHighlighter>
        </nav>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
