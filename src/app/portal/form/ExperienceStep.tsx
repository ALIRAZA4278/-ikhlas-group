"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Field, Input, Textarea } from "@/components/form";
import type { EmploymentRow } from "@/lib/form-config";
import { StepCard, StepNav } from "./FormBits";
import { useAutosave } from "./useAutosave";

type Props = { applicantId: string; rows: EmploymentRow[]; personal: Record<string, string>; locked: boolean };

export function ExperienceStep({ applicantId, rows: initial, personal, locked }: Props) {
  const { save, state, error, supabase } = useAutosave();
  const [rows, setRows] = useState<EmploymentRow[]>(initial);

  const persist = async (i: number, row: EmploymentRow) => {
    if (row.id) {
      const { id, ...rest } = row;
      return save((sb) => sb.from("employment_records").update(rest).eq("id", id!));
    }
    let newId: string | undefined;
    await save(async (sb) => {
      const r = await sb.from("employment_records").insert({ ...row, applicant_id: applicantId }).select("id").single();
      newId = r.data?.id;
      return r;
    });
    if (newId) setRows((rs) => rs.map((x, j) => (j === i ? { ...x, id: newId } : x)));
  };

  const remove = (i: number) => {
    const row = rows[i];
    setRows(rows.filter((_, j) => j !== i));
    if (row.id) save((sb) => sb.from("employment_records").delete().eq("id", row.id!));
  };

  const markReviewed = async () => {
    if (personal._experience_reviewed === "true" || locked) return;
    // Merge with the latest saved personal data so we never overwrite step 1.
    const { data } = await supabase().from("applications").select("personal").eq("applicant_id", applicantId).single();
    await save((sb) =>
      sb.from("applications").update({ personal: { ...(data?.personal ?? {}), _experience_reviewed: "true" } }).eq("applicant_id", applicantId),
    );
  };

  return (
    <>
      <StepCard
        step={4}
        title="Work experience"
        intro="Optional. Leave this empty if you have no work history, then continue."
        state={state}
        error={error}
        locked={locked}
      >
        {rows.length === 0 && <p className="rounded-2xl bg-paper p-5 text-sm text-muted">No experience added. That&apos;s fine — most applicants come straight from Intermediate.</p>}
        <div className="space-y-5">
          {rows.map((r, i) => {
            const set = (patch: Partial<EmploymentRow>) => setRows(rows.map((x, j) => (j === i ? { ...x, ...patch } : x)));
            const blur = () => persist(i, rows[i]);
            return (
              <div key={r.id ?? `new-${i}`} className="rounded-2xl border border-line p-5">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="font-bold text-navy-900">Position {i + 1}</h2>
                  <button type="button" onClick={() => remove(i)} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-red-600 hover:bg-red-50">
                    <Trash2 className="h-4 w-4" aria-hidden /> Remove
                  </button>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Organization" htmlFor={`org-${i}`}>
                    <Input id={`org-${i}`} value={r.organization ?? ""} onChange={(e) => set({ organization: e.target.value })} onBlur={blur} />
                  </Field>
                  <Field label="Position held" htmlFor={`pos-${i}`}>
                    <Input id={`pos-${i}`} value={r.position ?? ""} onChange={(e) => set({ position: e.target.value })} onBlur={blur} />
                  </Field>
                  <Field label="Duration" htmlFor={`dur-${i}`}>
                    <Input id={`dur-${i}`} placeholder="e.g. Jan 2024 – Dec 2024" value={r.duration ?? ""} onChange={(e) => set({ duration: e.target.value })} onBlur={blur} />
                  </Field>
                  <div className="sm:col-span-2">
                    <Field label="Responsibilities" htmlFor={`resp-${i}`}>
                      <Textarea id={`resp-${i}`} rows={2} value={r.responsibilities ?? ""} onChange={(e) => set({ responsibilities: e.target.value })} onBlur={blur} />
                    </Field>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => setRows([...rows, { organization: "", position: "", duration: "", responsibilities: "" }])}
          className="mt-5 inline-flex items-center gap-2 rounded-full border border-dashed border-line px-4 py-2 text-sm font-semibold text-teal-700 hover:border-teal-600"
        >
          <Plus className="h-4 w-4" aria-hidden /> Add {rows.length ? "another" : "an"} entry
        </button>
      </StepCard>
      <StepNav step={4} beforeNext={markReviewed} nextLabel={rows.length ? undefined : "No experience — continue"} />
    </>
  );
}
