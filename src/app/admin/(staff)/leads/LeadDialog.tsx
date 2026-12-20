"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";

export type LeadTab = { id: string; label: string; content: ReactNode };

/** The lead pop-up. Open while ?lead=… is in the URL, so refresh, Back and shared links all work. */
export function LeadDialog({ title, closeHref, header, footer, tabs }: { title: string; closeHref: string; header?: ReactNode; footer?: ReactNode; tabs: LeadTab[] }) {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState(tabs[0]?.id);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => d?.close();
  }, []);
  const close = () => router.push(closeHref, { scroll: false });

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      className="m-auto h-[min(46rem,94dvh)] max-h-none w-[min(48rem,calc(100vw-1rem))] max-w-none rounded-2xl bg-white p-0 text-ink shadow-2xl backdrop:bg-navy-950/60"
    >
      <div className="flex h-full flex-col">
        <div className="relative border-b border-line px-4 pt-4 sm:px-6 sm:pt-5">
          <button type="button" onClick={close} aria-label="Close" className="absolute right-3 top-3 rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-navy-900">
            <X className="h-5 w-5" aria-hidden />
          </button>
          {header}
          {tabs.length > 1 && (
            <div role="tablist" aria-label="Lead" className="-mb-px mt-4 flex gap-5 overflow-x-auto [scrollbar-width:none]">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  id={`tab-${t.id}`}
                  aria-selected={tab === t.id}
                  aria-controls={`panel-${t.id}`}
                  onClick={() => setTab(t.id)}
                  className={`whitespace-nowrap border-b-2 pb-2.5 text-sm font-semibold ${tab === t.id ? "border-teal-600 text-navy-900" : "border-transparent text-slate-500 hover:text-navy-900"}`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
          {/* Every panel stays mounted so half-typed comments and emails survive switching tabs. */}
          {tabs.map((t) => (
            <div key={t.id} role="tabpanel" id={`panel-${t.id}`} aria-labelledby={`tab-${t.id}`} hidden={tab !== t.id}>
              {t.content}
            </div>
          ))}
        </div>
        {footer && <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 sm:px-6">{footer}</div>}
      </div>
    </dialog>
  );
}
