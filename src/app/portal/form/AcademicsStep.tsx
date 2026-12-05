"use client";

import { useState } from "react";
import { TriangleAlert } from "lucide-react";
import { Field, Input, Select } from "@/components/form";
import { BOARD_CITY, LEVELS, type AcademicRow, type Level } from "@/lib/form-config";
import { StepCard, StepNav } from "./FormBits";
import { useAutosave } from "./useAutosave";

type Props = { applicantId: string; program: "DPT" | "BSN"; rows: AcademicRow[]; dob?: string; locked: boolean };

const empty = (level: Level): AcademicRow => ({
  level,
  board: null,
  board_city: null,
  year: null,
  roll_no: null,
  marks_obtained: null,
  total_marks: null,
  result_awaited: false,
});

const pct = (r: AcademicRow) =>
  r.marks_obtained != null && r.total_marks ? Math.round((r.marks_obtained / r.total_marks) * 10000) / 100 : null;

function ageOn(dob: string, on = new Date()) {
  const d = new Date(dob);
  let age = on.getFullYear() - d.getFullYear();
  if (on < new Date(on.getFullYear(), d.getMonth(), d.getDate())) age--;
  return age;
}

export function AcademicsStep({ applicantId, program, rows, dob, locked }: Props) {
  const { save, state, error } = useAutosave();
  const [data, setData] = useState<Record<Level, AcademicRow>>(() => {
    const map = {} as Record<Level, AcademicRow>;
    LEVELS.forEach(({ level }) => (map[level] = rows.find((r) => r.level === level) ?? empty(level)));
    return map;
  });
  const [shown, setShown] = useState<Record<Level, boolean>>({
    matric: true,
    inter: true,
    diploma: rows.some((r) => r.level === "diploma"),
    other: rows.some((r) => r.level === "other"),
  });

  const persist = (row: AcademicRow) => {
    const { percentage: _p, ...rest } = row;
    void _p;
    return save((sb) => sb.from("academic_records").upsert({ ...rest, applicant_id: applicantId }, { onConflict: "applicant_id,level" }));
  };

  const update = (level: Level, patch: Partial<AcademicRow>, commit = false) => {
    const next = { ...data[level], ...patch };
    setData({ ...data, [level]: next });
    if (commit) persist(next);
  };

  // Soft eligibility warnings — never block.
  const interPct = pct(data.inter);
  const minPct = program === "DPT" ? 60 : 50;
  const warnings: string[] = [];
  if (interPct != null && !data.inter.result_awaited && interPct < minPct)
    warnings.push(`${program === "DPT" ? "DPT" : "BS Nursing"} requires at least ${minPct}% in Intermediate. You can still submit — admissions will review your case.`);
  if (program === "BSN" && dob) {
    const age = ageOn(dob);
    if (age < 16 || age > 35) warnings.push(`BS Nursing applicants must be 16–35 years old (you are ${age}).`);
  }

  return (
    <>
      <StepCard step={3} title="Academic record" intro="Enter marks exactly as on your marksheets. Percentage is calculated for you." state={state} error={error} locked={locked}>
        {warnings.length > 0 && (
          <div className="mb-6 space-y-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" role="status">
            {warnings.map((w) => (
              <p key={w} className="flex gap-2"><TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {w}</p>
            ))}
          </div>
        )}

        <div className="space-y-6">
          {LEVELS.filter((l) => shown[l.level]).map(({ level, label, required }) => {
            const r = data[level];
            const p = pct(r);
            const id = (f: string) => `${level}-${f}`;
            const blurSave = () => persist(data[level]);
            return (
              <div key={level} className="rounded-2xl border border-line p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-bold text-navy-900">
                    {label} {required && <span className="text-red-600">*</span>}
                  </h2>
                  {level === "inter" && (
                    <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                      <input
                        type="checkbox"
                        className="h-5 w-5 rounded accent-teal-700"
                        checked={r.result_awaited}
                        onChange={(e) => update("inter", { result_awaited: e.target.checked }, true)}
                      />
                      Result awaited
                    </label>
                  )}
                </div>
                <div className="grid gap-4 sm:grid-cols-6">
                  <div className="sm:col-span-3">
                    <Field label="Board / university" htmlFor={id("board")}>
                      <Input id={id("board")} value={r.board ?? ""} placeholder="e.g. BIEK Karachi" onChange={(e) => update(level, { board: e.target.value })} onBlur={blurSave} />
                    </Field>
                  </div>
                  <div className="sm:col-span-1">
                    <Field label="Year" htmlFor={id("year")}>
                      <Input id={id("year")} inputMode="numeric" value={r.year ?? ""} onChange={(e) => update(level, { year: e.target.value ? Number(e.target.value.replace(/\D/g, "").slice(0, 4)) : null })} onBlur={blurSave} />
                    </Field>
                  </div>
                  <div className="sm:col-span-2">
                    <Field label="Roll no." htmlFor={id("roll")}>
                      <Input id={id("roll")} value={r.roll_no ?? ""} onChange={(e) => update(level, { roll_no: e.target.value })} onBlur={blurSave} />
                    </Field>
                  </div>
                  {level === "inter" && (
                    <div className="sm:col-span-6">
                      <Field label="Where is your Intermediate board?" required htmlFor={id("city")} hint="Decides whether you need a migration certificate.">
                        <Select id={id("city")} value={r.board_city ?? ""} onChange={(e) => update("inter", { board_city: e.target.value }, true)}>
                          <option value="">Select</option>
                          {BOARD_CITY.map((b) => (
                            <option key={b.value} value={b.value}>{b.label}</option>
                          ))}
                        </Select>
                      </Field>
                    </div>
                  )}
                  {!(level === "inter" && r.result_awaited) && (
                    <>
                      <div className="sm:col-span-2">
                        <Field label="Marks obtained" htmlFor={id("obt")}>
                          <Input id={id("obt")} inputMode="decimal" value={r.marks_obtained ?? ""} onChange={(e) => update(level, { marks_obtained: e.target.value === "" ? null : Number(e.target.value) || 0 })} onBlur={blurSave} />
                        </Field>
                      </div>
                      <div className="sm:col-span-2">
                        <Field label="Total marks" htmlFor={id("tot")}>
                          <Input id={id("tot")} inputMode="decimal" value={r.total_marks ?? ""} onChange={(e) => update(level, { total_marks: e.target.value === "" ? null : Number(e.target.value) || 0 })} onBlur={blurSave} />
                        </Field>
                      </div>
                      <div className="sm:col-span-2">
                        <p className="mb-1.5 text-sm font-semibold text-navy-900">Percentage</p>
                        <p className="rounded-xl bg-paper px-4 py-3 font-mono text-[15px] font-semibold text-navy-900">{p != null ? `${p}%` : "—"}</p>
                      </div>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          {!shown.diploma && (
            <button type="button" onClick={() => setShown({ ...shown, diploma: true })} className="rounded-full border border-dashed border-line px-4 py-2 text-sm font-semibold text-teal-700 hover:border-teal-600">
              + Add diploma
            </button>
          )}
          {!shown.other && (
            <button type="button" onClick={() => setShown({ ...shown, other: true })} className="rounded-full border border-dashed border-line px-4 py-2 text-sm font-semibold text-teal-700 hover:border-teal-600">
              + Add other qualification
            </button>
          )}
        </div>
      </StepCard>
      <StepNav step={3} />
    </>
  );
}
