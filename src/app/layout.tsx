import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import { MetaPixel } from "@/components/MetaPixel";
import { site } from "@/lib/site";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"], weight: ["500", "600", "700", "800"] });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: "IKHLAS Group of Colleges | DPT & BS Nursing in Karachi",
    template: "%s | IKHLAS Group of Colleges",
  },
  description:
    "Study Doctor of Physical Therapy (DPT) or BS Nursing in Karachi. Affiliated with JSMU, LUMHS and PPTA; recognised by HEC and PNC. Admissions open for Session 2026–27.",
  openGraph: {
    type: "website",
    siteName: site.name,
    locale: "en_PK",
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#0b2545",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${jakarta.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {children}
        <MetaPixel />
      </body>
    </html>
  );
}
