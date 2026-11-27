#!/usr/bin/env node
/* ============================================================
   أول تحميل بعد نوم الخادم — KANAF-ORD-0021 §2.4.

   يشغّل بناءً (dist/) في Chromium، والخادم مُحاكى، ويقيس ما يراه المستخدم
   في كل حالة: يقرأ الشاشة كل ربع ثانية (رسالة الخطأ؟ مؤشر التحميل؟) ويسجّل
   وقت كل طلب إلى الكتالوج.

     A  أول طلب يفشل اتصاله ثم ينجح ما بعده (الخادم يستيقظ)
     B  كل الطلبات تفشل اتصالاً (الخادم معطّل فعلاً)
     C  الخادم يرد 503 (رد حقيقي من الخادم: لا إعادة)
     D  أول طلب يعلق حتى المهلة (20 ث، بساعة مُقدَّمة) ثم ينجح ما بعده
     E  استعادة الجلسة: /api/auth/me يفشل اتصاله مرة ثم ينجح

   الاستعمال: node test/first-load.browser.mjs <dist> [مجلد الأدلة]
   رمز الخروج غير صفري إن خالف سلوكٌ المتوقَّعَ له.
   ============================================================ */
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.resolve(process.argv[2] || path.join(ROOT, "dist"));
const OUT = path.resolve(process.argv[3] || path.join(ROOT, "test-results", "first-load"));
fs.mkdirSync(OUT, { recursive: true });
const require = createRequire(import.meta.url);
let playwright;
try { playwright = require(require.resolve("playwright", { paths: [path.join(ROOT, "e2e")] })); }
catch { playwright = require("playwright"); }
const { chromium } = playwright;

const server = http.createServer((req, res) => {
  let f = path.join(DIST, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, "index.html");
  res.writeHead(200, { "Cache-Control": "no-store", "Content-Type": f.endsWith(".js") ? "text/javascript" : f.endsWith(".css") ? "text/css" : f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const APP = `http://127.0.0.1:${server.address().port}/`;

const ERROR_TEXT = "ما قدرنا نحمّل المحتوى";
const LOADING_TEXT = "جاري تحميل المحتوى";
const CATALOG = { types: { journey: {}, overlay: {}, notebook: {} } };
const USER = { id: "u1", name: "سارة", email: "sara@example.test", emailVerified: true };

/* plan(n) يقرر مصير الطلب رقم n إلى المسار: "fail" | "hang" | رمز HTTP */
async function run(browser, id, { catalogPlan, mePlan = () => 200, signedIn = false, clock = false, watchMs }) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", locale: "ar-SA" });
  const t0 = Date.now();
  const log = [];
  const counts = {};
  await ctx.route("**/*", (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === "127.0.0.1") return route.continue();
    if (u.host !== "kanaf-server.onrender.com") return route.fulfill({ status: 204, body: "" });
    const n = (counts[u.pathname] = (counts[u.pathname] || 0) + 1);
    const plan = u.pathname === "/api/content/catalog" ? catalogPlan(n) : u.pathname === "/api/auth/me" ? mePlan(n) : 200;
    if (u.pathname === "/api/content/catalog" || u.pathname === "/api/auth/me") log.push({ at: Date.now() - t0, path: u.pathname, n, plan });
    if (plan === "fail") return route.abort("connectionreset");
    if (plan === "hang") return; // لا رد: ينتظر حتى تنتهي مهلة الطلب في الصفحة
    const body = u.pathname === "/api/content/catalog" ? (plan === 200 ? CATALOG : { error: "unavailable" })
      : u.pathname === "/api/auth/me" ? (plan === 200 ? { user: USER } : { error: "unavailable" }) : {};
    return route.fulfill({ status: plan, contentType: "application/json", body: JSON.stringify(body) });
  });
  if (signedIn) await ctx.addInitScript(() => localStorage.setItem("kanaf.auth.v1", JSON.stringify({ accessToken: "a", refreshToken: "r" })));
  const page = await ctx.newPage();
  if (clock) await page.clock.install();
  await page.goto(APP);
  const samples = [];
  const sample = async () => {
    const txt = await page.evaluate(() => document.body.innerText);
    samples.push({
      at: Date.now() - t0,
      error: txt.includes("ما قدرنا نحمّل المحتوى"),
      loading: txt.includes("جاري تحميل المحتوى"),
      signedIn: (await page.locator('button[aria-label="الملف الشخصي والإعدادات"]').count()) > 0,
    });
  };
  const end = Date.now() + watchMs;
  let shotAt = 0;
  while (Date.now() < end) {
    if (clock) await page.clock.runFor(1000); // الساعة تتقدّم ثانية كل ربع ثانية حقيقية
    await page.waitForTimeout(250);
    await sample();
    if (Date.now() - t0 > shotAt) { await page.screenshot({ path: path.join(OUT, `${id}--t${String(Math.round((Date.now() - t0) / 1000)).padStart(2, "0")}s.png`) }); shotAt += 4000; }
  }
  await page.screenshot({ path: path.join(OUT, `${id}--end.png`) });
  await ctx.close();
  return { log, samples };
}

/* مقاطع الحالة على الخط الزمني: [من، إلى، الحالة] */
const timeline = (samples, key) => {
  const out = []; let cur = null;
  for (const s of samples) {
    const v = key(s);
    if (!cur || cur.v !== v) { if (cur) out.push(cur); cur = { v, from: s.at, to: s.at }; } else cur.to = s.at;
  }
  if (cur) out.push(cur);
  return out.map((c) => `${c.v} ${(c.from / 1000).toFixed(1)}–${(c.to / 1000).toFixed(1)} ث`).join(" ← ");
};
const state = (s) => (s.error ? "رسالة-الخطأ" : s.loading ? "مؤشر-التحميل" : "المحتوى");

const browser = await chromium.launch();
const results = [];
const expect = (id, ok, what) => results.push({ id, ok: !!ok, what });

const A = await run(browser, "A-wakes-up", { catalogPlan: (n) => (n === 1 ? "fail" : 200), watchMs: 6000 });
const B = await run(browser, "B-server-down", { catalogPlan: () => "fail", watchMs: 18000 });
const C = await run(browser, "C-server-503", { catalogPlan: () => 503, watchMs: 4000 });
const D = await run(browser, "D-timeout-then-ok", { catalogPlan: (n) => (n === 1 ? "hang" : 200), clock: true, watchMs: 9000 });
const E = await run(browser, "E-session-restore", { catalogPlan: () => 200, mePlan: (n) => (n === 1 ? "fail" : 200), signedIn: true, watchMs: 6000 });
await browser.close(); server.close();

for (const [id, r] of [["A", A], ["B", B], ["C", C], ["D", D], ["E", E]]) {
  console.log(`\n== ${id}`);
  console.log("  الطلبات: " + r.log.map((l) => `${l.path.replace("/api/", "")}#${l.n} عند ${(l.at / 1000).toFixed(1)} ث (${l.plan === "fail" ? "فشل اتصال" : l.plan === "hang" ? "بلا رد" : "HTTP " + l.plan})`).join("، "));
  console.log("  الشاشة:  " + timeline(r.samples, state));
  if (id === "E") console.log("  الجلسة:  " + timeline(r.samples, (s) => (s.signedIn ? "مسجّل" : "زائر")));
}
const cat = (r) => r.log.filter((l) => l.path === "/api/content/catalog");
expect("A", !A.samples.some((s) => s.error) && cat(A).length === 2 && !A.samples.at(-1).loading, "يستيقظ الخادم: لا رسالة خطأ أبداً، طلبان، والمحتوى يظهر");
expect("B", cat(B).length === 4 && B.samples.at(-1).error && !B.samples.filter((s) => s.at < 13000).some((s) => s.error), "معطّل: أربعة طلبات (أول + 3 إعادات)، والرسالة بعد استنفادها فقط");
expect("C", cat(C).length === 1 && C.samples.at(-1).error, "503: طلب واحد بلا إعادة، والرسالة تظهر كما هي");
expect("D", cat(D).length === 2 && !D.samples.some((s) => s.error), "مهلة ثم نجاح: لا رسالة خطأ، طلبان");
expect("E", E.log.filter((l) => l.path === "/api/auth/me").length === 2 && E.samples.at(-1).signedIn, "استعادة الجلسة: تُعاد بعد فشل الاتصال ويبقى المستخدم مسجّلاً");
console.log("");
for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.id}  ${r.what}`);
fs.writeFileSync(path.join(OUT, "first-load.json"), JSON.stringify({ A, B, C, D, E, results }, null, 1));
process.exit(results.every((r) => r.ok) ? 0 : 1);
