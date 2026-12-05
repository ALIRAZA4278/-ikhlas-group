import type { Metadata } from "next";
import { CtaBand, PageHero } from "@/components/Blocks";
import { PersonCard } from "@/components/PersonCard";
import { Container, SectionHeading } from "@/components/ui";
import { board, management } from "@/lib/site";

export const metadata: Metadata = {
  title: "Management",
  description: "Board of Directors and management team of IKHLAS Group of Colleges, Karachi.",
  alternates: { canonical: "/management" },
};

export default function ManagementPage() {
  return (
    <>
      <PageHero
        eyebrow="Leadership"
        title="The people behind IKHLAS"
        intro="Our board and management team set the direction, standards and student experience across every institute in the group."
      />
      <section className="py-20">
        <Container>
          <SectionHeading eyebrow="Board of Directors" title="Governance" />
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {board.map((p) => (
              <PersonCard key={`b-${p.name}`} person={p} />
            ))}
          </div>
        </Container>
      </section>
      <section className="bg-paper py-20">
        <Container>
          <SectionHeading eyebrow="Management team" title="Running the campus day to day" />
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {management.map((p) => (
              <PersonCard key={`m-${p.name}`} person={p} />
            ))}
          </div>
        </Container>
      </section>
      <CtaBand />
    </>
  );
}
