"use client";

import { useState, useTransition, type ReactNode } from "react";
import { Pencil, Plus, X } from "lucide-react";
import type { ActionResult } from "@/lib/admin";
import { BOARD_CITY, LEVELS, type AcademicRow, type EmploymentRow, type Level } from "@/lib/form-config";
import { saveApplication } from "../actions";

type BoardCity = "" | "karachi" | "interior_sindh" | "other_pakistan" | "overseas";

const input = "mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm font-normal text-ink focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20";
const label = "block text-xs font-semibold text-slate-600";
const legend = "mb-3 text-sm font-bold text-navy-900";

type Values = Record<string, string>;
type Academic = Record<"board" | "year" | "roll_no" | "marks_obtained" | "total_marks", string> & { board_city: BoardCity; result_awaited: boolean };
type Job = Record<"organization" | "position" | "duration" | "responsibilities", string>;

export type ApplicationFormData = {
  id: string;
  program: "DPT" | "BSN";
  personal: Values;
  contact: Values;
  academics: AcademicRow[];
  employment: EmploymentRow[];
  locked: boolean;
};

type TextField = { key: string; label: string; type?: "date" | "tel" | "cnic"; options?: string[] };
const PERSONAL: TextField[] = [
  { key: "father_name", label: "Father's / guardian's name *" },
  { key: "mother_name", label: "Mother's name" },
  { key: "dob", label: "Date of birth *", type: "date" },
  { key: "gender", label: "Gender *", options: ["Male", "Female", "Other"] },
  { key: "marital_status", label: "Marital status *", options: ["Single", "Married"] },
  { key: "nationality", label: "Nationality" },
  { key: "domicile", label: "Domicile" },
  { key: "religion", label: "Religion" },
  { key: "blood_group", label: "Blood group", options: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "Don't know"] },
  { key: "father_profession", label: "Father's profession" },
  { key: "father_cnic", label: "Father's CNIC", type: "cnic" },
];
const CONTACT: TextField[] = [
  { key: "whatsapp", label: "WhatsApp (if different)", type: "tel" },
  { key: "guardian_mobile", label: "Guardian's mobile", type: "tel" },
  { key: "emergency_name", label: "Emergency contact name" },
  { key: "emergency_relation", label: "Relationship" },
  { key: "emergency_phone", label: "Emergency phone", type: "tel" },
];

const toAcademic = (r?: AcademicRow): Academic => ({
  board: r?.board ?? "",
  board_city: (r?.board_city ?? "") as BoardCity,
  year: r?.year?.toString() ?? "",
  roll_no: r?.roll_no ?? "",
  marks_obtained: r?.marks_obtained?.toString() ?? "",
  total_marks: r?.total_marks?.toString() ?? "",
  result_awaited: r?.result_awaited ?? false,
});
const digits = (v: string, max: number) => v.replace(/\D/g, "").slice(0, max);

/** Staff fill in or correct the admission form, e.g. while on a call. Read view (children) until "Fill in / edit". */
export function ApplicationForm({ data, canEdit, children }: { data: ApplicationFormData; canEdit: boolean; children: ReactNode }) {
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  return editing ? (
    <Editor
      data={data}
      onCancel={() => setEditing(false)}
      onSaved={(m) => {
        setSaved(m);
        setEditing(false);
      }}
    />
  ) : (
    <div className="space-y-4">
      {canEdit && (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setSaved(null);
              setEditing(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3 py-2 text-sm font-semibold text-white hover:bg-navy-800"
          >
            <Pencil className="h-4 w-4" aria-hidden /> Fill in / edit the form
          </button>
          {saved && <span role="status" className="text-sm text-teal-700">{saved}</span>}
        </div>
      )}
      {children}
    </div>
  );
}

function Editor({ data, onCancel, onSaved }: { data: ApplicationFormData; onCancel: () => void; onSaved: (message: string) => void }) {
  const [program, setProgram] = useState(data.program);
  const [personal, setPersonal] = useState<Values>(data.personal);
  const [contact, setContact] = useState<Values>(data.contact);
  const [academics, setAcademics] = useState(() => Object.fromEntries(LEVELS.map(({ level }) => [level, toAcademic(data.academics.find((r) => r.level === level))])) as Record<Level, Academic>);
  const [shown, setShown] = useState<Level[]>(LEVELS.filter((l) => l.required || data.academics.some((r) => r.level === l.level)).map((l) => l.level));
  const [jobs, setJobs] = useState<Job[]>(data.employment.map((j) => ({ organization: j.organization ?? "", position: j.position ?? "", duration: j.duration ?? "", responsibilities: j.responsibilities ?? "" })));
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, start] = useTransition();
  const same = contact.same_as_permanent === "true";

  const field = (f: TextField, values: Values, set: (v: Values) => void) => (
    <label key={f.key} className={label}>
      {f.label}
      {f.options ? (
        <select value={values[f.key] ?? ""} onChange={(e) => set({ ...values, [f.key]: e.target.value })} className={input}>
          <option value="">Not given</option>
          {f.options.map((o) => <option key={o}>{o}</option>)}
        </select>
      ) : (
        <input
          type={f.type === "date" ? "date" : "text"}
          inputMode={f.type === "tel" || f.type === "cnic" ? "numeric" : undefined}
          maxLength={200}
          value={values[f.key] ?? ""}
          onChange={(e) => set({ ...values, [f.key]: f.type === "tel" ? digits(e.target.value, 11) : f.type === "cnic" ? digits(e.target.value, 13) : e.target.value })}
          className={input}
        />
      )}
    </label>
  );
  const setAcademic = (level: Level, patch: Partial<Academic>) => setAcademics({ ...academics, [level]: { ...academics[level], ...patch } });
  const setJob = (i: number, patch: Partial<Job>) => setJobs(jobs.map((j, n) => (n === i ? { ...j, ...patch } : j)));

  return (
    <form
      className="space-y-7"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await saveApplication({
            id: data.id,
            program,
            personal,
            contact: same ? { ...contact, present_address: contact.permanent_address ?? "" } : contact,
            // Skip qualifications that were never filled in; a cleared one is still sent so it gets cleared.
            academics: shown
              .filter((level) => data.academics.some((r) => r.level === level) || Object.values(academics[level]).some(Boolean))
              .map((level) => ({ level, ...academics[level] })),
            employment: jobs,
          });
          if (res.ok) onSaved(res.message ?? "Saved.");
          else setResult(res);
        });
      }}
    >
      <p className="text-sm text-muted">Leave anything they don&apos;t know blank and save. You can come back to it. Fields marked * are needed before the form can be submitted.</p>

      <fieldset>
        <legend className={legend}>Program and personal</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={label}>
            Program *
            <select value={program} disabled={data.locked} onChange={(e) => setProgram(e.target.value as "DPT" | "BSN")} className={`${input} disabled:bg-slate-50`}>
              <option value="DPT">Doctor of Physical Therapy (DPT)</option>
              <option value="BSN">BS Nursing</option>
            </select>
          </label>
          {PERSONAL.map((f) => field(f, personal, setPersonal))}
        </div>
        <p className="mt-2 text-xs text-muted">Name, CNIC, mobile and email are under “Edit details”.</p>
      </fieldset>

      <fieldset>
        <legend className={legend}>Contact</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={`${label} sm:col-span-2`}>
            Permanent address *
            <input maxLength={500} value={contact.permanent_address ?? ""} onChange={(e) => setContact({ ...contact, permanent_address: e.target.value })} className={input} />
          </label>
          <label className="flex items-center gap-2 text-sm text-ink sm:col-span-2">
            <input type="checkbox" checked={same} onChange={(e) => setContact({ ...contact, same_as_permanent: String(e.target.checked) })} /> Present address is the same
          </label>
          {!same && (
            <label className={`${label} sm:col-span-2`}>
              Present address
              <input maxLength={500} value={contact.present_address ?? ""} onChange={(e) => setContact({ ...contact, present_address: e.target.value })} className={input} />
            </label>
          )}
          {CONTACT.map((f) => field(f, contact, setContact))}
        </div>
      </fieldset>

      {LEVELS.filter((l) => shown.includes(l.level)).map(({ level, label: title, required }) => {
        const a = academics[level];
        const awaited = level === "inter" && a.result_awaited;
        return (
          <fieldset key={level}>
            <legend className={legend}>{title} {required && "*"}</legend>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <label className={`${label} col-span-2`}>Board / university<input maxLength={200} value={a.board} onChange={(e) => setAcademic(level, { board: e.target.value })} className={input} /></label>
              <label className={label}>Year<input inputMode="numeric" value={a.year} onChange={(e) => setAcademic(level, { year: digits(e.target.value, 4) })} className={input} /></label>
              <label className={label}>Roll no.<input maxLength={60} value={a.roll_no} onChange={(e) => setAcademic(level, { roll_no: e.target.value })} className={input} /></label>
              {level === "inter" && (
                <>
                  <label className={`${label} col-span-2 sm:col-span-4`}>
                    Where is the board? (decides the migration certificate)
                    <select value={a.board_city} onChange={(e) => setAcademic(level, { board_city: e.target.value as BoardCity })} className={input}>
                      <option value="">Not given</option>
                      {BOARD_CITY.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
                    </select>
                  </label>
                  <label className="col-span-2 flex items-center gap-2 text-sm text-ink sm:col-span-4">
                    <input type="checkbox" checked={a.result_awaited} onChange={(e) => setAcademic(level, { result_awaited: e.target.checked })} /> Result awaited
                  </label>
                </>
              )}
              {!awaited && (
                <>
                  <label className={`${label} sm:col-span-2`}>Marks obtained<input inputMode="decimal" value={a.marks_obtained} onChange={(e) => setAcademic(level, { marks_obtained: e.target.value })} className={input} /></label>
                  <label className={`${label} sm:col-span-2`}>Total marks<input inputMode="decimal" value={a.total_marks} onChange={(e) => setAcademic(level, { total_marks: e.target.value })} className={input} /></label>
                </>
              )}
            </div>
          </fieldset>
        );
      })}
      {LEVELS.some((l) => !shown.includes(l.level)) && (
        <div className="flex flex-wrap gap-2">
          {LEVELS.filter((l) => !shown.includes(l.level)).map((l) => (
            <button key={l.level} type="button" onClick={() => setShown([...shown, l.level])} className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 text-sm font-semibold text-teal-700 hover:bg-slate-50">
              <Plus className="h-4 w-4" aria-hidden /> {l.level === "diploma" ? "Add diploma" : "Add other qualification"}
            </button>
          ))}
        </div>
      )}

      <fieldset>
        <legend className={legend}>Work experience</legend>
        <div className="space-y-4">
          {jobs.map((j, i) => (
            <div key={i} className="grid grid-cols-[1fr_auto] items-start gap-3">
              <div className="grid gap-3 sm:grid-cols-3">
                <label className={label}>Position<input maxLength={200} value={j.position} onChange={(e) => setJob(i, { position: e.target.value })} className={input} /></label>
                <label className={label}>Organisation<input maxLength={200} value={j.organization} onChange={(e) => setJob(i, { organization: e.target.value })} className={input} /></label>
                <label className={label}>Duration<input maxLength={100} value={j.duration} onChange={(e) => setJob(i, { duration: e.target.value })} className={input} /></label>
              </div>
              <button type="button" aria-label={`Remove job ${i + 1}`} onClick={() => setJobs(jobs.filter((_, n) => n !== i))} className="mt-5 rounded-lg p-2 text-slate-500 hover:bg-slate-100">
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
          ))}
          <button type="button" onClick={() => setJobs([...jobs, { organization: "", position: "", duration: "", responsibilities: "" }])} className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 text-sm font-semibold text-teal-700 hover:bg-slate-50">
            <Plus className="h-4 w-4" aria-hidden /> Add job
          </button>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input type="checkbox" checked={personal._experience_reviewed === "true"} onChange={(e) => setPersonal({ ...personal, _experience_reviewed: String(e.target.checked) })} /> I&apos;ve asked about work experience, and this is complete *
          </label>
        </div>
      </fieldset>

      <div className="sticky bottom-[-1.25rem] -mx-1 flex flex-wrap items-center gap-3 border-t border-line bg-white px-1 py-3">
        <button disabled={pending} className="rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60">{pending ? "Saving…" : "Save form"}</button>
        <button type="button" onClick={onCancel} className="text-sm font-semibold text-slate-600 hover:underline">Cancel</button>
        {result && !result.ok && <span role="alert" className="text-sm text-red-700">{result.error}</span>}
      </div>
    </form>
  );
}
