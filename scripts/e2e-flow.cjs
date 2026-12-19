#!/usr/bin/env node
// Full user-flow test against a live site. Usage: node scripts/e2e-flow.cjs [baseUrl]   (default https://ikhlasedu.com)
// Needs .env.local with SUPABASE_SERVICE_ROLE_KEY. Creates throwaway accounts (*@demo.ikhlas.test, *@ikhlas.test)
// on the real Supabase project and deletes them again at the end. Covers sign-up, email-link landing, set password,
// login, portal, logout, forgot password, staff temporary password, roles and staff email link.
const fs = require("fs");
const crypto = require("crypto");
const { createClient } = require("@supabase/supabase-js");
const { createServerClient } = require("@supabase/ssr");

const env = Object.fromEntries(fs.readFileSync(require("path").join(__dirname, "..", ".env.local"), "utf8").split(/\r?\n/).filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
const U = env.NEXT_PUBLIC_SUPABASE_URL, A = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SITE = (process.argv[2] || "https://ikhlasedu.com").replace(/\/$/, "");
const admin = createClient(U, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const STU = "flow.student@demo.ikhlas.test", STAFF = "flow.staff@ikhlas.test";
const pw = () => "Fl-" + crypto.randomBytes(6).toString("base64url") + "9!A";
const out = [];
const check = (name, ok, detail = "") => { out.push(ok); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`); };

// cookie jar over raw fetch
class Jar {
  constructor() { this.c = new Map(); }
  header() { return [...this.c].map(([k, v]) => `${k}=${v}`).join("; "); }
  take(res) { for (const sc of res.headers.getSetCookie?.() ?? []) { const [kv, ...attrs] = sc.split(";"); const i = kv.indexOf("="); const k = kv.slice(0, i).trim(), v = kv.slice(i + 1); const expired = attrs.some((a) => /max-age=0/i.test(a) || /expires=thu, 01 jan 1970/i.test(a)); if (!v || expired) this.c.delete(k); else this.c.set(k, v); } }
  async get(p, method = "GET") { const r = await fetch(SITE + p, { method, headers: { cookie: this.header() }, redirect: "manual" }); this.take(r); return r; }
}
async function ssrLogin(email, password) {
  const jar = new Jar();
  const sb = createServerClient(U, A, { cookies: { getAll: () => [...jar.c].map(([name, value]) => ({ name, value })), setAll: (l) => l.forEach(({ name, value }) => (value ? jar.c.set(name, value) : jar.c.delete(name))) } });
  const r = await sb.auth.signInWithPassword({ email, password });
  return { jar, sb, error: r.error };
}
const loc = (r) => r.headers.get("location") || "";

async function cleanup() {
  const { data: aps } = await admin.from("applicants").select("id").like("email", "%@demo.ikhlas.test");
  for (const a of aps ?? []) { await admin.from("audit_log").delete().eq("entity_id", a.id); await admin.from("applicants").delete().eq("id", a.id); }
  const { data: st } = await admin.from("staff_users").select("id").like("email", "%@ikhlas.test");
  for (const s of st ?? []) await admin.from("staff_users").delete().eq("id", s.id);
  const { data } = await admin.auth.admin.listUsers({ perPage: 200 });
  for (const u of data.users) if (/@(demo\.)?ikhlas\.test$/.test(u.email || "")) await admin.auth.admin.deleteUser(u.id);
}

(async () => {
  await cleanup();
  try {
    // Public pages
    for (const p of ["/", "/apply", "/apply/thank-you", "/login", "/login?mode=reset", "/admin/login"]) { const r = await fetch(SITE + p); check(`page ${p}`, r.status === 200, `HTTP ${r.status}`); }

    // 1. Sign-up (same path as Apply Now: auth user with applicant metadata -> DB trigger)
    const su = await admin.auth.admin.createUser({ email: STU, email_confirm: true, user_metadata: { kind: "applicant", full_name: "Flow Test Student", mobile: "03001234567", city: "Karachi", program: "BSN", how_heard: "Facebook" } });
    const { data: ap } = await admin.from("applicants").select("id,applicant_no,stage,lead_status").eq("email", STU).maybeSingle();
    check("sign-up creates student record", !su.error && ap && /^IGC-26-\d{4}$/.test(ap.applicant_no), ap ? `${ap.applicant_no}, ${ap.stage}/${ap.lead_status}` : su.error?.message);
    const { data: exists } = await createClient(U, A, { auth: { persistSession: false } }).rpc("applicant_exists", { p_email: STU, p_mobile: "03999999999" });
    check("duplicate sign-up detected", exists === true);

    // 2. Email link landing (what the student clicks in the sign-up email)
    const ml = await admin.auth.admin.generateLink({ type: "magiclink", email: STU });
    const j = new Jar();
    let r = await j.get(`/auth/confirm?token_hash=${ml.data.properties.hashed_token}&type=magiclink&next=/portal/welcome`);
    check("email link -> lands on ikhlasedu.com/portal/welcome", r.status >= 300 && r.status < 400 && loc(r) === `${SITE}/portal/welcome` && j.c.size > 0, `${r.status} ${loc(r)}`);
    r = await j.get("/portal/welcome");
    check("set-password page opens after email link", r.status === 200, `HTTP ${r.status}`);

    // 3. Set password + activate portal (what the welcome page does)
    const p1 = pw();
    await admin.auth.admin.updateUserById(su.data.user.id, { password: p1 });
    let L = await ssrLogin(STU, p1);
    await L.sb.rpc("mark_portal_activated");
    const { data: ap2 } = await admin.from("applicants").select("stage").eq("id", ap.id).single();
    check("portal activated after setting password", ap2.stage === "portal_activated", ap2.stage);

    // 4. Password login + portal
    check("student login with password", !L.error, L.error?.message);
    for (const p of ["/portal", "/portal/form/personal", "/portal/form/documents"]) { const x = await L.jar.get(p); check(`student opens ${p}`, x.status === 200, `HTTP ${x.status} ${loc(x)}`); }
    let x = await L.jar.get("/admin");
    check("student blocked from /admin", x.status >= 300 && /admin\/login/.test(loc(x)), loc(x));

    // 5. Logout
    x = await L.jar.get("/auth/signout", "POST");
    check("student logout -> ikhlasedu.com/login", loc(x) === `${SITE}/login`, `${x.status} ${loc(x)}`);
    x = await L.jar.get("/portal");
    check("after logout, portal asks to log in", x.status >= 300 && /\/login/.test(loc(x)), loc(x));

    // 6. Forgot password (reset email link)
    const rl = await admin.auth.admin.generateLink({ type: "recovery", email: STU });
    const j2 = new Jar();
    r = await j2.get(`/auth/confirm?token_hash=${rl.data.properties.hashed_token}&type=recovery&next=${encodeURIComponent("/portal/welcome?reset=1")}`);
    check("reset link -> lands on set-new-password page", loc(r) === `${SITE}/portal/welcome?reset=1`, `${r.status} ${loc(r)}`);
    r = await j2.get("/portal/welcome?reset=1");
    check("reset page opens", r.status === 200, `HTTP ${r.status}`);
    const p2 = pw();
    const sbReset = createServerClient(U, A, { cookies: { getAll: () => [...j2.c].map(([name, value]) => ({ name, value })), setAll: () => {} } });
    const upd = await sbReset.auth.updateUser({ password: p2 });
    check("new password saved from reset session", !upd.error, upd.error?.message);
    check("old password no longer works", !!(await ssrLogin(STU, p1)).error);
    check("new password works", !(await ssrLogin(STU, p2)).error);

    // 7. Bad / used link handling
    r = await new Jar().get(`/auth/confirm?token_hash=${rl.data.properties.hashed_token}&type=recovery&next=/portal`);
    check("used reset link -> friendly error on ikhlasedu.com", loc(r).startsWith(`${SITE}/login?error=`), loc(r));

    // 8. Staff: added with a temporary password -> logs in -> admin
    const sp = pw();
    await admin.from("staff_users").insert({ name: "Flow Test Staff", email: STAFF, role: "viewer", in_round_robin: false });
    await admin.auth.admin.createUser({ email: STAFF, password: sp, email_confirm: true });
    const S = await ssrLogin(STAFF, sp);
    const { data: role } = await S.sb.rpc("link_staff_account");
    check("staff login with temporary password", !S.error && role === "viewer", S.error?.message || `role=${role}`);
    for (const p of ["/admin", "/admin/leads", "/admin/account"]) { const y = await S.jar.get(p); check(`staff opens ${p}`, y.status === 200, `HTTP ${y.status} ${loc(y)}`); }
    let y = await S.jar.get("/admin/staff");
    check("viewer kept out of Staff page", y.status >= 300 && /denied/.test(loc(y)), loc(y));
    y = await S.jar.get("/auth/signout?to=admin", "POST");
    check("staff logout -> ikhlasedu.com/admin/login", loc(y) === `${SITE}/admin/login`, loc(y));

    // 9. Staff email-link landing
    const sl = await admin.auth.admin.generateLink({ type: "magiclink", email: STAFF });
    r = await new Jar().get(`/auth/confirm?token_hash=${sl.data.properties.hashed_token}&type=magiclink&next=${encodeURIComponent(SITE + "/auth/callback?next=/admin/account?welcome=1")}`);
    check("staff email link -> lands in admin", loc(r) === `${SITE}/admin/account?welcome=1`, loc(r));
  } catch (e) {
    check("script", false, e.stack);
  } finally {
    await cleanup();
    const { count } = await admin.from("applicants").select("*", { count: "exact", head: true }).like("email", "%ikhlas.test");
    console.log(`\n${out.filter(Boolean).length}/${out.length} passed · test data left: ${count}`);
  }
})();
