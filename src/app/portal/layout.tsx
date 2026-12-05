import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { LogOut, MessageCircle } from "lucide-react";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: { default: "Admission Portal", template: "%s | IKHLAS Admission Portal" },
  robots: { index: false },
};

export default function PortalLayout({ children }: LayoutProps<"/portal">) {
  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <header className="border-b border-line bg-white print:hidden">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
          <Link href="/portal" className="flex items-center gap-3">
            <Image src={site.logo} alt="" width={36} height={36} className="h-9 w-9 object-contain" />
            <span className="leading-tight">
              <span className="block font-display text-sm font-extrabold text-navy-900">IKHLAS</span>
              <span className="block text-[11px] text-muted">Admission Portal</span>
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <a
              href={`https://wa.me/${site.whatsapp}`}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-navy-900 hover:bg-slate-100 sm:inline-flex"
            >
              <MessageCircle className="h-4 w-4 text-[#25D366]" aria-hidden /> Help
            </a>
            <form action="/auth/signout" method="post">
              <button className="inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-sm font-semibold text-navy-900 hover:bg-slate-50">
                <LogOut className="h-4 w-4" aria-hidden /> Log out
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="flex-1">{children}</main>
    </div>
  );
}
