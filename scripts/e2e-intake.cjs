#!/usr/bin/env node
// Phone-intake pipeline test against a live site: staff take a student from sign-up to admission confirmed.
// Usage: node scripts/e2e-intake.cjs [baseUrl]   (default https://ikhlasedu.com)
// Needs .env.local with SUPABASE_SERVICE_ROLE_KEY. Throwaway staff (*@ikhlas.test, never in round-robin) and a
// throwaway student (*@demo.ikhlas.test), all deleted at the end, including uploaded files.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { createClient } = require("@supabase/supabase-js");
const { createServerClient } = require("@supabase/ssr");

const env = Object.fromEntries(fs.readFileSync(path.join(__dirname, "..", ".env.local"), "utf8").split(/\r?\n/).filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
const U = env.NEXT_PUBLIC_SUPABASE_URL, A = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SITE = (process.argv[2] || "https://ikhlasedu.com").replace(/\/$/, "");
const admin = createClient(U, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const pw = () => "In-" + crypto.randomBytes(6).toString("base64url") + "5!Z";
let passed = 0, total = 0;
const check = (name, ok, detail = "") => { total++; if (ok) passed++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`); };
const PDF = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

async function login(email, password) {
  const jar = new Map();
  const sb = createServerClient(U, A, { cookies: { getAll: () => [...jar].map(([name, value]) => ({ name, value })), setAll: (l) => l.forEach(({ name, value }) => (value ? jar.set(name, value) : jar.delete(name))) } });
  const r = await sb.auth.signInWithPassword({ email, password });
  const page = async (p) => { const res = await fetch(SITE + p, { headers: { cookie: [...jar].map(([n, v]) => `${n}=${v}`).join("; ") }, redirect: "manual" }); return { status: res.status, loc: res.headers.get("location") || "", text: res.status === 200 ? await res.text() : "" }; };
  return { sb, page, error: r.error };
}
async function makeStaff(email, role) {
  const p = pw();
  const { data } = await admin.from("staff_users").insert({ name: `Intake ${role}`, email, role, in_round_robin: false }).select("id").single();
  await admin.auth.admin.createUser({ email, password: p, email_confirm: true });
  const s = await login(email, p);
  await s.sb.rpc("link_staff_account");
  return { ...s, id: data.id };
}
async function cleanup() {
  const { data: aps } = await admin.from("applicants").select("id").like("email", "%@demo.ikhlas.test");
  for (const a of aps ?? []) {
    for (const b of ["photos", "documents", "receipts"]) { const { data: l } = await admin.storage.from(b).list(a.id); if (l?.length) await admin.storage.from(b).remove(l.map((f) => `${a.id}/${f.name}`)); }
    await admin.from("audit_log").delete().eq("entity_id", a.id); await admin.from("applicants").delete().eq("id", a.id);
  }
  const { data: st } = await admin.from("staff_users").select("id").like("email", "%@ikhlas.test");
  for (const s of st ?? []) { await admin.from("audit_log").delete().eq("actor_id", s.id); await admin.from("staff_users").delete().eq("id", s.id); }
  const { data } = await admin.auth.admin.listUsers({ perPage: 200 });
  for (const u of data.users) if (/@(demo\.)?ikhlas\.test$/.test(u.email || "")) await admin.auth.admin.deleteUser(u.id);
}
const stage = async (id) => (await admin.from("applicants").select("stage,lead_status").eq("id", id).single()).data;

async function uploadDoc(sb, id, type) {
  const isPhoto = type === "photo";
  const bucket = isPhoto ? "photos" : "documents";
  const file = `${id}/${type}-${Date.now()}${Math.floor(Math.random() * 1000)}.${isPhoto ? "png" : "pdf"}`;
  const up = await sb.storage.from(bucket).upload(file, isPhoto ? PNG : PDF, { contentType: isPhoto ? "image/png" : "application/pdf" });
  if (up.error) return { error: up.error, path: null };
  const r = await sb.rpc("staff_save_document", { p_applicant: id, p_doc_type: type, p_file_path: `${bucket}/${file}` });
  return { error: r.error, path: `${bucket}/${file}` };
}

(async () => {
  await cleanup();
  try {
    const M = await makeStaff("in.manager@ikhlas.test", "manager");
    const O = await makeStaff("in.officer@ikhlas.test", "officer");
    const AC = await makeStaff("in.accounts@ikhlas.test", "accounts");

    const SE = "in.student@demo.ikhlas.test";
    await admin.auth.admin.createUser({ email: SE, email_confirm: true, user_metadata: { kind: "applicant", full_name: "Intake Student", mobile: "03004445566", city: "Karachi", program: "BSN", cnic: "4210198765432" } });
    const { data: ap } = await admin.from("applicants").select("id,applicant_no").eq("email", SE).single();
    const as = await M.sb.rpc("staff_assign_leads", { p_applicants: [ap.id], p_officer: O.id });
    check("manager assigns the lead to the officer", !as.error, as.error?.message || ap.applicant_no);

    // Admission form filled by staff on a call (program changed BSN -> DPT before submission)
    let r = await O.sb.rpc("staff_save_application", {
      p_applicant: ap.id, p_program: "DPT",
      p_personal: { father_name: "Test Father", dob: "2006-03-10", gender: "female", marital_status: "single", nationality: "Pakistani", _experience_reviewed: "true" },
      p_contact: { permanent_address: "Block 4-A, Gulshan-e-Iqbal, Karachi", whatsapp: "03004445566" },
      p_academics: [
        { level: "matric", board: "BSEK", board_city: "karachi", year: 2022, roll_no: "11111", marks_obtained: 950, total_marks: 1100 },
        { level: "inter", board: "BIEK", board_city: "interior_sindh", year: 2024, roll_no: "22222", marks_obtained: 820, total_marks: 1100 },
      ],
      p_employment: [{ organization: "Clinic", position: "Volunteer", duration: "3 months", responsibilities: "Front desk" }],
    });
    const { data: a1 } = await admin.from("applicants").select("program,stage").eq("id", ap.id).single();
    const { data: app1 } = await admin.from("applications").select("percent_complete,personal").eq("applicant_id", ap.id).single();
    check("officer fills the admission form", !r.error && a1.stage === "form_in_progress" && app1.personal.father_name === "Test Father", r.error?.message || `${a1.stage}, ${app1.percent_complete}%`);
    check("program can change before submission", a1.program === "DPT", a1.program);
    const { count: acad } = await admin.from("academic_records").select("*", { count: "exact", head: true }).eq("applicant_id", ap.id);
    check("academic records saved", acad === 2, `${acad}`);
    r = await O.sb.rpc("staff_save_application", { p_applicant: ap.id, p_program: "DPT", p_personal: {}, p_contact: {}, p_academics: [{ level: "matric", board: "X", board_city: "karachi", year: 2022, roll_no: "1", marks_obtained: 1200, total_marks: 1100 }], p_employment: [] });
    check("bad marks are rejected", !!r.error, r.error?.message);

    // Move to: blocked until documents are in
    r = await O.sb.rpc("staff_next_stage", { p_applicant: ap.id });
    check("can't submit while documents are missing", !!r.error && /missing/i.test(r.error.message), r.error?.message?.slice(0, 110));

    // Documents uploaded by staff
    const { data: prog } = await O.sb.rpc("applicant_progress_for_staff", { p_applicant: ap.id });
    const required = prog?.required_docs ?? [];
    let fails = [];
    for (const t of required) { const u = await uploadDoc(O.sb, ap.id, t); if (u.error) fails.push(`${t}: ${u.error.message}`); }
    check(`officer uploads ${required.length} required documents`, required.length > 0 && fails.length === 0, fails.join("; ") || required.join(", "));
    const other = await uploadDoc(O.sb, ap.id, "other_document");
    check("new 'Other document' slot works", !other.error, other.error?.message);
    const firstCnic = (await admin.from("documents").select("file_path").eq("applicant_id", ap.id).eq("doc_type", "cnic_copy").single()).data.file_path;
    const rep = await uploadDoc(O.sb, ap.id, "cnic_copy");
    const { data: audit } = await admin.from("audit_log").select("from_value,to_value").eq("entity_id", ap.id).eq("action", "document:cnic_copy").order("created_at", { ascending: false }).limit(1);
    check("replacing a document keeps the old path in history", !rep.error && audit?.[0]?.from_value === firstCnic && audit[0].to_value === rep.path, rep.error?.message);
    const bad = await O.sb.storage.from("documents").upload(`${ap.id}/evil-1.html`, Buffer.from("<b>"), { contentType: "text/html" });
    check("non PDF/JPG/PNG upload rejected", !!bad.error, bad.error?.message);

    // Move to -> form submitted
    r = await O.sb.rpc("staff_next_stage", { p_applicant: ap.id });
    const { data: app2 } = await admin.from("applications").select("locked,submitted_at,percent_complete").eq("applicant_id", ap.id).single();
    check("Move to -> Form submitted (form locked, 100%)", !r.error && r.data === "form_submitted" && app2.locked && app2.percent_complete === 100, r.error?.message || r.data);
    r = await O.sb.rpc("staff_next_stage", { p_applicant: ap.id });
    check("Move to stops at Form submitted", !!r.error, r.error?.message);
    r = await O.sb.rpc("staff_save_application", { p_applicant: ap.id, p_program: "BSN", p_personal: {}, p_contact: {}, p_academics: [], p_employment: [] });
    check("program can't change after submission", !!r.error && /program/i.test(r.error.message), r.error?.message);
    r = await O.sb.rpc("staff_save_application", { p_applicant: ap.id, p_program: "DPT", p_personal: { mother_name: "Test Mother" }, p_contact: {}, p_academics: [], p_employment: [] });
    const { data: app3 } = await admin.from("applications").select("personal").eq("applicant_id", ap.id).single();
    check("staff can still edit details after submission", !r.error && app3.personal.mother_name === "Test Mother", r.error?.message);

    // Fee receipt uploaded by staff
    const rfile = `${ap.id}/receipt-${Date.now()}.pdf`;
    const up = await O.sb.storage.from("receipts").upload(rfile, PDF, { contentType: "application/pdf" });
    r = await O.sb.rpc("staff_save_receipt", { p_applicant: ap.id, p_file_path: `receipts/${rfile}`, p_transaction_id: "TXN-INTAKE-1", p_amount: 2500, p_paid_on: new Date().toISOString().slice(0, 10), p_bank: "HBL" });
    check("officer uploads the fee receipt -> Fee submitted", !up.error && !r.error && (await stage(ap.id)).stage === "fee_submitted", up.error?.message || r.error?.message);
    const { data: pay } = await admin.from("payments").select("id,status").eq("applicant_id", ap.id).eq("status", "submitted").single();
    r = await O.sb.rpc("staff_review_payment", { p_payment: pay.id, p_approve: true, p_reason: null });
    check("officer can't verify the payment", !!r.error, r.error?.message);
    const acp = await AC.page("/admin/payments");
    check("accounts sees the receipt in the payment queue", acp.status === 200 && acp.text.includes("TXN-INTAKE-1"), `HTTP ${acp.status}`);
    r = await AC.sb.rpc("staff_review_payment", { p_payment: pay.id, p_approve: true, p_reason: null });
    check("accounts verifies -> Fee verified", !r.error && (await stage(ap.id)).stage === "fee_verified", r.error?.message);

    // Manager finishes
    const t1 = await M.sb.rpc("staff_set_stage", { p_applicant: ap.id, p_stage: "test_interview" });
    const t2 = await M.sb.rpc("staff_set_stage", { p_applicant: ap.id, p_stage: "admission_confirmed" });
    const fin = await stage(ap.id);
    check("manager: Test/interview -> Admission confirmed (lead Converted)", !t1.error && !t2.error && fin.stage === "admission_confirmed" && fin.lead_status === "converted", t1.error?.message || t2.error?.message || JSON.stringify(fin));

    // Staff can open the files (signed URL)
    const { data: doc } = await M.sb.from("documents").select("file_path").eq("applicant_id", ap.id).eq("doc_type", "photo").single();
    const [b, ...rest] = doc.file_path.split("/");
    const su = await M.sb.storage.from(b).createSignedUrl(rest.join("/"), 600);
    check("manager views a document via signed URL", !su.error && (await fetch(su.data.signedUrl)).status === 200, su.error?.message);
    const pub = await fetch(`${U}/storage/v1/object/public/${doc.file_path}`);
    check("documents are not public", pub.status >= 400, `HTTP ${pub.status}`);

    // History
    const { data: acts } = await admin.from("lead_activities").select("note").eq("applicant_id", ap.id);
    check("every step is in the lead history", (acts || []).length >= 8, `${acts?.length} entries`);
    const lp = await M.page(`/admin/leads/${ap.id}`);
    check("lead page shows the completed lead", lp.status === 200 && lp.text.includes(ap.applicant_no), `HTTP ${lp.status}`);
  } catch (e) {
    check("script", false, e.stack);
  } finally {
    await cleanup();
    const { count } = await admin.from("applicants").select("*", { count: "exact", head: true }).like("email", "%ikhlas.test");
    console.log(`\n${passed}/${total} passed · test data left: ${count}`);
    process.exit(passed === total ? 0 : 1);
  }
})();
