import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, BadgeCheck, HeartPulse, Microscope, Stethoscope, Users } from "lucide-react";
import { AffiliationStrip } from "@/components/Chrome";
import { CtaBand, FaqSection, JsonLd, Steps } from "@/components/Blocks";
import { Reveal } from "@/components/Reveal";
import { ButtonLink, Container, Eyebrow, SectionHeading } from "@/components/ui";
import { LOCAL, events, faqs, labs, programs, site } from "@/lib/site";

const reasons = [
  {
    icon: Stethoscope,
    title: "Clinical from early on",
    text: "Supervised clinical practice in hospitals and rehab centres, not just classrooms — six rotations in DPT and a full-year nursing internship.",
  },
  {
    icon: BadgeCheck,
    title: "Affiliated & recognised",
    text: "Degrees affiliated with JSMU and LUMHS, and programs recognised by HEC and the Pakistan Nursing Council.",
  },
  {
    icon: Microscope,
    title: "Purpose-built labs",
    text: "Dedicated anatomy, physiology, kinesiology, medical physics and nursing skills labs, plus a gym and central library.",
  },
  {
    icon: Users,
    title: "Faculty who practise",
    text: "Learn from physiotherapists, physicians and educators who bring current clinical experience into every lecture.",
  },
];

export default function Home() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
        }}
      />

      {/* Hero */}
      <section className="relative overflow-hidden bg-navy-900 text-white">
        <div className="grain absolute inset-0" />
        <Container className="relative grid items-center gap-12 py-16 sm:py-20 lg:grid-cols-[1.1fr_1fr] lg:py-28">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-xs font-semibold text-teal-50">
              <span className="h-2 w-2 animate-pulse rounded-full bg-accent" />
              Admissions open · Session {site.session}
            </span>
            <h1 className="mt-6 text-4xl font-extrabold leading-[1.04] sm:text-6xl lg:text-[4.25rem]">
              Shaping the next generation of{" "}
              <span className="bg-gradient-to-r from-teal-300 to-emerald-200 bg-clip-text text-transparent">
                health leaders.
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-300">
              Become a Doctor of Physical Therapy or a Registered Nurse in Karachi — with real clinical training, recognised
              degrees and faculty who practise what they teach.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <ButtonLink href="/apply" variant="accent" arrow>
                Apply now
              </ButtonLink>
              <ButtonLink href="#programs" variant="outline-light">
                Explore programs
              </ButtonLink>
            </div>
            <dl className="mt-12 grid max-w-lg grid-cols-3 gap-6 border-t border-white/10 pt-8">
              {[
                ["2", "Degree programs"],
                ["7", "Affiliations & recognitions"],
                ["10+", "Labs & facilities"],
              ].map(([n, l]) => (
                <div key={l}>
                  <dt className="sr-only">{l}</dt>
                  <dd className="font-display text-3xl font-extrabold text-white">{n}</dd>
                  <dd className="mt-1 text-xs leading-snug text-slate-400">{l}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative mx-auto w-full max-w-lg lg:max-w-none">
            <div className="relative aspect-[4/5] overflow-hidden rounded-[2rem] ring-1 ring-white/10">
              <Image src={LOCAL("/campus/building-portrait.jpg")} alt="IKHLAS campus in Gulshan-e-Iqbal, Karachi" fill priority sizes="(min-width:1024px) 45vw, 90vw" className="object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-navy-950/70 via-transparent" />
            </div>
            <div className="absolute -left-4 bottom-10 hidden w-56 rounded-2xl bg-white p-4 text-navy-900 shadow-2xl sm:block lg:-left-10">
              <HeartPulse className="h-6 w-6 text-teal-700" aria-hidden />
              <p className="mt-2 font-display text-sm font-bold">Supervised clinical practice</p>
              <p className="mt-1 text-xs text-muted">Six hospital rotations across the DPT program</p>
            </div>
            <div className="absolute -right-3 top-8 hidden rounded-2xl bg-accent px-4 py-3 text-navy-950 shadow-2xl sm:block">
              <p className="text-[11px] font-semibold uppercase tracking-wider">Recognised by</p>
              <p className="font-display text-lg font-extrabold">HEC · PNC</p>
            </div>
          </div>
        </Container>
      </section>

      <AffiliationStrip />

      {/* Programs */}
      <section id="programs" className="scroll-mt-24 py-24">
        <Container>
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <SectionHeading
              eyebrow="Programs"
              title="Two programs. One goal: practice-ready graduates."
              intro="Choose the path that fits you — both open for Session 2026–27."
            />
            <ButtonLink href="/admissions" variant="ghost" arrow className="self-start md:self-auto">
              Eligibility & process
            </ButtonLink>
          </div>
          <div className="mt-12 grid gap-6 lg:grid-cols-2">
            {programs.map((p, i) => (
              <Reveal key={p.slug} delay={i * 120}>
                <article className="group relative flex h-full flex-col overflow-hidden rounded-[2rem] border border-line bg-white transition hover:-translate-y-1 hover:shadow-2xl hover:shadow-navy-900/10">
                  <div className="relative aspect-[16/9] overflow-hidden">
                    <Image src={p.hero} alt="" fill sizes="(min-width:1024px) 45vw, 100vw" className="object-cover transition duration-700 group-hover:scale-105" />
                    <div className={`absolute inset-0 bg-gradient-to-tr ${p.accent} opacity-60`} />
                    <span className="absolute left-6 top-6 rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-navy-900">
                      {p.duration}
                    </span>
                    <span className="absolute bottom-5 left-6 font-display text-5xl font-extrabold text-white/95">{p.short}</span>
                  </div>
                  <div className="flex flex-1 flex-col p-7 sm:p-8">
                    <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">{p.institute}</p>
                    <h3 className="mt-2 text-2xl font-bold text-navy-900">{p.name}</h3>
                    <p className="mt-3 leading-relaxed text-muted">{p.summary}</p>
                    <dl className="mt-6 grid grid-cols-3 gap-3 rounded-2xl bg-paper p-4 text-center">
                      {[
                        ["Semesters", p.semesters],
                        ["Credit hrs", p.creditHours],
                        ["Min. marks", p.code === "DPT" ? "60%" : "50%"],
                      ].map(([l, v]) => (
                        <div key={l as string}>
                          <dt className="text-[11px] font-medium uppercase tracking-wider text-muted">{l}</dt>
                          <dd className="font-display text-xl font-extrabold text-navy-900">{v}</dd>
                        </div>
                      ))}
                    </dl>
                    <div className="mt-auto flex flex-wrap gap-3 pt-7">
                      <ButtonLink href={`/programs/${p.slug}`} variant="primary" arrow>
                        Program details
                      </ButtonLink>
                      <ButtonLink href={`/apply?program=${p.code}`} variant="ghost">
                        Apply for {p.short}
                      </ButtonLink>
                    </div>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      {/* Why IKHLAS */}
      <section className="bg-paper py-24">
        <Container className="grid gap-14 lg:grid-cols-[1fr_1.3fr] lg:items-center">
          <div>
            <SectionHeading
              eyebrow="Why IKHLAS"
              title="Built for students who want to be good at the job, not just pass the exam."
            />
            <div className="relative mt-10 aspect-[4/3] overflow-hidden rounded-[2rem]">
              <Image src={LOCAL("/campus/physio-lab.jpg")} alt="Physiotherapy and kinesiology lab" fill sizes="(min-width:1024px) 40vw, 100vw" className="object-cover" />
            </div>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            {reasons.map((r, i) => (
              <Reveal key={r.title} delay={i * 90} className="rounded-3xl border border-line bg-white p-7">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
                  <r.icon className="h-6 w-6" aria-hidden />
                </span>
                <h3 className="mt-5 text-lg font-bold text-navy-900">{r.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{r.text}</p>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      {/* Process */}
      <section className="py-24">
        <Container>
          <SectionHeading
            center
            eyebrow="How admission works"
            title="Apply online in five simple steps"
            intro="No queues, no paper forms. Sign up once and track everything from your own admission portal."
          />
          <div className="mt-14">
            <Steps />
          </div>
          <div className="mt-10 flex justify-center gap-3">
            <ButtonLink href="/apply" variant="accent" arrow>
              Start your application
            </ButtonLink>
            <ButtonLink href="/login" variant="ghost">
              I already signed up
            </ButtonLink>
          </div>
        </Container>
      </section>

      {/* Campus */}
      <section className="bg-navy-900 py-24 text-white">
        <Container>
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <SectionHeading light eyebrow="Campus & labs" title="Where theory turns into skill" intro="Hands-on labs for every core science, steps from your classroom." />
            <ButtonLink href="/campus-life" variant="outline-light" arrow className="self-start md:self-auto">
              Take the campus tour
            </ButtonLink>
          </div>
          <div className="mt-12 grid auto-rows-[180px] grid-cols-2 gap-4 md:auto-rows-[220px] md:grid-cols-4">
            {labs.slice(0, 6).map((l, i) => (
              <Reveal
                key={l.name}
                delay={i * 60}
                className={`group relative overflow-hidden rounded-3xl ${i === 0 ? "col-span-2 row-span-2" : ""}`}
              >
                <Image src={l.img} alt={l.name} fill sizes="(min-width:768px) 25vw, 50vw" className="object-cover transition duration-700 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-navy-950/80 via-transparent" />
                <span className="absolute bottom-4 left-5 font-display text-sm font-bold sm:text-base">{l.name}</span>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      {/* Chairman */}
      <section className="py-24">
        <Container className="grid items-center gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <div className="relative mx-auto aspect-square w-full max-w-sm overflow-hidden rounded-[2rem] bg-teal-50">
            <Image src={LOCAL("/faculty/ghulam-mustafa-butt.jpg")} alt="Dr Ghulam Mustafa, Founder" fill sizes="384px" className="object-cover object-top" />
          </div>
          <figure>
            <Eyebrow>From the Founder</Eyebrow>
            {/* TODO(client): replace with an exact line from the Chairman's message */}
            <blockquote className="mt-5 font-display text-2xl font-semibold leading-snug text-navy-900 sm:text-3xl">
              More than careers — we are shaping compassionate professionals for the future of healthcare.
            </blockquote>
            <figcaption className="mt-6">
              <p className="font-bold text-navy-900">Dr Ghulam Mustafa</p>
              <p className="text-sm text-muted">Founder, Ikhlas Education (Pvt) Ltd &amp; CEO, Team Mustafa</p>
            </figcaption>
            <ButtonLink href="/about#chairman" variant="ghost" arrow className="mt-6 -ml-6">
              Read the full message
            </ButtonLink>
          </figure>
        </Container>
      </section>

      {/* Events */}
      <section className="pb-24">
        <Container>
          <div className="flex items-end justify-between gap-6">
            <SectionHeading eyebrow="Life at IKHLAS" title="More than lectures" />
            <Link href="/campus-life" className="hidden items-center gap-1 text-sm font-semibold text-teal-700 hover:underline sm:inline-flex">
              All events <ArrowUpRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {events.slice(0, 4).map((e, i) => (
              <Reveal key={e.title} delay={i * 80}>
                <article className="group">
                  <div className="relative aspect-[4/3] overflow-hidden rounded-3xl">
                    <Image src={e.img} alt="" fill sizes="(min-width:1024px) 25vw, 50vw" className="object-cover transition duration-700 group-hover:scale-105" />
                  </div>
                  <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-teal-700">{e.tag}</p>
                  <h3 className="mt-1 font-bold leading-snug text-navy-900">{e.title}</h3>
                </article>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      <FaqSection />
      <CtaBand />
    </>
  );
}
