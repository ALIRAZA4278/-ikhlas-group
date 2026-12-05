import type { Metadata } from "next";
import { CalendarDays, Check, ClipboardList, Landmark, ShieldCheck } from "lucide-react";
import { CtaBand, FaqSection, PageHero, Steps } from "@/components/Blocks";
import { ButtonLink, Container, SectionHeading } from "@/components/ui";
import { programs, site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Admissions 2026–27",
  description:
    "How to apply for DPT and BS Nursing at IKHLAS: eligibility, important dates, required documents, fee payment and admission policy.",
  alternates: { canonical: "/admissions" },
};

// TODO(settings): pull dates from settings table
const dates = [
  { label: "Online applications open", value: "Now open" },
  { label: "Last date to apply", value: site.deadline },
  { label: "Entry test / interview", value: "To be announced" },
  { label: "Classes commence", value: "To be announced" },
];

const policy = [
  { title: "Eligibility screening", text: "Every application is screened against the program's minimum academic requirements before shortlisting." },
  { title: "Interview or assessment", text: "Shortlisted candidates may be asked to appear for an interview or other assessment." },
  { title: "Merit", text: "Merit is determined according to the institution's approved admission criteria." },
  { title: "Document verification", text: "Admission stays provisional until academic and identity documents are verified. Originals may be requested." },
  { title: "Scholarships", text: "Need-based scholarships are available at the institution's discretion under its approved criteria." },
  { title: "Cancellation", text: "Admission may be cancelled for ineligibility or false documents. Withdrawal requests are made in writing." },
];

export default function AdmissionsPage() {
  return (
    <>
      <PageHero
        eyebrow={`Admissions ${site.session}`}
        title="Apply online. Track everything. No paper forms."
        intro="Sign up in under a minute, then complete your admission form, upload documents and pay the test fee from your personal admission portal."
      >
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/apply" variant="accent" arrow>Apply now</ButtonLink>
          <ButtonLink href="/login" variant="outline-light">Applicant login</ButtonLink>
        </div>
      </PageHero>

      <section className="py-24">
        <Container>
          <SectionHeading eyebrow="How to apply" title="Five steps from sign-up to confirmation" />
          <div className="mt-12"><Steps /></div>
        </Container>
      </section>

      <section className="bg-paper py-24">
        <Container className="grid gap-8 lg:grid-cols-[1fr_1.4fr]">
          <div className="rounded-[2rem] bg-navy-900 p-9 text-white">
            <CalendarDays className="h-8 w-8 text-accent" aria-hidden />
            <h2 className="mt-5 text-2xl font-bold">Important dates</h2>
            <dl className="mt-6 divide-y divide-white/10">
              {dates.map((d) => (
                <div key={d.label} className="flex justify-between gap-4 py-4">
                  <dt className="text-slate-300">{d.label}</dt>
                  <dd className="text-right font-semibold">{d.value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="grid gap-6 sm:grid-cols-2">
            {programs.map((p) => (
              <div key={p.slug} className="rounded-[2rem] border border-line bg-white p-8">
                <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">{p.duration}</p>
                <h3 className="mt-2 text-xl font-bold text-navy-900">{p.name}</h3>
                <ul className="mt-5 space-y-3">
                  {p.eligibility.map((e) => (
                    <li key={e} className="flex gap-3 text-sm leading-relaxed text-muted">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" aria-hidden />
                      {e}
                    </li>
                  ))}
                </ul>
                <ButtonLink href={`/programs/${p.slug}`} variant="ghost" arrow className="mt-5 -ml-6">
                  Program details
                </ButtonLink>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section className="py-24">
        <Container className="grid gap-8 lg:grid-cols-2">
          <div className="rounded-[2rem] border border-line p-9">
            <ClipboardList className="h-8 w-8 text-teal-700" aria-hidden />
            <h2 className="mt-5 text-2xl font-bold text-navy-900">Documents to upload</h2>
            <p className="mt-2 text-muted">PDF, JPG or PNG, up to 5 MB each — upload from your phone in the portal.</p>
            <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
              {[
                "Passport-size photo",
                "Matric certificate & marksheet",
                "Intermediate certificate & marksheet",
                "Board-verified F.Sc / HSSC marksheet",
                "CNIC / B-Form",
                "Father's / guardian's CNIC",
                "Domicile",
                "Character certificate",
                "Migration certificate (if applicable)",
                "Experience certificate (if any)",
              ].map((d) => (
                <li key={d} className="flex gap-2 text-sm text-slate-700">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-600" />
                  {d}
                </li>
              ))}
            </ul>
            <p className="mt-6 rounded-2xl bg-paper p-4 text-sm text-muted">
              On verification day, bring 4 sets of attested document copies and 12 recent passport-size photographs.
            </p>
          </div>
          <div className="rounded-[2rem] border border-line p-9">
            <Landmark className="h-8 w-8 text-teal-700" aria-hidden />
            <h2 className="mt-5 text-2xl font-bold text-navy-900">Fee &amp; payment</h2>
            <ol className="mt-6 space-y-5">
              {[
                ["Submit your form", "Your fee voucher becomes available in the portal as soon as you submit."],
                ["Pay at the bank or online", "Use your applicant number as the payment reference."],
                ["Upload the receipt", "Add a photo or screenshot with the transaction ID, amount and date."],
                ["Get verified", "Our accounts team verifies the payment and you receive a confirmation email."],
              ].map(([t, d], i) => (
                <li key={t} className="flex gap-4">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-50 text-sm font-bold text-teal-700">{i + 1}</span>
                  <span>
                    <span className="block font-semibold text-navy-900">{t}</span>
                    <span className="block text-sm text-muted">{d}</span>
                  </span>
                </li>
              ))}
            </ol>
            {/* TODO(settings): fee per program */}
            <p className="mt-6 text-sm text-muted">Fee structure for {site.session}: shared in the portal and by the admission office.</p>
          </div>
        </Container>
      </section>

      <section id="policy" className="scroll-mt-24 bg-navy-900 py-24 text-white">
        <Container>
          <div className="flex items-start gap-4">
            <ShieldCheck className="mt-1 h-8 w-8 shrink-0 text-accent" aria-hidden />
            <SectionHeading light eyebrow="Admission policy" title="Fair, transparent and merit-based" intro="Applies to all applicants to undergraduate programs, local and overseas." />
          </div>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {policy.map((p) => (
              <div key={p.title} className="rounded-3xl border border-white/10 bg-white/5 p-7">
                <h3 className="font-bold">{p.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">{p.text}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <FaqSection />
      <CtaBand />
    </>
  );
}
