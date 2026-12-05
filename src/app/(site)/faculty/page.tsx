import type { Metadata } from "next";
import { CtaBand, PageHero } from "@/components/Blocks";
import { Container } from "@/components/ui";
import { faculty } from "@/lib/site";
import { FacultyGrid } from "./FacultyGrid";

export const metadata: Metadata = {
  title: "Faculty",
  description: "Meet the physiotherapists, physicians and educators who teach at IKHLAS Group of Colleges, Karachi.",
  alternates: { canonical: "/faculty" },
};

export default function FacultyPage() {
  return (
    <>
      <PageHero
        eyebrow="Faculty"
        title="Learn from people who practise"
        intro="Physical therapists, physicians and subject specialists who bring current clinical experience into every class."
      />
      <section className="py-20">
        <Container>
          <FacultyGrid people={faculty} />
        </Container>
      </section>
      <CtaBand />
    </>
  );
}
