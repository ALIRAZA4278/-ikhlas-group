import type { Metadata } from "next";
import { Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { PageHero } from "@/components/Blocks";
import { Container } from "@/components/ui";
import { site } from "@/lib/site";
import { ContactForm } from "./ContactForm";

export const metadata: Metadata = {
  title: "Contact Us",
  description: "Visit, call or WhatsApp IKHLAS Group of Colleges in Gulshan-e-Iqbal, Karachi. Admission office hours, phone and email.",
  alternates: { canonical: "/contact" },
};

const cards = [
  { icon: Phone, title: "Call admissions", lines: [site.phone, ...site.admissionPhones], href: site.phoneHref },
  { icon: MessageCircle, title: "WhatsApp", lines: [site.phone, "Quick replies during office hours"], href: `https://wa.me/${site.whatsapp}` },
  { icon: Mail, title: "Email", lines: [site.admissionEmail, site.email], href: `mailto:${site.admissionEmail}` },
  { icon: Clock, title: "Office hours", lines: [site.hours] },
];

export default function ContactPage() {
  return (
    <>
      <PageHero eyebrow="Contact" title="We're here to help you apply" intro="Questions about programs, eligibility or the portal? Reach the admission office any way you like." />
      <section className="py-20">
        <Container>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {cards.map((c) => {
              const inner = (
                <>
                  <c.icon className="h-6 w-6 text-teal-700" aria-hidden />
                  <h2 className="mt-4 font-bold text-navy-900">{c.title}</h2>
                  {c.lines.map((l) => (
                    <p key={l} className="mt-1 text-sm text-muted">{l}</p>
                  ))}
                </>
              );
              return c.href ? (
                <a key={c.title} href={c.href} className="rounded-3xl border border-line p-6 transition hover:border-teal-600" target={c.href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer">
                  {inner}
                </a>
              ) : (
                <div key={c.title} className="rounded-3xl border border-line p-6">{inner}</div>
              );
            })}
          </div>

          <div className="mt-12 grid gap-8 lg:grid-cols-2">
            <div className="rounded-[2rem] border border-line bg-paper p-8 sm:p-10">
              <h2 className="text-2xl font-bold text-navy-900">Send us a message</h2>
              <p className="mt-2 text-muted">We usually reply within one working day.</p>
              <ContactForm />
            </div>
            <div className="flex flex-col overflow-hidden rounded-[2rem] border border-line">
              <iframe title="IKHLAS campus on Google Maps" src={site.mapEmbed} className="min-h-[360px] w-full flex-1" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
              <div className="flex gap-3 p-6">
                <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" aria-hidden />
                <p className="text-sm text-slate-700">{site.address.line1}, {site.address.line2}</p>
              </div>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}
