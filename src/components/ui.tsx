import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

export function Container({ className = "", children }: { className?: string; children: ReactNode }) {
  return <div className={`mx-auto w-full max-w-7xl px-5 sm:px-8 ${className}`}>{children}</div>;
}

export function Eyebrow({ children, light = false }: { children: ReactNode; light?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] ${
        light ? "text-teal-50/80" : "text-teal-700"
      }`}
    >
      <span className={`h-px w-6 ${light ? "bg-teal-50/60" : "bg-teal-700"}`} />
      {children}
    </span>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  intro,
  light = false,
  center = false,
}: {
  eyebrow?: string;
  title: ReactNode;
  intro?: ReactNode;
  light?: boolean;
  center?: boolean;
}) {
  return (
    <div className={`max-w-2xl ${center ? "mx-auto text-center" : ""}`}>
      {eyebrow && <Eyebrow light={light}>{eyebrow}</Eyebrow>}
      <h2
        className={`mt-3 text-3xl font-bold leading-tight sm:text-4xl ${light ? "text-white" : "text-navy-900"}`}
      >
        {title}
      </h2>
      {intro && (
        <p className={`mt-4 text-base leading-relaxed sm:text-lg ${light ? "text-slate-300" : "text-muted"}`}>
          {intro}
        </p>
      )}
    </div>
  );
}

type Variant = "accent" | "primary" | "ghost" | "light" | "outline-light";

const variants: Record<Variant, string> = {
  accent: "bg-accent text-navy-950 hover:bg-accent-600 shadow-lg shadow-amber-500/20",
  primary: "bg-navy-900 text-white hover:bg-navy-800",
  ghost: "text-navy-900 hover:bg-slate-100",
  light: "bg-white text-navy-900 hover:bg-slate-100",
  "outline-light": "border border-white/30 text-white hover:bg-white/10",
};

export function ButtonLink({
  href,
  variant = "primary",
  arrow = false,
  className = "",
  children,
  ...rest
}: ComponentProps<typeof Link> & { variant?: Variant; arrow?: boolean }) {
  return (
    <Link
      href={href}
      className={`group inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${variants[variant]} ${className}`}
      {...rest}
    >
      {children}
      {arrow && <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden />}
    </Link>
  );
}
