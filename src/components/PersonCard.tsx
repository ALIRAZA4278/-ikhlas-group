import Image from "next/image";
import type { Person } from "@/lib/site";

function initials(name: string) {
  return name
    .replace(/^(Dr|Mr|Mrs|Ms)\.?\s+/i, "")
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("");
}

export function PersonCard({ person }: { person: Person }) {
  return (
    <article className="group overflow-hidden rounded-3xl border border-line bg-white transition hover:-translate-y-1 hover:shadow-xl hover:shadow-navy-900/10">
      <div className="relative aspect-[4/5] bg-gradient-to-br from-teal-50 to-slate-100">
        {person.img ? (
          <Image src={person.img} alt={person.name} fill sizes="(min-width:1024px) 25vw, 50vw" className="object-cover object-top" />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center font-display text-5xl font-extrabold text-teal-700/40">
            {initials(person.name)}
          </span>
        )}
        {person.type && (
          <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold text-navy-900">{person.type}</span>
        )}
      </div>
      <div className="p-5">
        <h3 className="font-bold text-navy-900">{person.name}</h3>
        <p className="mt-0.5 text-sm font-medium text-teal-700">{person.role}</p>
        {person.qualification && <p className="mt-2 text-xs leading-relaxed text-muted">{person.qualification}</p>}
      </div>
    </article>
  );
}
