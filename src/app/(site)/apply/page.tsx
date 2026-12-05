import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, MessageCircle } from "lucide-react";
import { admissionSteps, site } from "@/lib/site";
import { Container } from "@/components/ui";
import { ApplyForm } from "./ApplyForm";

export const metadata: Metadata = {
  title: "Apply Now",
  description: "Create your IKHLAS applicant account in under a minute and start your DPT or BS Nursing admission for Session 2026–27.",
  alternates: { canonical: "/apply" },
};

export default async function ApplyPage({ searchParams }: PageProps<"/apply">) {
  const sp = await searchParams;
  const program = typeof sp.program === "string" && ["DPT", "BSN"].includes(sp.program) ? sp.program : undefined;

  return (
    <section className="grain relative bg-navy-900 py-12 sm:py-16">
      <Container>
        <div className="mb-8 flex flex-wrap items-center justify-center gap-x-8 gap-y-2 text-sm text-slate-300">
          <span className="inline-flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-accent" aria-hidden />
            Session {site.session}
          </span>
          <span>Last date to apply: <strong className="text-white">{site.deadline}</strong></span>
          <span>Entry test / interview: <strong className="text-white">To be announced</strong></span>
        </div>

        <div className="grid gap-8 lg:grid-cols-[1.25fr_1fr]">
          <div className="rounded-[2rem] bg-white p-7 shadow-2xl sm:p-10">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-700">Applicant portal</p>
            <h1 className="mt-2 text-3xl font-extrabold text-navy-900 sm:text-4xl">Start your application</h1>
            <p className="mt-2 text-muted">Create your account now — complete the full admission form in your portal whenever you&apos;re ready.</p>
            <div className="mt-8">
              <ApplyForm defaultProgram={program} />
            </div>
            <div className="mt-8 flex flex-wrap justify-between gap-3 border-t border-line pt-6 text-sm">
              <p className="text-muted">
                Already registered? <Link href="/login" className="font-semibold text-teal-700 hover:underline">Log in</Link>
              </p>
              <p className="text-muted">
                <Link href="/login?reset=1" className="font-semibold text-teal-700 hover:underline">Forgot password?</Link>
              </p>
            </div>
          </div>

          <aside className="space-y-6 text-white">
            <div className="rounded-[2rem] border border-white/10 bg-white/5 p-8">
              <h2 className="text-xl font-bold">How admission works</h2>
              <ol className="mt-6 space-y-5">
                {admissionSteps.map((s, i) => (
                  <li key={s.title} className="flex gap-4">
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${i === 0 ? "bg-accent text-navy-950" : "bg-white/10 text-white"}`}>
                      {i + 1}
                    </span>
                    <span>
                      <span className="block font-semibold">{s.title}</span>
                      <span className="block text-sm text-slate-400">{s.text}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
            <a
              href={`https://wa.me/${site.whatsapp}?text=${encodeURIComponent("Hi, I need help with my IKHLAS registration.")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-4 rounded-[2rem] bg-[#25D366]/15 p-6 ring-1 ring-[#25D366]/30 transition hover:bg-[#25D366]/25"
            >
              <MessageCircle className="h-8 w-8 text-[#25D366]" aria-hidden />
              <span>
                <span className="block font-semibold">Need help with registration?</span>
                <span className="block text-sm text-slate-300">WhatsApp us on {site.phone}</span>
              </span>
            </a>
            <div className="flex gap-3 text-sm">
              <Link href="/programs" className="flex-1 rounded-2xl border border-white/10 p-4 text-center font-semibold hover:bg-white/5">Program details</Link>
              <Link href="/admissions" className="flex-1 rounded-2xl border border-white/10 p-4 text-center font-semibold hover:bg-white/5">Admission process</Link>
            </div>
          </aside>
        </div>
      </Container>
    </section>
  );
}
