import Image from "next/image";
import Link from "next/link";
import { Mail, MapPin, Phone, Clock, Megaphone } from "lucide-react";
import { affiliations, programs, site } from "@/lib/site";
import { Container } from "./ui";

export function AnnouncementBar() {
  return (
    <div className="bg-navy-950 text-white">
      <Container className="flex h-10 items-center justify-center gap-2 text-xs sm:text-sm">
        <Megaphone className="h-4 w-4 shrink-0 text-accent" aria-hidden />
        <p className="truncate">
          <span className="font-semibold">Admissions open — Session {site.session}</span>
          <span className="hidden sm:inline"> · DPT &amp; BS Nursing · Last date: {site.deadline}</span>
        </p>
        <Link href="/apply" className="ml-2 shrink-0 font-semibold text-accent underline-offset-4 hover:underline">
          Apply →
        </Link>
      </Container>
    </div>
  );
}

function WhatsAppIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M17.47 14.38c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.65.07-.3-.15-1.25-.46-2.38-1.47-.88-.79-1.47-1.76-1.65-2.06-.17-.3-.02-.46.13-.61.14-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.22 1.36.19 1.87.12.57-.09 1.75-.72 2-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35zM12.04 21.5h-.01a9.4 9.4 0 0 1-4.8-1.31l-.34-.2-3.57.93.95-3.48-.22-.36a9.43 9.43 0 1 1 7.99 4.42zm8.02-17.45A11.27 11.27 0 0 0 12.04.75C5.8.75.72 5.83.72 12.07c0 2 .52 3.94 1.51 5.65L.62 23.25l5.66-1.48a11.3 11.3 0 0 0 5.75 1.47h.01c6.24 0 11.32-5.08 11.32-11.32 0-3.02-1.18-5.87-3.3-8z" />
    </svg>
  );
}

export function WhatsAppFab() {
  return (
    <a
      href={`https://wa.me/${site.whatsapp}?text=${encodeURIComponent("Hi, I'd like to know more about admissions at IKHLAS.")}`}
      target="_blank"
      rel="noopener noreferrer"
      className="fixed bottom-5 right-5 z-50 inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-xl shadow-green-900/20 transition hover:scale-105"
      aria-label="Chat with admissions on WhatsApp"
    >
      <WhatsAppIcon className="h-7 w-7" />
    </a>
  );
}

export function AffiliationStrip({ dark = false }: { dark?: boolean }) {
  const items = [...affiliations, ...affiliations];
  return (
    <div className={`marquee relative overflow-hidden py-6 ${dark ? "bg-navy-900" : "bg-paper"}`}>
      <div
        className={`pointer-events-none absolute inset-y-0 left-0 z-10 w-24 bg-gradient-to-r ${dark ? "from-navy-900" : "from-paper"} to-transparent`}
      />
      <div
        className={`pointer-events-none absolute inset-y-0 right-0 z-10 w-24 bg-gradient-to-l ${dark ? "from-navy-900" : "from-paper"} to-transparent`}
      />
      <ul className="marquee-track flex w-max gap-4" aria-label="Affiliations and recognitions">
        {items.map((a, i) => (
          <li
            key={`${a.short}-${i}`}
            aria-hidden={i >= affiliations.length}
            className={`flex items-center gap-3 rounded-2xl border px-5 py-3 ${
              dark ? "border-white/10 bg-white/5" : "border-line bg-white"
            }`}
          >
            {a.logo ? (
              <span className="flex h-10 w-14 items-center justify-center rounded-xl bg-white p-1">
                <Image src={a.logo} alt={a.short} width={40} height={40} className="h-8 w-auto object-contain" />
              </span>
            ) : (
              <span
                className={`flex h-10 w-14 items-center justify-center rounded-xl font-display text-sm font-extrabold ${
                  dark ? "bg-white/10 text-white" : "bg-teal-50 text-teal-700"
                }`}
              >
                {a.short}
              </span>
            )}
            <span className="leading-tight">
              <span className={`block text-[11px] font-semibold uppercase tracking-wider ${dark ? "text-accent" : "text-teal-700"}`}>
                {a.kind}
              </span>
              <span className={`block whitespace-nowrap text-sm font-medium ${dark ? "text-slate-200" : "text-slate-700"}`}>
                {a.name}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Footer() {
  return (
    <footer className="bg-navy-950 text-slate-300">
      <Container className="grid gap-12 py-16 md:grid-cols-2 lg:grid-cols-4">
        <div>
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white p-1">
              <Image src={site.logo} alt="" width={44} height={44} className="h-10 w-10 object-contain" />
            </span>
            <span className="font-display text-lg font-bold text-white">{site.name}</span>
          </div>
          <p className="mt-5 text-sm leading-relaxed text-slate-400">
            Educating compassionate, skilled healthcare professionals in Karachi — through physical therapy and nursing
            programs built around real clinical practice.
          </p>
          <div className="mt-6 flex gap-3">
            <a href={site.social.facebook} target="_blank" rel="noopener noreferrer" className="rounded-full border border-white/15 px-4 py-2 text-xs font-semibold hover:bg-white/10">
              Facebook
            </a>
            <a href={site.social.instagram} target="_blank" rel="noopener noreferrer" className="rounded-full border border-white/15 px-4 py-2 text-xs font-semibold hover:bg-white/10">
              Instagram
            </a>
          </div>
        </div>

        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-white">Programs</h3>
          <ul className="mt-5 space-y-3 text-sm">
            {programs.map((p) => (
              <li key={p.slug}>
                <Link href={`/programs/${p.slug}`} className="hover:text-white">
                  {p.name}
                </Link>
              </li>
            ))}
            <li><Link href="/admissions" className="hover:text-white">Admission process</Link></li>
            <li><Link href="/admissions#policy" className="hover:text-white">Admission policy</Link></li>
            <li><Link href="/apply" className="font-semibold text-accent hover:text-white">Apply now</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-white">Institution</h3>
          <ul className="mt-5 space-y-3 text-sm">
            <li><Link href="/about" className="hover:text-white">About IKHLAS</Link></li>
            <li><Link href="/faculty" className="hover:text-white">Faculty</Link></li>
            <li><Link href="/management" className="hover:text-white">Management</Link></li>
            <li><Link href="/campus-life" className="hover:text-white">Campus life &amp; events</Link></li>
            <li><Link href="/contact" className="hover:text-white">Contact</Link></li>
            <li><Link href="/login" className="hover:text-white">Applicant login</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-white">Get in touch</h3>
          <ul className="mt-5 space-y-4 text-sm">
            <li className="flex gap-3">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
              <span>{site.address.line1}, {site.address.line2}</span>
            </li>
            <li className="flex gap-3">
              <Phone className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
              <span>
                <a href={site.phoneHref} className="hover:text-white">{site.phone}</a>
                <br />
                Admissions: {site.admissionPhones.join(" · ")}
              </span>
            </li>
            <li className="flex gap-3">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
              <a href={`mailto:${site.admissionEmail}`} className="hover:text-white">{site.admissionEmail}</a>
            </li>
            <li className="flex gap-3">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
              <span>{site.hours}</span>
            </li>
          </ul>
        </div>
      </Container>
      <div className="border-t border-white/10">
        <Container className="flex flex-col items-center justify-between gap-3 py-6 text-xs text-slate-500 sm:flex-row">
          <p>© {new Date().getFullYear()} {site.name}. All rights reserved.</p>
          <p className="flex gap-5">
            <Link href="/privacy" className="hover:text-white">Privacy policy</Link>
            <Link href="/admissions#policy" className="hover:text-white">Admission policy</Link>
          </p>
        </Container>
      </div>
    </footer>
  );
}
