import type { Metadata } from "next";
import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { LogOut } from "lucide-react";
import { can, requireStaff } from "@/lib/admin";
import { ROLE_LABEL } from "@/lib/admin-labels";
import { site } from "@/lib/site";
import { AdminNav, type NavItem } from "./AdminNav";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s | IKHLAS Admin" },
  robots: { index: false },
};

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const { supabase, staff } = await requireStaff();

  // Badge counts for the queues this person works.
  const [{ count: payments }, { count: followUps }] = await Promise.all([
    can.verifyPayments(staff.role)
      ? supabase.from("payments").select("id", { count: "exact", head: true }).eq("status", "submitted")
      : Promise.resolve({ count: 0 }),
    can.workLeads(staff.role)
      ? (() => {
          const q = supabase.from("applicants").select("id", { count: "exact", head: true }).lt("next_follow_up_at", new Date().toISOString());
          return staff.role === "officer" ? q.eq("assigned_officer_id", staff.id) : q;
        })()
      : Promise.resolve({ count: 0 }),
  ]);

  const items: NavItem[] = [
    { href: "/admin", label: "Dashboard", icon: "dashboard" },
    ...(can.seeLeads(staff.role) ? [{ href: "/admin/leads", label: staff.role === "officer" ? "My leads" : "Leads", icon: "leads" as const, badge: followUps ?? 0 }] : []),
    ...(can.verifyPayments(staff.role) ? [{ href: "/admin/payments", label: "Payments", icon: "payments" as const, badge: payments ?? 0 }] : []),
    ...(can.manageStaff(staff.role)
      ? [
          { href: "/admin/staff", label: "Staff", icon: "staff" as const },
          { href: "/admin/email-templates", label: "Email templates", icon: "email" as const },
          { href: "/admin/settings", label: "Settings", icon: "settings" as const },
        ]
      : []),
    { href: "/admin/account", label: "My account", icon: "account" },
  ];

  return (
    <div className="min-h-screen bg-slate-50 lg:grid lg:grid-cols-[232px_1fr]">
      <aside className="relative bg-navy-950 text-white lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto">
        <div className="flex h-14 items-center justify-between px-4 lg:h-auto lg:flex-col lg:items-stretch lg:gap-6 lg:px-4 lg:py-5">
          <Link href="/admin" className="flex items-center gap-2.5">
            <Image src={site.logo} alt="" width={32} height={32} className="h-8 w-8 rounded bg-white object-contain p-0.5" />
            <span className="leading-tight">
              <span className="block font-display text-sm font-extrabold">IKHLAS Admin</span>
              <span className="block text-[11px] text-slate-400">Admissions CRM</span>
            </span>
          </Link>
          <AdminNav items={items} />
        </div>
        <div className="hidden border-t border-white/10 px-4 py-4 lg:absolute lg:inset-x-0 lg:bottom-0 lg:block">
          <p className="truncate text-sm font-semibold">{staff.name}</p>
          <p className="text-xs text-slate-400">{ROLE_LABEL[staff.role]}</p>
          <form action="/auth/signout?to=admin" method="post" className="mt-3">
            <button className="inline-flex items-center gap-2 text-xs font-semibold text-slate-300 hover:text-white">
              <LogOut className="h-3.5 w-3.5" aria-hidden /> Sign out
            </button>
          </form>
        </div>
      </aside>
      <div className="min-w-0">
        <div className="flex items-center justify-end gap-3 border-b border-line bg-white px-5 py-2 text-xs text-muted lg:hidden">
          <span>
            {staff.name} · {ROLE_LABEL[staff.role]}
          </span>
          <form action="/auth/signout?to=admin" method="post">
            <button className="font-semibold text-navy-900">Sign out</button>
          </form>
        </div>
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
