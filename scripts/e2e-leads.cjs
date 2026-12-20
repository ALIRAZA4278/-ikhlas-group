#!/usr/bin/env node
// Lead-tools test (Dec 2026 developer changes) against a live site.
// Usage: node scripts/e2e-leads.cjs [baseUrl]   (default https://ikhlasedu.com)
// Needs .env.local with SUPABASE_SERVICE_ROLE_KEY. Creates throwaway staff (*@ikhlas.test, never in round-robin)
// and a throwaway student (*@demo.ikhlas.test), then deletes them. Covers: pick up, edit details + history,
// Spam status, Move to next step, student temporary password, delete with reason / Deleted leads / restore,
// role limits and the admin pages.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { createClient } = require("@supabase/supabase-js");
const { createServerClient } = require("@supabase/ssr");

const env = Object.fromEntries(fs.readFileSync(path.join(__dirname, "..", ".env.local"), "utf8").split(/\r?\n/).filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
const U = env.NEXT_PUBLIC_SUPABASE_URL, A = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SITE = (process.argv[2] || "https://ikhlasedu.com").replace(/\/$/, "");
const admin = createClient(U, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const pw = () => "Ld-" + crypto.randomBytes(6).toString("base64url") + "7!Q";
let passed = 0, total = 0;
const check = (name, ok, detail = "") => { total++; if (ok) passed++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`); };

async function login(email, password) {
  const jar = new Map();
  const sb = createServerClient(U, A, { cookies: { getAll: () => [...jar].map(([name, value]) => ({ name, value })), setAll: (l) => l.forEach(({ name, value }) => (value ? jar.set(name, value) : jar.delete(name))) } });
  const r = await sb.auth.signInWithPassword({ email, password });
  const page = async (p) => { const res = await fetch(SITE + p, { headers: { cookie: [...jar].map(([n, v]) => `${n}=${v}`).join("; ") }, redirect: "manual" }); return { status: res.status, loc: res.headers.get("location") || "" }; };
  return { sb, page, error: r.error };
}
async function makeStaff(email, role) {
  const p = pw();
  await admin.from("staff_users").insert({ name: `Test ${role}`, email, role, in_round_robin: false });
  await admin.auth.admin.createUser({ email, password: p, email_confirm: true });
  const s = await login(email, p);
  await s.sb.rpc("link_staff_account");
  return s;
}
async function cleanup() {
  const { data: aps } = await admin.from("applicants").select("id").like("email", "%@demo.ikhlas.test");
  for (const a of aps ?? []) { await admin.from("audit_log").delete().eq("entity_id", a.id); await admin.from("applicants").delete().eq("id", a.id); }
  const { data: st } = await admin.from("staff_users").select("id").like("email", "%@ikhlas.test");
  for (const s of st ?? []) { await admin.from("audit_log").delete().eq("actor_id", s.id); await admin.from("staff_users").delete().eq("id", s.id); }
  const { data } = await admin.auth.admin.listUsers({ perPage: 200 });
  for (const u of data.users) if (/@(demo\.)?ikhlas\.test$/.test(u.email || "")) await admin.auth.admin.deleteUser(u.id);
}

(async () => {
  await cleanup();
  try {
    const M = await makeStaff("lt.manager@ikhlas.test", "manager");
    const O = await makeStaff("lt.officer@ikhlas.test", "officer");
    const O2 = await makeStaff("lt.officer2@ikhlas.test", "officer");

    // Student signs up (same DB path as Apply Now), then made unassigned so an officer can pick it up.
    const SE = "lt.student@demo.ikhlas.test";
    await admin.auth.admin.createUser({ email: SE, email_confirm: true, user_metadata: { kind: "applicant", full_name: "Lead Tools Student", mobile: "03001112233", city: "Karachi", program: "DPT", cnic: "4210112345678", how_heard: "Facebook" } });
    const { data: ap } = await admin.from("applicants").select("id,applicant_no,stage").eq("email", SE).single();
    // Unassign the way a manager would (the service key can't write applicants: its triggers need a staff session).
    const un = await M.sb.rpc("staff_assign_leads", { p_applicants: [ap.id], p_officer: null });
    const { data: un2 } = await admin.from("applicants").select("assigned_officer_id").eq("id", ap.id).single();
    check("test student created and unassigned by manager", !!ap && !un.error && un2.assigned_officer_id === null, un.error?.message || `${ap.applicant_no} ${ap.stage}`);

    // Pick up
    const { data: seen } = await O.sb.from("applicants").select("id").eq("id", ap.id);
    check("officer can see an unassigned lead", seen?.length === 1);
    let r = await O.sb.rpc("staff_claim_lead", { p_applicant: ap.id });
    let { data: row } = await admin.from("applicants").select("*").eq("id", ap.id).single();
    check("officer picks up the lead", !r.error && row.assigned_officer_id, r.error?.message);
    r = await O2.sb.rpc("staff_claim_lead", { p_applicant: ap.id });
    check("second officer can't pick up the same lead", !!r.error, r.error?.message);

    // Edit details + history
    // The app always sends every field (the edit form is pre-filled), so do the same here.
    r = await O.sb.rpc("staff_update_lead", { p_applicant: ap.id, p_full_name: "Lead Tools Edited", p_email: SE, p_mobile: "03001112233", p_cnic: "4210112345678", p_city: "Lahore" });
    ({ data: row } = await admin.from("applicants").select("full_name,city").eq("id", ap.id).single());
    check("officer edits name and city", !r.error && row.full_name === "Lead Tools Edited" && row.city === "Lahore", r.error?.message || JSON.stringify(row));
    const { count: hist } = await admin.from("audit_log").select("*", { count: "exact", head: true }).eq("entity_id", ap.id);
    check("edits are saved in history", hist > 0, `${hist} history rows`);
    r = await O2.sb.rpc("staff_update_lead", { p_applicant: ap.id, p_full_name: "Hacked", p_email: null, p_mobile: null, p_cnic: null, p_city: null });
    check("other officer can't edit someone else's lead", !!r.error, r.error?.message);

    // Spam status via call comment
    r = await O.sb.rpc("staff_log_activity", { p_applicant: ap.id, p_type: "call", p_outcome: "Wrong number", p_note: "test", p_follow_up: null, p_lead_status: "spam" });
    ({ data: row } = await admin.from("applicants").select("lead_status").eq("id", ap.id).single());
    check("call comment + Spam status", !r.error && row.lead_status === "spam", r.error?.message || row.lead_status);
    await O.sb.rpc("staff_log_activity", { p_applicant: ap.id, p_type: "note", p_outcome: null, p_note: "back to contacted", p_follow_up: null, p_lead_status: "contacted" });

    // Move to next step
    r = await O.sb.rpc("staff_next_stage", { p_applicant: ap.id });
    ({ data: row } = await admin.from("applicants").select("stage").eq("id", ap.id).single());
    check("Move to next step works", !r.error && row.stage !== "signed_up", r.error?.message || `now ${row.stage}`);

    // Student temporary password
    const tp = pw();
    r = await O.sb.rpc("staff_set_applicant_password", { p_applicant: ap.id, p_password: tp });
    check("officer sets a temporary password (before first sign-in)", !r.error, r.error?.message);
    const S = await login(SE, tp);
    check("student signs in with the temporary password", !S.error, S.error?.message);
    const { data: temp } = await S.sb.rpc("my_password_is_temporary");
    check("student is marked as must-change-password", temp === true);
    const pg = await S.page("/portal");
    check("portal sends them to choose their own password first", pg.status >= 300 && /welcome/.test(pg.loc), `${pg.status} ${pg.loc}`);
    const { data: login1 } = await O.sb.rpc("staff_portal_login", { p_applicant: ap.id });
    check("staff can see the student's login email, not the password", JSON.stringify(login1 || {}).includes(SE) && !JSON.stringify(login1 || {}).includes(tp), JSON.stringify(login1));
    r = await O.sb.rpc("staff_set_applicant_password", { p_applicant: ap.id, p_password: pw() });
    check("after first sign-in, officer can't reset the password", !!r.error, r.error?.message);

    // Delete / restore
    r = await O.sb.rpc("staff_delete_leads", { p_applicants: [ap.id], p_reason: "test" });
    check("officer can't delete leads", !!r.error, r.error?.message);
    r = await M.sb.rpc("staff_delete_leads", { p_applicants: [ap.id], p_reason: "" });
    check("delete needs a reason", !!r.error, r.error?.message);
    r = await M.sb.rpc("staff_delete_leads", { p_applicants: [ap.id], p_reason: "Automated test" });
    ({ data: row } = await admin.from("applicants").select("deleted_at,delete_reason").eq("id", ap.id).single());
    check("manager deletes with a reason (soft delete)", !r.error && row.deleted_at && row.delete_reason === "Automated test", r.error?.message);
    const { data: list } = await M.sb.rpc("staff_deleted_leads");
    check("lead shows on Deleted leads", (list || []).some((x) => x.id === ap.id));
    const { data: hidden } = await O.sb.from("applicants").select("id").eq("id", ap.id);
    check("deleted lead hidden from officer", (hidden || []).length === 0);
    r = await M.sb.rpc("staff_restore_lead", { p_applicant: ap.id });
    ({ data: row } = await admin.from("applicants").select("deleted_at").eq("id", ap.id).single());
    check("manager restores the lead", !r.error && row.deleted_at === null, r.error?.message);

    // Pages
    for (const p of ["/admin/leads", `/admin/leads/${ap.id}`, "/admin/leads/deleted"]) { const x = await M.page(p); check(`manager opens ${p.replace(ap.id, "<lead>")}`, x.status === 200, `HTTP ${x.status} ${x.loc}`); }
    const od = await O.page("/admin/leads/deleted");
    check("officer kept out of Deleted leads", od.status !== 200 || /denied/.test(od.loc), `HTTP ${od.status} ${od.loc}`);
    const ol = await O.page(`/admin/leads/${ap.id}`);
    check("officer opens their lead", ol.status === 200, `HTTP ${ol.status} ${ol.loc}`);
  } catch (e) {
    check("script", false, e.stack);
  } finally {
    await cleanup();
    console.log(`\n${passed}/${total} passed`);
    process.exit(passed === total ? 0 : 1);
  }
})();
