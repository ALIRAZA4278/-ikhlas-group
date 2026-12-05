import Image from "next/image";
import { ChevronDown, Phone } from "lucide-react";
import type { ReactNode } from "react";
import { admissionSteps, faqs as defaultFaqs, site } from "@/lib/site";
import { ButtonLink, Container, Eyebrow, SectionHeading } from "./ui";
import { Reveal } from "./Reveal";

export function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />;
}

export function PageHero({
  eyebrow,
  title,
  intro,
  image,
  children,
}: {
  eyebrow: string;
  title: ReactNode;
  intro?: ReactNode;
  image?: string;
  children?: ReactNode;
}) {
  return (
    <section className="relative overflow-hidden bg-navy-900 text-white">
      {image && (
        <Image src={image} alt="" fill priority sizes="100vw" className="object-cover opacity-25" />
      )}
      <div className="grain absolute inset-0" />
      <div className="absolute inset-0 bg-gradient-to-r from-navy-950/90 via-navy-900/70 to-navy-900/30" />
      <Container className="relative py-20 sm:py-28">
        <Eyebrow light>{eyebrow}</Eyebrow>
        <h1 className="mt-4 max-w-3xl text-4xl font-extrabold leading-[1.05] sm:text-5xl lg:text-6xl">{title}</h1>
        {intro && <p className="mt-6 max-w-2xl text-lg leading-relaxed text-slate-300">{intro}</p>}
        {children && <div className="mt-8">{children}</div>}
      </Container>
    </section>
  );
}

export function Steps({ compact = false }: { compact?: boolean }) {
  return (
    <ol className={`grid gap-4 ${compact ? "" : "sm:grid-cols-2 lg:grid-cols-5"}`}>
      {admissionSteps.map((s, i) => (
        <Reveal as="li" key={s.title} delay={i * 80} className="relative rounded-2xl border border-line bg-white p-6">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-navy-900 font-display text-sm font-bold text-white">
            {i + 1}
          </span>
          <h3 className="mt-4 text-lg font-bold text-navy-900">{s.title}</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted">{s.text}</p>
        </Reveal>
      ))}
    </ol>
  );
}

export function Faqs({ items = defaultFaqs }: { items?: { q: string; a: string }[] }) {
  return (
    <div className="divide-y divide-line rounded-3xl border border-line bg-white">
      {items.map((f) => (
        <details key={f.q} className="group px-6 py-5 sm:px-8">
          <summary className="flex cursor-pointer items-center justify-between gap-6 text-left font-semibold text-navy-900">
            {f.q}
            <ChevronDown className="chev h-5 w-5 shrink-0 text-teal-700 transition" aria-hidden />
          </summary>
          <p className="mt-3 leading-relaxed text-muted">{f.a}</p>
        </details>
      ))}
    </div>
  );
}

export function FaqSection({ items = defaultFaqs }: { items?: { q: string; a: string }[] }) {
  return (
    <section className="bg-paper py-24">
      <Container className="grid gap-12 lg:grid-cols-[1fr_1.6fr]">
        <SectionHeading
          eyebrow="FAQs"
          title="Questions students ask us most"
          intro={
            <>
              Can&apos;t find your answer? Call admissions on{" "}
              <a href={site.phoneHref} className="font-semibold text-teal-700">{site.phone}</a> or message us on WhatsApp.
            </>
          }
        />
        <Faqs items={items} />
      </Container>
    </section>
  );
}

export function CtaBand({
  title = "Your healthcare career starts with one form.",
  text = "Sign up in under a minute, then complete your application at your own pace in the admission portal.",
}: {
  title?: string;
  text?: string;
}) {
  return (
    <section className="py-20">
      <Container>
        <div className="grain relative overflow-hidden rounded-[2rem] bg-navy-900 px-8 py-14 text-white sm:px-14">
          <div className="relative grid items-center gap-8 lg:grid-cols-[1.5fr_1fr]">
            <div>
              <h2 className="text-3xl font-extrabold leading-tight sm:text-4xl">{title}</h2>
              <p className="mt-4 max-w-xl text-lg text-slate-300">{text}</p>
            </div>
            <div className="flex flex-wrap gap-3 lg:justify-end">
              <ButtonLink href="/apply" variant="accent" arrow>
                Apply now
              </ButtonLink>
              <ButtonLink href={site.phoneHref} variant="outline-light">
                <Phone className="h-4 w-4" aria-hidden /> {site.phone}
              </ButtonLink>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
