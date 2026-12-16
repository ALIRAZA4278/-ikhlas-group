import type { Metadata } from "next";
import { Container } from "@/components/ui";
import { SignupSuccess } from "./SignupSuccess";

// Separate URL after a successful Apply Now sign-up, so Meta / Google can count it as a conversion.
export const metadata: Metadata = {
  title: "Registration complete",
  robots: { index: false, follow: false },
};

export default function ApplyThankYouPage() {
  return (
    <section className="grain relative bg-navy-900 py-12 sm:py-16">
      <Container>
        <div className="mx-auto max-w-2xl rounded-[2rem] bg-white p-7 shadow-2xl sm:p-10">
          <SignupSuccess />
        </div>
      </Container>
    </section>
  );
}
