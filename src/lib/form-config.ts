// Shared (client + server) config for the admission form.

export const FORM_STEPS = [
  { n: 1, slug: "personal", title: "Program & personal", short: "Personal" },
  { n: 2, slug: "contact", title: "Contact details", short: "Contact" },
  { n: 3, slug: "academics", title: "Academic record", short: "Academics" },
  { n: 4, slug: "experience", title: "Work experience", short: "Experience" },
  { n: 5, slug: "documents", title: "Documents & photo", short: "Documents" },
  { n: 6, slug: "review", title: "Review & submit", short: "Review" },
] as const;

export type StepSlug = (typeof FORM_STEPS)[number]["slug"];
export const stepBySlug = (s: string) => FORM_STEPS.find((x) => x.slug === s);

export type Progress = {
  steps: number[];
  percent: number;
  required_docs: string[];
  missing: Record<"1" | "2" | "3" | "4" | "5" | "6", string[]>;
};

export const DOC_TYPES: Record<string, { label: string; hint?: string; bucket: "photos" | "documents"; images?: boolean }> = {
  photo: { label: "Passport-size photo", hint: "Recent, plain light background. JPG or PNG.", bucket: "photos", images: true },
  matric_certificate: { label: "Matric certificate", bucket: "documents" },
  matric_marksheet: { label: "Matric marksheet", bucket: "documents" },
  inter_certificate: { label: "Intermediate certificate", bucket: "documents" },
  inter_marksheet: { label: "Intermediate marksheet", bucket: "documents" },
  hssc_verified: { label: "Board-verified F.Sc / HSSC marksheet", bucket: "documents" },
  cnic_copy: { label: "Your CNIC / B-Form", hint: "Front and back in one file if possible.", bucket: "documents" },
  guardian_cnic: { label: "Father's / guardian's CNIC", bucket: "documents" },
  domicile: { label: "Domicile", bucket: "documents" },
  character_certificate: { label: "Character certificate", bucket: "documents" },
  migration_certificate: { label: "Migration certificate", hint: "Required because of your HSSC board.", bucket: "documents" },
  experience_certificate: { label: "Experience certificate", hint: "Optional — only if you listed work experience.", bucket: "documents" },
  other_document: { label: "Other document", hint: "Anything else admissions asked for.", bucket: "documents" },
};

export const BOARD_CITY = [
  { value: "karachi", label: "Karachi (BIEK / Aga Khan / Federal in Karachi)" },
  { value: "interior_sindh", label: "Interior Sindh (Hyderabad, Sukkur, Larkana, Mirpurkhas, Shaheed Benazirabad)" },
  { value: "other_pakistan", label: "Other province / Federal board outside Sindh" },
  { value: "overseas", label: "Cambridge / overseas / IBCC equivalence" },
];

export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const ACCEPT_DOCS = "application/pdf,image/jpeg,image/png";
export const ACCEPT_PHOTO = "image/jpeg,image/png";

export const LEVELS = [
  { level: "matric", label: "Matric / O-Level", required: true },
  { level: "inter", label: "Intermediate / A-Level", required: true },
  { level: "diploma", label: "Diploma (if any)", required: false },
  { level: "other", label: "Other", required: false },
] as const;

export type Level = (typeof LEVELS)[number]["level"];

export type AcademicRow = {
  level: Level;
  board: string | null;
  board_city: string | null;
  year: number | null;
  roll_no: string | null;
  marks_obtained: number | null;
  total_marks: number | null;
  percentage?: number | null;
  result_awaited: boolean;
};

export type EmploymentRow = {
  id?: string;
  organization: string | null;
  position: string | null;
  duration: string | null;
  responsibilities: string | null;
};

export type DocumentRow = {
  doc_type: string;
  file_path: string;
  status: "uploaded" | "approved" | "reupload_requested";
  review_note: string | null;
  created_at: string;
};
