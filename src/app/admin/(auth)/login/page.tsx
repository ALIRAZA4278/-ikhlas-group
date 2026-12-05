import Image from "next/image";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { site } from "@/lib/site";
import { StaffLoginForm } from "./StaffLoginForm";

export const metadata = { title: { absolute: "Staff sign in | IKHLAS Admin" }, robots: { index: false } };

export default async function StaffLoginPage({ searchParams }: PageProps<"/admin/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : undefined;
  const notStaff = sp.error === "not_staff";

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-5 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center justify-center gap-3">
          <Image src={site.logo} alt="" width={40} height={40} className="h-10 w-10 object-contain" />
          <div className="leading-tight">
            <p className="font-display text-base font-extrabold text-navy-900">IKHLAS Admissions</p>
            <p className="text-xs text-muted">Staff &amp; CRM</p>
          </div>
        </div>
        <div className="rounded-2xl border border-line bg-white p-7 shadow-sm">
          <h1 className="flex items-center gap-2 text-xl font-bold text-navy-900">
            <ShieldCheck className="h-5 w-5 text-teal-700" aria-hidden /> Staff sign in
          </h1>
          <p className="mt-1 text-sm text-muted">For IKHLAS admission, accounts and management staff only.</p>
          {notStaff && (
            <p role="alert" className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
              That account isn&apos;t set up as staff. Sign in with your work email, or ask your super admin to add you.
            </p>
          )}
          <StaffLoginForm next={next} />
        </div>
        <p className="mt-6 text-center text-xs text-muted">
          Applying as a student? <Link href="/login" className="font-semibold text-teal-700 hover:underline">Go to the applicant portal</Link>
        </p>
      </div>
    </main>
  );
}
