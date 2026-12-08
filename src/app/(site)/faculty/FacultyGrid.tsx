"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { PersonCard } from "@/components/PersonCard";
import type { Person } from "@/lib/site";

const FILTERS = ["All", "Permanent", "Visiting"] as const;

export function FacultyGrid({ people }: { people: Person[] }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");
  const [q, setQ] = useState("");
  // Only show a tab when someone falls under it (e.g. hide "Visiting" when there are no visiting faculty).
  const filters = FILTERS.filter((f) => f === "All" || people.some((p) => p.type === f));

  const shown = people.filter(
    (p) =>
      (filter === "All" || p.type === filter) &&
      `${p.name} ${p.role} ${p.qualification ?? ""}`.toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className={`inline-flex rounded-full border border-line bg-white p-1 ${filters.length < 3 ? "invisible" : ""}`} role="tablist" aria-label="Filter faculty">
          {filters.map((f) => (
            <button
              key={f}
              role="tab"
              aria-selected={filter === f}
              onClick={() => setFilter(f)}
              className={`rounded-full px-5 py-2 text-sm font-semibold transition ${
                filter === f ? "bg-navy-900 text-white" : "text-slate-600 hover:text-navy-900"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
        <label className="relative">
          <span className="sr-only">Search faculty</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name or qualification"
            className="w-full rounded-full border border-line bg-white py-2.5 pl-11 pr-4 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 sm:w-72"
          />
        </label>
      </div>
      <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {shown.map((p) => (
          <PersonCard key={p.name} person={p} />
        ))}
      </div>
      {shown.length === 0 && <p className="mt-10 text-center text-muted">No faculty match your search.</p>}
    </>
  );
}
