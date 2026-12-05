"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronDown, Menu, X } from "lucide-react";
import { nav, site } from "@/lib/site";

export function Header() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close the mobile menu on navigation (render-time state adjustment).
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header
      className={`sticky top-0 z-50 border-b transition ${
        scrolled ? "border-line bg-white/90 shadow-sm backdrop-blur-md" : "border-transparent bg-white"
      }`}
    >
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
        <Link href="/" className="flex shrink-0 items-center gap-3" aria-label={`${site.name} home`}>
          <Image src={site.logo} alt="" width={44} height={44} className="h-11 w-11 object-contain" priority />
          <span className="leading-tight">
            <span className="block font-display text-[15px] font-extrabold tracking-tight text-navy-900">IKHLAS</span>
            <span className="block text-[11px] font-medium text-muted">Group of Colleges</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-0.5 whitespace-nowrap xl:flex" aria-label="Main">
          {nav.map((item) =>
            item.children ? (
              <div key={item.label} className="group relative">
                <button
                  className={`flex items-center gap-1 rounded-full px-3 py-2 text-sm font-medium transition hover:text-teal-700 ${
                    isActive(item.href) ? "text-teal-700" : "text-slate-700"
                  }`}
                  aria-haspopup="true"
                >
                  {item.label}
                  <ChevronDown className="h-3.5 w-3.5 transition group-hover:rotate-180" aria-hidden />
                </button>
                <div className="invisible absolute left-1/2 top-full w-72 -translate-x-1/2 pt-2 opacity-0 transition group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
                  <div className="rounded-2xl border border-line bg-white p-2 shadow-xl">
                    {item.children.map((c) => (
                      <Link
                        key={c.href}
                        href={c.href}
                        className="block rounded-xl px-4 py-3 text-sm font-medium text-slate-700 hover:bg-teal-50 hover:text-teal-700"
                      >
                        {c.label}
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-full px-3 py-2 text-sm font-medium transition hover:text-teal-700 ${
                  isActive(item.href) ? "text-teal-700" : "text-slate-700"
                }`}
              >
                {item.label}
              </Link>
            ),
          )}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/login"
            className="hidden rounded-full px-4 py-2 text-sm font-semibold text-navy-900 hover:bg-slate-100 sm:inline-flex"
          >
            Login
          </Link>
          <Link
            href="/apply"
            className="inline-flex items-center rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-navy-950 shadow-md shadow-amber-500/20 transition hover:bg-accent-600"
          >
            Apply Now
          </Link>
          <button
            className="inline-flex h-10 w-10 items-center justify-center rounded-full text-navy-900 hover:bg-slate-100 xl:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={open ? "Close menu" : "Open menu"}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-line bg-white xl:hidden">
          <nav className="mx-auto max-w-7xl space-y-1 px-5 py-4" aria-label="Mobile">
            {nav.map((item) => (
              <div key={item.label}>
                <Link
                  href={item.children ? item.children[0].href : item.href}
                  className="block rounded-xl px-3 py-3 text-base font-semibold text-navy-900 hover:bg-slate-50"
                >
                  {item.label}
                </Link>
                {item.children && (
                  <div className="ml-3 border-l border-line pl-3">
                    {item.children.map((c) => (
                      <Link key={c.href} href={c.href} className="block rounded-lg px-3 py-2 text-sm text-muted hover:text-teal-700">
                        {c.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
            <Link href="/login" className="block rounded-xl px-3 py-3 text-base font-semibold text-navy-900 hover:bg-slate-50">
              Applicant login
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
