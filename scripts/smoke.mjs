#!/usr/bin/env node
// Post-deploy smoke test. Usage: node scripts/smoke.mjs [baseUrl]   (default https://ikhlasedu.com)
// Read-only: no accounts are created. Exits 1 if anything fails.
// Guards against regressions we have hit before: redirects to localhost (Dec 2026),
// broken public pages, missing favicon / Meta Pixel, protected pages left open.

const BASE = (process.argv[2] || process.env.SMOKE_BASE || "https://ikhlasedu.com").replace(/\/$/, "");
const HOST = new URL(BASE).host;
let failed = 0;
const ok = (name, pass, detail = "") => {
  if (!pass) failed++;
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  — ${detail}` : ""}`);
};
const get = (p, init = {}) => fetch(BASE + p, { redirect: "manual", ...init });
const sameHost = (loc) => {
  try {
    return new URL(loc, BASE).host === HOST;
  } catch {
    return false;
  }
};
const noLocal = (s) => !/localhost|127\.0\.0\.1|:3003/.test(s);

const pages = ["/", "/about", "/programs", "/programs/dpt", "/programs/bs-nursing", "/admissions", "/faculty", "/management", "/campus-life", "/contact", "/apply", "/apply/thank-you", "/login", "/admin/login"];
for (const p of pages) {
  const r = await get(p);
  const html = r.status === 200 ? await r.text() : "";
  ok(`page ${p}`, r.status === 200 && noLocal(html), `HTTP ${r.status}${noLocal(html) ? "" : " (contains localhost)"}`);
}

for (const [p, to] of [["/portal", "/login"], ["/portal/form/personal", "/login"], ["/admin", "/admin/login"], ["/admin/leads", "/admin/login"], ["/admin/staff", "/admin/login"]]) {
  const r = await get(p);
  const loc = r.headers.get("location") || "";
  ok(`${p} needs login`, r.status >= 300 && r.status < 400 && sameHost(loc) && new URL(loc, BASE).pathname === to, `${r.status} ${loc}`);
}

for (const [label, p, method] of [
  ["student logout", "/auth/signout", "POST"],
  ["staff logout", "/auth/signout?to=admin", "POST"],
  ["email link (callback)", "/auth/callback", "GET"],
  ["email link (confirm)", "/auth/confirm", "GET"],
]) {
  const r = await get(p, { method });
  const loc = r.headers.get("location") || "";
  ok(`${label} stays on ${HOST}`, r.status >= 300 && r.status < 400 && sameHost(loc) && noLocal(loc), `${r.status} ${loc}`);
}

for (const f of ["/favicon.ico", "/icon.png", "/apple-icon.png", "/robots.txt", "/sitemap.xml"]) {
  const r = await get(f);
  ok(`file ${f}`, r.status === 200, `HTTP ${r.status}`);
}

const home = await (await get("/")).text();
ok("Meta Pixel on public pages", home.includes("facebook.com/tr?id="));
const adminLogin = await (await get("/admin/login")).text();
ok("Meta Pixel not on admin", !adminLogin.includes("facebook.com/tr?id="));

console.log(`\n${failed ? `${failed} CHECK(S) FAILED` : "All smoke checks passed"} — ${BASE}`);
process.exit(failed ? 1 : 0);
