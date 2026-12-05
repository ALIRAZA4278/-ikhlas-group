"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2, CloudOff, Loader2, Lock } from "lucide-react";
import type { ReactNode } from "react";
import { FORM_STEPS } from "@/lib/form-config";
import type { SaveState } from "./useAutosave";

export function SaveIndicator({ state, error }: { state: SaveState; error: string | null }) {
  if (state === "saving")
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted" role="status">
        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> Saving…
      </span>
    );
  if (state === "saved")
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700" role="status">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> All changes saved
      </span>
    );
  if (state === "error")
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600" role="alert">
        <CloudOff className="h-3.5 w-3.5" aria-hidden /> {error}
      </span>
    );
  return <span className="text-xs text-muted">Changes save automatically</span>;
}

export function StepCard({
  step,
  title,
  intro,
  state,
  error,
  locked,
  children,
}: {
  step: number;
  title: string;
  intro?: ReactNode;
  state: SaveState;
  error: string | null;
  locked: boolean;
  children: ReactNode;
}) {
  return (
    <section className="rounded-3xl border border-line bg-white">
      <header className="flex flex-col gap-2 border-b border-line px-6 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-700">Step {step} of 6</p>
          <h1 className="mt-1 text-2xl font-bold text-navy-900">{title}</h1>
          {intro && <p className="mt-1 text-sm text-muted">{intro}</p>}
        </div>
        {!locked && <SaveIndicator state={state} error={error} />}
      </header>
      {locked && (
        <p className="flex items-center gap-2 border-b border-line bg-paper px-6 py-3 text-sm text-slate-700 sm:px-8">
          <Lock className="h-4 w-4 text-muted" aria-hidden /> Your form has been submitted and is now read-only. Contact admissions to request a change.
        </p>
      )}
      <fieldset disabled={locked} className="px-6 py-6 disabled:opacity-90 sm:px-8 sm:py-8">
        {children}
      </fieldset>
    </section>
  );
}

export function StepNav({ step, beforeNext, nextLabel }: { step: number; beforeNext?: () => Promise<unknown> | void; nextLabel?: string }) {
  const router = useRouter();
  const prev = FORM_STEPS[step - 2];
  const next = FORM_STEPS[step];
  return (
    <div className="mt-6 flex items-center justify-between gap-3">
      {prev ? (
        <Link href={`/portal/form/${prev.slug}`} className="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold text-navy-900 hover:bg-white">
          <ArrowLeft className="h-4 w-4" aria-hidden /> {prev.short}
        </Link>
      ) : (
        <Link href="/portal" className="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold text-navy-900 hover:bg-white">
          <ArrowLeft className="h-4 w-4" aria-hidden /> Portal home
        </Link>
      )}
      {next && (
        <button
          type="button"
          onClick={async () => {
            await beforeNext?.();
            router.push(`/portal/form/${next.slug}`);
          }}
          className="inline-flex items-center gap-2 rounded-full bg-navy-900 px-6 py-3 text-sm font-semibold text-white hover:bg-navy-800"
        >
          {nextLabel ?? `Save & continue to ${next.short}`} <ArrowRight className="h-4 w-4" aria-hidden />
        </button>
      )}
    </div>
  );
}

export function Grid({ children }: { children: ReactNode }) {
  return <div className="grid gap-5 sm:grid-cols-2">{children}</div>;
}

export function SubHeading({ children }: { children: ReactNode }) {
  return <h2 className="mb-4 mt-8 text-sm font-bold uppercase tracking-wider text-navy-900 first:mt-0">{children}</h2>;
}
