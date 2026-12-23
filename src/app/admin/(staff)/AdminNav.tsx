"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BarChart3, Banknote, Mail, Menu, Settings, UserCircle, Users, UsersRound, X } from "lucide-react";

export type NavItem = { href: string; label: string; icon: "dashboard" | "leads" | "payments" | "staff" | "email" | "settings" | "account"; badge?: number };

const ICONS = { dashboard: BarChart3, leads: UsersRound, payments: Banknote, staff: Users, email: Mail, settings: Settings, account: UserCircle };

export function AdminNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);
  // Close the mobile menu after navigating (adjust state during render, not in an effect).
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  const links = (
    <ul className="space-y-1">
      {items.map((item) => {
        const Icon = ICONS[item.icon];
        const active = item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                active ? "bg-white/10 text-white" : "text-slate-300 hover:bg-white/5 hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden />
              <span className="flex-1">{item.label}</span>
              {!!item.badge && <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold text-navy-950">{item.badge}</span>}
            </Link>
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-2 rounded-lg p-2 text-white lg:hidden"
        aria-expanded={open}
        aria-controls="admin-mobile-nav"
      >
        {open ? <X className="h-5 w-5" aria-hidden /> : <Menu className="h-5 w-5" aria-hidden />}
        <span className="sr-only">Menu</span>
      </button>
      <nav aria-label="Admin" className="hidden lg:block">{links}</nav>
      {open && (
        <nav id="admin-mobile-nav" aria-label="Admin" className="absolute inset-x-0 top-14 z-40 border-b border-white/10 bg-navy-950 p-3 shadow-xl lg:hidden">
          {links}
        </nav>
      )}
    </>
  );
}
