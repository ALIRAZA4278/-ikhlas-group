"use client";

import { useActionState, useState, useTransition } from "react";
import { PasswordInput } from "@/components/PasswordInput";
import { ROLE_HELP, ROLE_LABEL, type StaffRole } from "@/lib/admin-labels";
import { addStaff, setStaffPassword, updateStaff } from "./actions";

const input = "w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink";
const ROLES = Object.keys(ROLE_LABEL) as StaffRole[];

export function AddStaffForm() {
  const [state, action, pending] = useActionState(addStaff, null);
  const [role, setRole] = useState<StaffRole>("officer");
  return (
    <form action={action} onReset={() => setRole("officer")} className="grid gap-3 md:grid-cols-2">
      <label className="text-xs font-semibold text-slate-600">
        Full name
        <input name="name" required maxLength={80} className={`${input} mt-1`} />
      </label>
      <label className="text-xs font-semibold text-slate-600">
        Work email
        <input name="email" type="email" required maxLength={200} className={`${input} mt-1`} />
      </label>
      <label className="text-xs font-semibold text-slate-600">
        Phone (optional)
        <input name="phone" inputMode="tel" maxLength={20} className={`${input} mt-1`} />
      </label>
      <label className="text-xs font-semibold text-slate-600">
        Role
        <select name="role" value={role} onChange={(e) => setRole(e.target.value as StaffRole)} className={`${input} mt-1`}>
          {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
        </select>
        <span className="mt-1 block font-normal text-muted">{ROLE_HELP[role]}</span>
      </label>
      <label className="text-xs font-semibold text-slate-600 md:col-span-2">
        Temporary password (recommended)
        <PasswordInput name="password" autoComplete="new-password" inputClassName={input} rulesMinLength={10} className="mt-1 md:max-w-md" />
        <span className="mt-1 block font-normal text-muted">
          Give this to them so they can sign in right away; they change it under My account. Leave empty to use an email sign-in link instead (needs SMTP).
        </span>
      </label>
      <fieldset className="text-xs font-semibold text-slate-600">
        <legend>Programs</legend>
        <div className="mt-1 flex gap-4 font-normal text-ink">
          <label className="inline-flex items-center gap-1.5"><input type="checkbox" name="programs" value="DPT" defaultChecked /> DPT</label>
          <label className="inline-flex items-center gap-1.5"><input type="checkbox" name="programs" value="BSN" defaultChecked /> BS Nursing</label>
        </div>
        <span className="mt-1 block font-normal text-muted">Officers only get new leads for these programs.</span>
      </fieldset>
      <div className="flex items-end gap-3 md:col-span-2">
        <button disabled={pending} className="rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60">
          {pending ? "Adding…" : "Add staff member"}
        </button>
        {state && <p role="status" className={`text-sm ${state.ok ? "text-teal-700" : "text-red-700"}`}>{state.ok ? state.message : state.error}</p>}
      </div>
    </form>
  );
}

export function StaffRowControls({
  id,
  role,
  isActive,
  inRoundRobin,
  programs,
  isSelf,
}: {
  id: string;
  role: StaffRole;
  isActive: boolean;
  inRoundRobin: boolean;
  programs: string[];
  isSelf: boolean;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const save = (changes: Parameters<typeof updateStaff>[0]) =>
    start(async () => {
      const res = await updateStaff(changes);
      setError(res.ok ? null : res.error);
    });

  const toggleProgram = (p: "DPT" | "BSN") => {
    const next = programs.includes(p) ? programs.filter((x) => x !== p) : [...programs, p];
    if (next.length) save({ id, programs: next as ("DPT" | "BSN")[] });
  };

  return (
    <>
      <td className="px-3 py-2.5">
        <select
          value={role}
          disabled={pending || isSelf}
          onChange={(e) => save({ id, role: e.target.value as StaffRole })}
          className="h-8 rounded-md border border-line bg-white px-2 text-sm disabled:bg-slate-50"
          aria-label="Role"
        >
          {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
        </select>
      </td>
      <td className="px-3 py-2.5">
        <div className="flex gap-3 text-sm">
          {(["DPT", "BSN"] as const).map((p) => (
            <label key={p} className="inline-flex items-center gap-1">
              <input type="checkbox" checked={programs.includes(p)} disabled={pending} onChange={() => toggleProgram(p)} /> {p}
            </label>
          ))}
        </div>
      </td>
      <td className="px-3 py-2.5">
        <label className="inline-flex items-center gap-1.5 text-sm">
          <input type="checkbox" checked={inRoundRobin} disabled={pending || role !== "officer"} onChange={(e) => save({ id, in_round_robin: e.target.checked })} />
          {role === "officer" ? (inRoundRobin ? "Gets new leads" : "Paused") : <span className="text-muted">n/a</span>}
        </label>
      </td>
      <td className="px-3 py-2.5">
        <button
          type="button"
          disabled={pending || isSelf}
          onClick={() => {
            if (isActive && !window.confirm("Deactivate this staff member? They lose access immediately. Their leads stay assigned until you reassign them.")) return;
            save({ id, is_active: !isActive });
          }}
          className={`rounded-md px-2.5 py-1 text-xs font-semibold disabled:opacity-40 ${isActive ? "border border-line text-slate-700 hover:bg-slate-50" : "bg-teal-700 text-white"}`}
        >
          {isActive ? "Deactivate" : "Reactivate"}
        </button>
        {!isSelf && isActive && <SetPasswordButton id={id} />}
        {error && <p role="alert" className="mt-1 max-w-48 text-xs text-red-700">{error}</p>}
      </td>
    </>
  );
}

function SetPasswordButton({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  if (!open)
    return (
      <button type="button" onClick={() => { setOpen(true); setMsg(null); }} className="ml-2 rounded-md border border-line px-2.5 py-1 text-xs font-semibold text-navy-900 hover:bg-slate-50">
        Set password
      </button>
    );

  return (
    <form
      className="mt-2 w-64 space-y-2 rounded-lg border border-line bg-slate-50 p-2"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const password = String(new FormData(form).get("password") ?? "");
        start(async () => {
          const res = await setStaffPassword({ id, password });
          setMsg(res.ok ? { ok: true, text: res.message ?? "Password set." } : { ok: false, text: res.error });
          if (res.ok) form.reset();
        });
      }}
    >
      <PasswordInput name="password" autoComplete="new-password" required inputClassName="w-full rounded-md border border-line bg-white px-2 py-1.5 text-sm" rulesMinLength={10} />
      <div className="flex gap-2">
        <button disabled={pending} className="rounded-md bg-navy-900 px-2.5 py-1 text-xs font-semibold text-white disabled:opacity-60">
          {pending ? "Saving…" : "Save password"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="px-2 py-1 text-xs font-semibold text-slate-600">
          Close
        </button>
      </div>
      {msg && <p role="status" className={`text-xs ${msg.ok ? "text-teal-700" : "text-red-700"}`}>{msg.text}</p>}
    </form>
  );
}
