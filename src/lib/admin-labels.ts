// Labels and option lists shared by admin server and client components.

export type StaffRole = "super_admin" | "manager" | "officer" | "accounts" | "viewer";
export type LeadStatus =
  | "new"
  | "attempted_contact"
  | "contacted"
  | "interested"
  | "follow_up_scheduled"
  | "converted"
  | "not_interested"
  | "not_reachable"
  | "not_eligible"
  | "joined_elsewhere"
  | "spam";
export type Stage =
  | "signed_up"
  | "portal_activated"
  | "form_in_progress"
  | "form_submitted"
  | "fee_submitted"
  | "fee_verified"
  | "test_interview"
  | "admission_confirmed";

export const ROLE_LABEL: Record<StaffRole, string> = {
  super_admin: "Super admin",
  manager: "Manager",
  officer: "Admission officer",
  accounts: "Accounts",
  viewer: "Viewer",
};

export const ROLE_HELP: Record<StaffRole, string> = {
  super_admin: "Everything, including staff accounts, fees and bank details.",
  manager: "All leads, assign and reassign, verify documents and payments, confirm admissions.",
  officer: "Their own leads, plus unassigned leads they can pick up: calls, comments, emails, details, document review.",
  accounts: "Payment verification queue.",
  viewer: "Dashboard and lead list, read-only.",
};

export const STAGE_LABEL: Record<Stage, string> = {
  signed_up: "Signed up",
  portal_activated: "Portal activated",
  form_in_progress: "Form in progress",
  form_submitted: "Form submitted",
  fee_submitted: "Fee receipt sent",
  fee_verified: "Fee verified",
  test_interview: "Test / interview",
  admission_confirmed: "Admission confirmed",
};
export const STAGE_ORDER = Object.keys(STAGE_LABEL) as Stage[];

export const LEAD_STATUS_LABEL: Record<LeadStatus, string> = {
  new: "New",
  attempted_contact: "Attempted contact",
  contacted: "Contacted",
  interested: "Interested",
  follow_up_scheduled: "Follow-up scheduled",
  converted: "Converted",
  not_interested: "Not interested",
  not_reachable: "Not reachable",
  not_eligible: "Not eligible",
  joined_elsewhere: "Joined elsewhere",
  spam: "Spam",
};
export const LEAD_STATUS_ORDER = Object.keys(LEAD_STATUS_LABEL) as LeadStatus[];
export const CLOSED_STATUSES: LeadStatus[] = ["converted", "not_interested", "not_reachable", "not_eligible", "joined_elsewhere", "spam"];

export const LEAD_STATUS_TONE: Record<LeadStatus, string> = {
  new: "bg-sky-50 text-sky-800 ring-sky-200",
  attempted_contact: "bg-amber-50 text-amber-800 ring-amber-200",
  contacted: "bg-indigo-50 text-indigo-800 ring-indigo-200",
  interested: "bg-teal-50 text-teal-800 ring-teal-200",
  follow_up_scheduled: "bg-violet-50 text-violet-800 ring-violet-200",
  converted: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  not_interested: "bg-slate-100 text-slate-600 ring-slate-200",
  not_reachable: "bg-slate-100 text-slate-600 ring-slate-200",
  not_eligible: "bg-slate-100 text-slate-600 ring-slate-200",
  joined_elsewhere: "bg-slate-100 text-slate-600 ring-slate-200",
  spam: "bg-red-50 text-red-700 ring-red-200",
};

export const ACTIVITY_TYPES = [
  { value: "call", label: "Call" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "email", label: "Email" },
  { value: "walk_in", label: "Walk-in" },
  { value: "note", label: "Note" },
] as const;

export const ACTIVITY_LABEL: Record<string, string> = {
  call: "Call",
  whatsapp: "WhatsApp",
  email: "Email",
  walk_in: "Walk-in",
  note: "Note",
  status_change: "Status",
  system: "System",
};

export const OUTCOMES = [
  "Answered — interested",
  "Answered — needs time",
  "Answered — not interested",
  "No answer",
  "Busy / call back",
  "Wrong number",
  "Switched off",
  "Message sent",
  "Visited campus",
];

export const PROGRAM_LABEL = { DPT: "DPT", BSN: "BS Nursing" } as const;
export type Program = keyof typeof PROGRAM_LABEL;

/** Format a timestamp for staff screens in Pakistan time. */
export function pkt(ts: string | null | undefined, style: "date" | "datetime" | "time" = "datetime") {
  if (!ts) return "—";
  const d = new Date(ts);
  const opts: Intl.DateTimeFormatOptions =
    style === "date"
      ? { day: "numeric", month: "short", year: "numeric" }
      : style === "time"
        ? { hour: "numeric", minute: "2-digit" }
        : { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" };
  return new Intl.DateTimeFormat("en-PK", { ...opts, timeZone: "Asia/Karachi" }).format(d);
}

export function relative(ts: string | null | undefined) {
  if (!ts) return "—";
  const diff = Date.now() - new Date(ts).getTime();
  const abs = Math.abs(diff);
  const m = Math.round(abs / 60_000);
  const label = m < 60 ? `${m}m` : m < 60 * 24 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d`;
  if (m < 1) return "just now";
  return diff >= 0 ? `${label} ago` : `in ${label}`;
}

/** wa.me link from a 03XXXXXXXXX mobile. */
export function waLink(mobile: string) {
  const digits = mobile.replace(/\D/g, "");
  return `https://wa.me/${digits.startsWith("0") ? `92${digits.slice(1)}` : digits}`;
}
