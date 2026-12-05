import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CtaBand, PageHero } from "@/components/Blocks";
import { Container } from "@/components/ui";
import { programs } from "@/lib/site";

export const metadata: Metadata = {
  title: "Programs",
  description: "Doctor of Physical Therapy (5 years) and BS Nursing (4 years + internship) at IKHLAS Group of Colleges, Karachi.",
  alternates: { canonical: "/programs" },
};

export default function ProgramsPage() {
  return (
    <>
      <PageHero
        eyebrow="Programs"
        title="Choose your path in healthcare"
        intro="Two professional degrees, each built around supervised clinical practice and recognised by Pakistan's regulators."
      />
      <section className="py-24">
        <Container className="space-y-8">
          {programs.map((p) => (
            <Link
              key={p.slug}
              href={`/programs/${p.slug}`}
              className="group grid overflow-hidden rounded-[2rem] border border-line bg-white transition hover:shadow-2xl hover:shadow-navy-900/10 md:grid-cols-[1fr_1.3fr]"
            >
              <div className="relative min-h-64">
                <Image src={p.hero} alt="" fill sizes="(min-width:768px) 40vw, 100vw" className="object-cover transition duration-700 group-hover:scale-105" />
              </div>
              <div className="p-8 sm:p-12">
                <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">{p.institute}</p>
                <h2 className="mt-3 text-3xl font-bold text-navy-900">{p.name}</h2>
                <p className="mt-4 text-lg leading-relaxed text-muted">{p.summary}</p>
                <div className="mt-6 flex flex-wrap gap-2">
                  {p.facts.map((f) => (
                    <span key={f.label} className="rounded-full bg-paper px-3 py-1.5 text-xs font-semibold text-navy-900">
                      {f.label}: {f.value}
                    </span>
                  ))}
                </div>
                <span className="mt-8 inline-flex items-center gap-2 font-semibold text-teal-700">
                  Explore {p.short} <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" aria-hidden />
                </span>
              </div>
            </Link>
          ))}
        </Container>
      </section>
      <CtaBand />
    </>
  );
}
