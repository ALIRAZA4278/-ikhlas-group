import type { Metadata } from "next";
import { Container } from "@/components/ui";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = {
  title: "Applicant Login",
  robots: { index: false },
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const rawNext = typeof sp.next === "string" ? sp.next : "/portal";
  const next = rawNext.startsWith("/portal") ? rawNext : "/portal";
  const mode = sp.mode === "reset" || sp.reset ? "reset" : sp.mode === "link" ? "link" : "password";

  return (
    <section className="grain bg-navy-900 py-16 sm:py-24">
      <Container className="max-w-md">
        <div className="rounded-[2rem] bg-white p-8 shadow-2xl sm:p-10">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-700">Admission portal</p>
          <LoginForm next={next} initialMode={mode} linkError={sp.error === "link"} />
        </div>
      </Container>
    </section>
  );
}
