import type { Metadata } from "next";
import { PageHero } from "@/components/Blocks";
import { Container } from "@/components/ui";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy Policy", alternates: { canonical: "/privacy" } };

// TODO(client): have IKHLAS review and approve this policy before launch.
export default function PrivacyPage() {
  return (
    <>
      <PageHero eyebrow="Privacy" title="Privacy policy" />
      <section className="py-16">
        <Container className="max-w-3xl space-y-6 text-lg leading-relaxed text-muted">
          <p>
            {site.name} collects the information you give us when you sign up, complete your admission form or contact us —
            such as your name, contact details, academic records, documents and payment receipts.
          </p>
          <p>
            We use it only to process your application, contact you about admission, verify your documents and payments, and
            improve our admission process. Your documents are stored privately and are visible only to authorised admission staff.
          </p>
          <p>
            We do not sell your information. We may record which advert or website brought you to us so we can understand which
            channels work best.
          </p>
          <p>
            To update or delete your information, email <a className="font-semibold text-teal-700" href={`mailto:${site.admissionEmail}`}>{site.admissionEmail}</a>.
          </p>
        </Container>
      </section>
    </>
  );
}
