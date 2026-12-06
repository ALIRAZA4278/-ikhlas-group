import type { Metadata } from "next";
import Image from "next/image";
import { CtaBand, PageHero } from "@/components/Blocks";
import { Reveal } from "@/components/Reveal";
import { Container, SectionHeading } from "@/components/ui";
import { LOCAL, campusGallery, eventGallery, events, labs } from "@/lib/site";

export const metadata: Metadata = {
  title: "Campus Life & Events",
  description: "Tour the IKHLAS campus labs and library, and see student life, workshops and community events.",
  alternates: { canonical: "/campus-life" },
};

export default function CampusLifePage() {
  return (
    <>
      <PageHero
        eyebrow="Campus life"
        title="A campus built for hands-on learning"
        intro="Labs for every core science, a central library, a gym and a community that celebrates together."
        image={LOCAL("/campus/building-2.jpg")}
      />

      <section className="py-24">
        <Container>
          <SectionHeading eyebrow="Campus tour" title="Labs & learning spaces" />
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {labs.map((l, i) => (
              <Reveal key={l.name} delay={(i % 4) * 70} className="group relative aspect-[4/5] overflow-hidden rounded-3xl">
                <Image src={l.img} alt={l.name} fill sizes="(min-width:1024px) 25vw, 50vw" className="object-cover transition duration-700 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-navy-950/85 via-navy-950/10" />
                <h3 className="absolute bottom-5 left-5 right-5 font-display text-lg font-bold text-white">{l.name}</h3>
              </Reveal>
            ))}
          </div>
          {/* TODO(client): campus tour video URL */}

          <h3 className="mt-20 font-display text-2xl font-bold text-navy-900">Around the campus</h3>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
            {campusGallery.map((g, i) => (
              <Reveal key={g.img} delay={(i % 5) * 50} className="group relative aspect-[4/3] overflow-hidden rounded-2xl">
                <Image src={g.img} alt={g.alt} fill sizes="(min-width:1024px) 20vw, 50vw" className="object-cover transition duration-700 group-hover:scale-105" />
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      <section className="bg-paper py-24">
        <Container>
          <SectionHeading eyebrow="Events" title="Celebrations, workshops & community work" />
          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((e, i) => (
              <Reveal key={e.title} delay={(i % 3) * 80}>
                <article className="group overflow-hidden rounded-3xl border border-line bg-white">
                  <div className="relative aspect-[16/10] overflow-hidden">
                    <Image src={e.img} alt="" fill sizes="(min-width:1024px) 33vw, 50vw" className="object-cover transition duration-700 group-hover:scale-105" />
                  </div>
                  <div className="p-6">
                    <span className="rounded-full bg-teal-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-teal-700">{e.tag}</span>
                    <h3 className="mt-3 text-lg font-bold leading-snug text-navy-900">{e.title}</h3>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>

          <h3 className="mt-20 font-display text-2xl font-bold text-navy-900">Moments from campus life</h3>
          <div className="mt-6 grid auto-rows-[160px] grid-cols-2 gap-3 sm:auto-rows-[200px] sm:gap-4 lg:grid-cols-4">
            {eventGallery.map((g, i) => (
              <Reveal
                key={g.img}
                delay={(i % 4) * 60}
                className={`group relative overflow-hidden rounded-2xl ${g.tall ? "row-span-2" : ""}`}
              >
                <Image src={g.img} alt={g.alt} fill sizes="(min-width:1024px) 25vw, 50vw" className="object-cover transition duration-700 group-hover:scale-105" />
              </Reveal>
            ))}
          </div>
        </Container>
      </section>
      <CtaBand />
    </>
  );
}
