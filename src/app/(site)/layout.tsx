import { AnnouncementBar, Footer, WhatsAppFab } from "@/components/Chrome";
import { Header } from "@/components/Header";
import { UtmCapture } from "@/components/UtmCapture";
import { ChatWidget } from "@/components/ChatWidget";
import { JsonLd } from "@/components/Blocks";
import { affiliations, site } from "@/lib/site";

const orgLd = {
  "@context": "https://schema.org",
  "@type": "CollegeOrUniversity",
  name: site.name,
  url: site.url,
  logo: site.logo,
  email: site.email,
  telephone: "+92 345 9599914",
  address: {
    "@type": "PostalAddress",
    streetAddress: `${site.address.line1}, ${site.address.line2}`,
    addressLocality: "Karachi",
    addressRegion: "Sindh",
    addressCountry: "PK",
  },
  sameAs: [site.social.facebook, site.social.instagram],
  memberOf: affiliations.filter((a) => a.kind === "Affiliated").map((a) => ({ "@type": "Organization", name: a.name })),
};

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-white focus:px-4 focus:py-2">
        Skip to content
      </a>
      <AnnouncementBar />
      <Header />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer />
      <WhatsAppFab />
      {/* AI admissions chat: shown only once ANTHROPIC_API_KEY is set on the server. */}
      {process.env.ANTHROPIC_API_KEY ? <ChatWidget /> : null}
      <UtmCapture />
      <JsonLd data={orgLd} />
    </>
  );
}
