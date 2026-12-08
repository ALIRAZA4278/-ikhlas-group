import type { Metadata } from "next";
import { CtaBand, PageHero } from "@/components/Blocks";
import { PersonCard } from "@/components/PersonCard";
import { Container, SectionHeading } from "@/components/ui";
import { management } from "@/lib/site";

export const metadata: Metadata = {
  title: "Management",
  description: "Management team of IKHLAS Group of Colleges, Karachi.",
  alternates: { canonical: "/management" },
};

export default function ManagementPage() {
  return (
    <>
      <PageHero
        eyebrow="Leadership"
        title="The people behind IKHLAS"
        intro="Our management team sets the direction, standards and student experience across every institute in the group."
      />
      <section className="py-20">
        <Container>
          <SectionHeading eyebrow="Management team" title="Leading IKHLAS Group of Colleges" />
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {management.map((p) => (
              <PersonCard key={p.name} person={p} />
            ))}
          </div>
        </Container>
      </section>
      <CtaBand />
    </>
  );
}
