import type { Metadata } from "next";
import Image from "next/image";
import { Compass, Target } from "lucide-react";
import { AffiliationStrip } from "@/components/Chrome";
import { CtaBand, PageHero } from "@/components/Blocks";
import { Reveal } from "@/components/Reveal";
import { Container, Eyebrow, SectionHeading } from "@/components/ui";
import { LOCAL, affiliations, coreValues, facilities, site } from "@/lib/site";

export const metadata: Metadata = {
  title: "About Us",
  description:
    "IKHLAS Group of Colleges educates physical therapists and nurses in Karachi through KIPRS and the Ikhlas Institute of Nursing. Our vision, mission, values and recognitions.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <>
      <PageHero
        eyebrow="About IKHLAS"
        title="Educating healthcare professionals with skill and heart."
        intro="IKHLAS Group of Colleges brings together the Karachi Institute of Physiotherapy & Rehabilitation Sciences (KIPRS) and the Ikhlas Institute of Nursing on one campus in Gulshan-e-Iqbal, Karachi."
        image={LOCAL("/campus/admission-office.jpg")}
      />

      <section className="py-24">
        <Container className="grid gap-14 lg:grid-cols-2 lg:items-center">
          <div>
            <SectionHeading
              eyebrow="Who we are"
              title="A healthcare college focused on practice-ready graduates"
            />
            <div className="mt-6 space-y-4 text-lg leading-relaxed text-muted">
              <p>
                Established in 2019 under IKHLAS Education (Pvt) Ltd, KIPRS was founded to meet Pakistan&apos;s growing
                demand for qualified physical therapists. The Ikhlas Institute of Nursing followed, preparing nurses for the
                Pakistan Nursing Council licensure and a career as Registered Nurses.
              </p>
              <p>
                Our students learn in dedicated science and skills labs, train in clinical settings under supervision, and
                graduate ready to care for patients with competence and compassion.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="relative col-span-2 aspect-[16/9] overflow-hidden rounded-[2rem]">
              <Image src={LOCAL("/campus/building.jpg")} alt="IKHLAS campus" fill sizes="(min-width:1024px) 45vw, 100vw" className="object-cover" />
            </div>
            <div className="relative aspect-square overflow-hidden rounded-3xl">
              <Image src={LOCAL("/campus/anatomy-lab-2.jpg")} alt="Anatomy lab" fill sizes="25vw" className="object-cover" />
            </div>
            <div className="relative aspect-square overflow-hidden rounded-3xl">
              <Image src={LOCAL("/campus/library-2.jpg")} alt="Central library" fill sizes="25vw" className="object-cover" />
            </div>
          </div>
        </Container>
      </section>

      <section className="bg-paper py-24">
        <Container className="grid gap-6 md:grid-cols-2">
          <Reveal className="rounded-[2rem] bg-navy-900 p-10 text-white">
            <Compass className="h-8 w-8 text-accent" aria-hidden />
            <h2 className="mt-6 text-2xl font-bold">Our vision</h2>
            <p className="mt-4 text-lg leading-relaxed text-slate-300">
              To be recognised across the region as an outstanding institute for healthcare education, starting with
              physical therapy.
            </p>
          </Reveal>
          <Reveal delay={120} className="rounded-[2rem] border border-line bg-white p-10">
            <Target className="h-8 w-8 text-teal-700" aria-hidden />
            <h2 className="mt-6 text-2xl font-bold text-navy-900">Our mission</h2>
            <p className="mt-4 text-lg leading-relaxed text-muted">
              To empower students with comprehensive knowledge, skills and ethical values — and to advance healthcare through
              excellence in teaching, research, community service and collaboration.
            </p>
          </Reveal>
        </Container>
      </section>

      <section className="py-24">
        <Container>
          <SectionHeading center eyebrow="Core values" title="What we stand for" />
          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {coreValues.map((v, i) => (
              <Reveal key={v.title} delay={i * 60} className="rounded-3xl border border-line p-7 transition hover:border-teal-600">
                <span className="font-display text-sm font-bold text-teal-700">0{i + 1}</span>
                <h3 className="mt-3 text-xl font-bold text-navy-900">{v.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{v.text}</p>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      <section id="chairman" className="scroll-mt-24 bg-navy-900 py-24 text-white">
        <Container className="grid items-center gap-12 lg:grid-cols-[0.7fr_1.3fr]">
          <div className="relative mx-auto aspect-[4/5] w-full max-w-sm overflow-hidden rounded-[2rem] bg-white/5">
            <Image src={LOCAL("/faculty/ghulam-mustafa-butt.jpg")} alt="Dr Ghulam Mustafa" fill sizes="384px" className="object-cover object-top" />
          </div>
          <div>
            <Eyebrow light>Founder&apos;s message</Eyebrow>
            {/* TODO(client): paste the full, exact Chairman's message here. */}
            <div className="mt-6 space-y-5 text-lg leading-relaxed text-slate-300">
              <p>
                At IKHLAS, our aim is to develop healthcare professionals who combine compassion, excellence and a commitment
                to lifelong learning.
              </p>
              <p>
                We want every graduate to carry a deep sense of service, a passion for knowledge, and a sense of duty to their
                patients, their colleagues and their community. This institution is about more than careers — it is about
                shaping the future of healthcare.
              </p>
            </div>
            <p className="mt-8 font-display text-xl font-bold text-white">Dr Ghulam Mustafa</p>
            <p className="text-sm text-slate-400">Founder, Ikhlas Education (Pvt) Ltd &amp; CEO, Team Mustafa</p>
          </div>
        </Container>
      </section>

      <section className="py-24">
        <Container>
          <SectionHeading
            eyebrow="Affiliations & recognitions"
            title="Degrees that are recognised where it matters"
            intro="Our programs are affiliated with leading medical universities and recognised by Pakistan's regulatory bodies."
          />
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {affiliations.map((a) => (
              <div key={a.short} className="rounded-3xl border border-line bg-white p-6">
                <span className={`text-[11px] font-bold uppercase tracking-wider ${a.kind === "Affiliated" ? "text-teal-700" : "text-accent-600"}`}>
                  {a.kind}
                </span>
                <div className="mt-2 flex items-center gap-3">
                  {a.logo && <Image src={a.logo} alt="" width={48} height={48} className="h-12 w-12 object-contain" />}
                  <p className="font-display text-2xl font-extrabold text-navy-900">{a.short}</p>
                </div>
                <p className="mt-1 text-sm text-muted">{a.name}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <AffiliationStrip dark />

      <section className="py-24">
        <Container className="grid gap-12 lg:grid-cols-2">
          <div>
            <SectionHeading eyebrow="Facilities" title="Everything you need on one campus" />
            <ul className="mt-8 grid grid-cols-2 gap-3">
              {facilities.map((f) => (
                <li key={f} className="flex items-center gap-3 rounded-2xl bg-paper px-4 py-3 text-sm font-medium text-navy-900">
                  <span className="h-2 w-2 rounded-full bg-teal-600" />
                  {f}
                </li>
              ))}
            </ul>
            <p className="mt-8 text-muted">
              {site.address.line1}, {site.address.line2}
            </p>
          </div>
          <div className="overflow-hidden rounded-[2rem] border border-line">
            <iframe
              title="IKHLAS campus location map"
              src={site.mapEmbed}
              className="h-full min-h-[360px] w-full"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
        </Container>
      </section>

      <CtaBand />
    </>
  );
}
