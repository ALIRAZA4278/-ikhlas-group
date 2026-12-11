import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Briefcase, Check, ChevronDown, FileText, GraduationCap, Hospital } from "lucide-react";
import { CtaBand, FaqSection, JsonLd } from "@/components/Blocks";
import { Reveal } from "@/components/Reveal";
import { ButtonLink, Container, Eyebrow, SectionHeading } from "@/components/ui";
import { getProgram, programs, site } from "@/lib/site";

export function generateStaticParams() {
  return programs.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/programs/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const p = getProgram(slug);
  if (!p) return {};
  return {
    title: `${p.name} (${p.short}) in Karachi`,
    description: `${p.name} at ${p.institute}: ${p.duration}, ${p.semesters} semesters, ${p.creditHours} credit hours. Eligibility, curriculum, clinical training and how to apply.`,
    alternates: { canonical: `/programs/${p.slug}` },
    openGraph: { images: [p.hero] },
  };
}

export default async function ProgramPage({ params }: PageProps<"/programs/[slug]">) {
  const { slug } = await params;
  const p = getProgram(slug);
  if (!p) notFound();

  const programFaqs = [
    { q: `What is the eligibility for ${p.short}?`, a: p.eligibility.join(". ") + "." },
    { q: `How long is the ${p.name} program?`, a: `${p.duration}, across ${p.semesters} semesters and ${p.creditHours} credit hours.` },
    { q: "How do I apply?", a: "Click Apply, sign up with your name, mobile and email, then complete your admission form, upload documents and pay the test fee in your admission portal." },
    { q: "What are the fees?", a: "The fee structure for Session 2026–27 is shared in your admission portal and by our admission office. Call us for the latest details." },
  ];

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "EducationalOccupationalProgram",
          name: p.name,
          description: p.summary,
          provider: { "@type": "CollegeOrUniversity", name: site.name, url: site.url },
          timeToComplete: p.code === "DPT" ? "P5Y" : "P4Y",
          numberOfCredits: p.creditHours,
          educationalProgramMode: "full-time",
          url: `${site.url}/programs/${p.slug}`,
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: site.url },
            { "@type": "ListItem", position: 2, name: "Programs", item: `${site.url}/programs` },
            { "@type": "ListItem", position: 3, name: p.name, item: `${site.url}/programs/${p.slug}` },
          ],
        }}
      />

      {/* Hero */}
      <section className="relative overflow-hidden bg-navy-900 text-white">
        <Image src={p.hero} alt="" fill priority sizes="100vw" className="object-cover opacity-30" />
        <div className="absolute inset-0 bg-gradient-to-r from-navy-950 via-navy-900/85 to-navy-900/40" />
        <Container className="relative py-20 sm:py-28">
          <nav aria-label="Breadcrumb" className="text-sm text-slate-400">
            <Link href="/" className="hover:text-white">Home</Link> <span aria-hidden>/</span>{" "}
            <Link href="/programs" className="hover:text-white">Programs</Link> <span aria-hidden>/</span>{" "}
            <span className="text-slate-200">{p.short}</span>
          </nav>
          <div className="mt-8 inline-flex rounded-2xl bg-white p-3 shadow-lg shadow-navy-950/30">
            <Image
              src={p.logo.src}
              alt={p.institute}
              width={p.logo.width}
              height={p.logo.height}
              priority
              className={`w-auto object-contain ${p.logo.width > p.logo.height * 2 ? "h-12 sm:h-16" : "h-24 sm:h-28"}`}
            />
          </div>
          <h1 className="mt-3 max-w-3xl text-4xl font-extrabold leading-[1.05] sm:text-6xl">{p.name}</h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-slate-300">{p.summary}</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <ButtonLink href={`/apply?program=${p.code}`} variant="accent" arrow>
              Apply for {p.short}
            </ButtonLink>
            <ButtonLink href="#curriculum" variant="outline-light">
              View curriculum
            </ButtonLink>
          </div>
        </Container>
      </section>

      {/* Key facts */}
      <div className="relative z-10 -mt-10">
        <Container>
          <dl className="grid grid-cols-2 overflow-hidden rounded-3xl border border-line bg-white shadow-xl shadow-navy-900/5 md:grid-cols-4">
            {p.facts.map((f) => (
              <div key={f.label} className="border-line p-6 text-center [&:not(:last-child)]:border-r max-md:[&:nth-child(2)]:border-r-0 max-md:[&:nth-child(-n+2)]:border-b">
                <dt className="text-xs font-semibold uppercase tracking-wider text-muted">{f.label}</dt>
                <dd className="mt-1 font-display text-2xl font-extrabold text-navy-900 sm:text-3xl">{f.value}</dd>
              </div>
            ))}
          </dl>
        </Container>
      </div>

      {/* Overview + eligibility */}
      <section className="py-24">
        <Container className="grid gap-14 lg:grid-cols-[1.3fr_1fr]">
          <div>
            <SectionHeading eyebrow="Overview" title={`About the ${p.short} program`} />
            <div className="mt-6 space-y-4 text-lg leading-relaxed text-muted">
              {p.overview.map((para) => (
                <p key={para.slice(0, 20)}>{para}</p>
              ))}
            </div>
            <div className="mt-8 flex flex-wrap gap-3">
              {p.breakdown.map((b) => (
                <span key={b.label} className="rounded-full bg-teal-50 px-4 py-2 text-sm font-semibold text-teal-700">
                  {b.label}: {b.value}
                </span>
              ))}
            </div>
          </div>
          <aside className="space-y-6">
            <div className="rounded-3xl bg-navy-900 p-8 text-white">
              <GraduationCap className="h-7 w-7 text-accent" aria-hidden />
              <h2 className="mt-4 text-xl font-bold">Eligibility</h2>
              <ul className="mt-5 space-y-3">
                {p.eligibility.map((e) => (
                  <li key={e} className="flex gap-3 text-sm leading-relaxed text-slate-200">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
                    {e}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-3xl border border-line p-8">
              <FileText className="h-7 w-7 text-teal-700" aria-hidden />
              <h2 className="mt-4 text-xl font-bold text-navy-900">Documents you&apos;ll need</h2>
              <ul className="mt-5 space-y-2.5">
                {p.documents.map((d) => (
                  <li key={d} className="flex gap-3 text-sm text-muted">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-600" />
                    {d}
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </Container>
      </section>

      {/* Curriculum */}
      <section id="curriculum" className="scroll-mt-24 bg-paper py-24">
        <Container>
          <SectionHeading
            eyebrow="Curriculum"
            title="Semester by semester"
            intro={`${p.semesters} semesters, ${p.creditHours} credit hours. Tap a semester to see its courses.`}
          />
          <div className="mt-12 grid gap-4 md:grid-cols-2">
            {p.curriculum.map((s, i) => (
              <details key={s.title} className="group rounded-3xl border border-line bg-white px-6 py-5" open={i < 2}>
                <summary className="flex cursor-pointer items-center justify-between gap-4">
                  <span className="flex items-center gap-4">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 font-display text-sm font-bold text-teal-700">
                      {i + 1}
                    </span>
                    <span>
                      <span className="block font-bold text-navy-900">{s.title}</span>
                      <span className="block text-xs text-muted">
                        Year {Math.ceil((i + 1) / 2)} · {s.courses.length} courses{s.credits ? ` · ${s.credits} CH` : ""}
                      </span>
                    </span>
                  </span>
                  <ChevronDown className="chev h-5 w-5 text-teal-700 transition" aria-hidden />
                </summary>
                <ul className="mt-4 divide-y divide-line border-t border-line">
                  {s.courses.map((c) => (
                    <li key={c.name} className="flex justify-between gap-4 py-2.5 text-sm">
                      <span className={c.name.startsWith("Supervised") || c.name.startsWith("Clinical") ? "font-semibold text-teal-700" : "text-slate-700"}>
                        {c.name}
                      </span>
                      {c.ch !== undefined && <span className="shrink-0 tabular-nums text-muted">{c.ch} CH</span>}
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </div>
        </Container>
      </section>

      {/* Clinical + careers */}
      <section className="py-24">
        <Container className="grid gap-6 lg:grid-cols-2">
          <Reveal className="rounded-[2rem] bg-teal-700 p-10 text-white">
            <Hospital className="h-8 w-8 text-white/80" aria-hidden />
            <Eyebrow light>Clinical training</Eyebrow>
            <h2 className="mt-3 text-3xl font-bold">Learn on the ward, not just in the lecture hall</h2>
            <p className="mt-4 text-lg leading-relaxed text-teal-50/90">{p.clinical}</p>
          </Reveal>
          <Reveal delay={120} className="rounded-[2rem] border border-line p-10">
            <Briefcase className="h-8 w-8 text-teal-700" aria-hidden />
            <Eyebrow>Careers</Eyebrow>
            <h2 className="mt-3 text-3xl font-bold text-navy-900">Where {p.short} graduates work</h2>
            <ul className="mt-6 grid grid-cols-2 gap-3">
              {p.careers.map((c) => (
                <li key={c} className="rounded-2xl bg-paper px-4 py-3 text-sm font-medium text-navy-900">
                  {c}
                </li>
              ))}
            </ul>
          </Reveal>
        </Container>
      </section>

      {/* Fee & seats */}
      <section className="pb-8">
        <Container>
          <div className="flex flex-col items-start justify-between gap-6 rounded-[2rem] border border-dashed border-teal-600/40 bg-teal-50 p-8 sm:flex-row sm:items-center sm:p-10">
            <div>
              <h2 className="text-2xl font-bold text-navy-900">Fee structure &amp; seats</h2>
              {/* TODO(settings): show fee per program and seat count from settings */}
              <p className="mt-2 max-w-xl text-muted">
                The {site.session} fee schedule and seat availability are shared on sign-up and in your admission portal. Need
                it now? Call {site.admissionPhones[0]}.
              </p>
            </div>
            <ButtonLink href={`/apply?program=${p.code}`} variant="primary" arrow>
              Apply for {p.short}
            </ButtonLink>
          </div>
        </Container>
      </section>

      <FaqSection items={programFaqs} />
      <CtaBand title={`Ready to start your ${p.short} journey?`} />
    </>
  );
}
