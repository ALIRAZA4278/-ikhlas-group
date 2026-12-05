import { BOARD_CITY, LEVELS, type AcademicRow, type EmploymentRow } from "@/lib/form-config";

export type SummarySection = { step: number; slug: string; title: string; rows: [string, string][] };

type Input = {
  applicant: { program: "DPT" | "BSN"; full_name: string; cnic: string | null; mobile: string; email: string };
  personal: Record<string, string>;
  contact: Record<string, string>;
  academics: AcademicRow[];
  employment: EmploymentRow[];
};

/** Steps 1–4 of the admission form as label/value rows. Used by the applicant review step and the admin lead page. */
export function applicationSummary({ applicant, personal: p, contact: c, academics, employment }: Input): SummarySection[] {
  return [
    {
      step: 1,
      slug: "personal",
      title: "Program & personal",
      rows: [
        ["Program", applicant.program === "DPT" ? "Doctor of Physical Therapy" : "BS Nursing"],
        ["Full name", applicant.full_name],
        ["CNIC / B-Form", applicant.cnic ?? ""],
        ["Date of birth", p.dob ?? ""],
        ["Gender", p.gender ?? ""],
        ["Marital status", p.marital_status ?? ""],
        ["Father's / guardian's name", p.father_name ?? ""],
        ["Mother's name", p.mother_name ?? ""],
        ["Nationality", p.nationality ?? ""],
        ["Domicile", p.domicile ?? ""],
      ],
    },
    {
      step: 2,
      slug: "contact",
      title: "Contact",
      rows: [
        ["Permanent address", c.permanent_address ?? ""],
        ["Present address", c.same_as_permanent === "true" ? "Same as permanent" : (c.present_address ?? "")],
        ["Mobile", applicant.mobile],
        ["WhatsApp", c.whatsapp ?? ""],
        ["Email", applicant.email],
        ["Guardian mobile", c.guardian_mobile ?? ""],
        ["Emergency contact", [c.emergency_name, c.emergency_relation, c.emergency_phone].filter(Boolean).join(" · ")],
      ],
    },
    {
      step: 3,
      slug: "academics",
      title: "Academics",
      rows: LEVELS.flatMap(({ level, label }) => {
        const r = academics.find((a) => a.level === level);
        if (!r) return level === "matric" || level === "inter" ? [[label, ""] as [string, string]] : [];
        const city = BOARD_CITY.find((b) => b.value === r.board_city)?.label.split(" (")[0];
        const marks = r.result_awaited
          ? "Result awaited"
          : `${r.marks_obtained ?? "?"}/${r.total_marks ?? "?"}${r.percentage != null ? ` (${r.percentage}%)` : ""}`;
        return [[label, [r.board, city, r.year, r.roll_no && `Roll ${r.roll_no}`, marks].filter(Boolean).join(" · ")] as [string, string]];
      }),
    },
    {
      step: 4,
      slug: "experience",
      title: "Experience",
      rows: employment.length
        ? employment.map((e, i) => [`Position ${i + 1}`, [e.position, e.organization, e.duration].filter(Boolean).join(" · ")] as [string, string])
        : [["Work experience", "None"]],
    },
  ];
}
