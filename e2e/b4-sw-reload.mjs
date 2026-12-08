#!/usr/bin/env node
/* ============================================================
   تمرين إعادة التحميل بعد النشر — KANAF-ORD-0026 B-4
     node e2e/b4-sw-reload.mjs <dist-old> <dist-new> [label]

   يحاكي Render محلياً: خادم ثابت على 127.0.0.1، الملف الموجود يُخدم، وغير الموجود ← index.html
   بحالة 200 (Rewrite /* → /index.html). «النشر» تبديل ذرّي للمجلد كله (الأصول القديمة تختفي كما
   في نشر Render). متصفح Chromium حقيقي وعامل خدمة workbox حقيقي.
   لا شبكة خارجية: طلبات خادمي API (القديم والجديد) تُعترض وتُجاب محلياً بـ503 وتُعدّ،
   وكل ما عدا 127.0.0.1 يُلغى.

   الحالات الثلاث:
     C1 زائر جديد تماماً (سياق فارغ) بعد النشر.
     C2 مستخدم مثبَّت والتطبيق مفتوح أثناء النشر: يبقى مفتوحاً، ثم يعيد التحميل مرة واحدة بيده.
     C3 مستخدم مثبَّت أغلق التطبيق قبل النشر وفتحه بعده.
   لكل حالة: الحزمة التي تعمل في النهاية، والخادم الذي نادته الصفحة النهائية، وعدد إعادات التحميل
   التلقائية (تنقّلات الإطار الرئيسي التي لم يطلبها التمرين).
   ============================================================ */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "playwright";

const [OLD, NEW] = process.argv.slice(2, 4).map((p) => p && path.resolve(p));
const LABEL = process.argv[4] || "";
if (!OLD || !NEW) { console.error("usage: node e2e/b4-sw-reload.mjs <dist-old> <dist-new> [label]"); process.exit(2); }

const OLD_HOST = "kanaf-server.onrender.com", NEW_HOST = "api.tanfs.net";
const bundleOf = (d) => fs.readdirSync(path.join(d, "assets")).find((f) => /^index-.*\.js$/.test(f));
const OLD_JS = bundleOf(OLD), NEW_JS = bundleOf(NEW);
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon" };

let ROOT = OLD;
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, "http://x").pathname);
  let f = path.join(ROOT, u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(ROOT, "index.html");
  res.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream", "cache-control": "public, max-age=0, must-revalidate" });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const BASE = `http://127.0.0.1:${server.address().port}`;
const deploy = (d) => { ROOT = d; };

let fails = 0;
const ok = (id, name, cond, info = "") => { if (!cond) fails++; console.log(`${cond ? "PASS" : "FAIL"} ${id} ${name}${info ? "  " + info : ""}`); };

async function newCtx(browser) {
  const ctx = await browser.newContext();
  const calls = [];
  await ctx.route("**/*", (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === "127.0.0.1") return route.continue();
    if (u.hostname === OLD_HOST || u.hostname === NEW_HOST) { calls.push({ host: u.hostname, t: Date.now() }); return route.fulfill({ status: 503, contentType: "application/json", body: '{"error":"drill"}' }); }
    return route.abort();
  });
  return { ctx, calls };
}
/* عدّاد التنقّلات: كل تنقّل للإطار الرئيسي يُسجَّل؛ ما طلبه التمرين يُطرح. */
function track(page) {
  const nav = { count: 0, lastAt: Date.now() };
  page.on("framenavigated", (f) => { if (f === page.mainFrame()) { nav.count++; nav.lastAt = Date.now(); } });
  return nav;
}
async function settle(page, ms = 10000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const busy = await page.evaluate(async () => { const r = await navigator.serviceWorker?.getRegistration("/"); return !!(r && (r.installing || r.waiting || (r.active && r.active.state !== "activated"))); }).catch(() => true);
    if (!busy) return;
    await page.waitForTimeout(250);
  }
}
/* انتظار حتى تهدأ الصفحة: لا عامل يتثبّت، ولا تنقّل منذ 4 ثوانٍ. */
async function quiet(page, nav) {
  await page.waitForTimeout(1500);
  for (let i = 0; i < 40; i++) { await settle(page); if (Date.now() - nav.lastAt > 4000) break; await page.waitForTimeout(500); }
  await page.waitForLoadState("load");
}
async function state(page) {
  return page.evaluate(() => ({
    js: [...document.scripts].map((s) => s.src).find((s) => /\/assets\/index-.*\.js/.test(s))?.split("/").pop() || null,
    rendered: (document.getElementById("root")?.children.length || 0) > 0,
    controlled: !!navigator.serviceWorker?.controller,
  }));
}
const hostsSince = (calls, t) => [...new Set(calls.filter((c) => c.t >= t).map((c) => c.host))].join("+") || "—";
const short = (js) => (js === OLD_JS ? "OLD" : js === NEW_JS ? "NEW" : String(js));
const rows = [];
function row(kase, s, calls, since, auto) { rows.push({ kase, bundle: short(s.js), host: hostsSince(calls, since), auto }); }

console.log(`[${LABEL}] OLD ${OLD_JS} (${OLD_HOST})  NEW ${NEW_JS} (${NEW_HOST})  server ${BASE}`);
const browser = await chromium.launch({ executablePath: process.env.KANAF_E2E_CHROMIUM || undefined });
try {
  /* C1 — زائر جديد بعد النشر. */
  {
    deploy(NEW);
    const { ctx, calls } = await newCtx(browser); const page = await ctx.newPage(); const nav = track(page);
    const t0 = Date.now();
    await page.goto(BASE + "/", { waitUntil: "load" }); await quiet(page, nav);
    const s = await state(page); const auto = nav.count - 1;
    const lastNav = nav.lastAt;
    row("C1 زائر جديد", s, calls, lastNav - 50, auto);
    ok("C1a", "new visitor runs the new bundle", s.js === NEW_JS && s.rendered, JSON.stringify(s));
    ok("C1b", "service worker now controls the page (first install claimed it)", s.controlled);
    ok("C1c", "new visitor calls only the new host", hostsSince(calls, t0) === NEW_HOST, hostsSince(calls, t0));
    if (LABEL === "after") ok("C1d", "first install: no automatic reload (trap 1)", auto === 0, `auto=${auto}`);
    await ctx.close();
  }
  /* C2 — مثبَّت، والتطبيق مفتوح أثناء النشر. */
  {
    deploy(OLD);
    const { ctx, calls } = await newCtx(browser); const page = await ctx.newPage(); const nav = track(page);
    await page.goto(BASE + "/", { waitUntil: "load" }); await quiet(page, nav);
    await page.reload({ waitUntil: "load" }); await quiet(page, nav); // ثبّت: الصفحة مخدومة من العامل
    let s = await state(page);
    ok("C2pre", "installed user on the old build, controlled", s.js === OLD_JS && s.controlled, JSON.stringify(s));
    const navBefore = nav.count;
    deploy(NEW);
    await page.waitForTimeout(8000); await quiet(page, nav);
    s = await state(page);
    const autoOpen = nav.count - navBefore;
    row("C2 مفتوح أثناء النشر — بلا تفاعل", s, calls, nav.lastAt - 50, autoOpen);
    ok("C2a", "open tab, no interaction: nothing reloads it under the user", autoOpen === 0, `auto=${autoOpen} bundle=${short(s.js)}`);
    const navMid = nav.count;
    await page.reload({ waitUntil: "load" }); await quiet(page, nav);
    s = await state(page);
    const auto = nav.count - navMid - 1;
    row("C2 ثم إعادة تحميل يدوية واحدة", s, calls, nav.lastAt - 50, auto);
    if (LABEL === "after") {
      ok("C2b", "one manual reload → the new bundle (one automatic reload added)", s.js === NEW_JS && auto === 1, `bundle=${short(s.js)} auto=${auto}`);
    } else {
      ok("C2b-before", "BEFORE: one manual reload still runs the OLD bundle", s.js === OLD_JS, `bundle=${short(s.js)} auto=${auto}`);
    }
    await ctx.close();
  }
  /* C3 — مثبَّت، أغلق قبل النشر وفتح بعده. */
  {
    deploy(OLD);
    const { ctx, calls } = await newCtx(browser); let page = await ctx.newPage(); let nav = track(page);
    await page.goto(BASE + "/", { waitUntil: "load" }); await quiet(page, nav);
    await page.reload({ waitUntil: "load" }); await quiet(page, nav);
    ok("C3pre", "installed user on the old build", (await state(page)).js === OLD_JS);
    await page.close();
    deploy(NEW);
    page = await ctx.newPage(); nav = track(page);
    await page.goto(BASE + "/", { waitUntil: "load" }); await quiet(page, nav);
    const s = await state(page); const auto = nav.count - 1;
    row("C3 أُغلق ثم فُتح بعد النشر", s, calls, nav.lastAt - 50, auto);
    if (LABEL === "after") {
      ok("C3a", "reopened after deploy → the new bundle after exactly one automatic reload", s.js === NEW_JS && auto === 1, `bundle=${short(s.js)} auto=${auto}`);
      ok("C3b", "the final page calls only the new host", hostsSince(calls, nav.lastAt - 50) === NEW_HOST, hostsSince(calls, nav.lastAt - 50));
      /* حلقة: افتح مرة أخرى؛ لا إعادة جديدة لأن لا عامل جديد. */
      const p2 = await ctx.newPage(); const n2 = track(p2);
      await p2.goto(BASE + "/", { waitUntil: "load" }); await quiet(p2, n2);
      ok("C3c", "no loop: opening again after that → zero automatic reloads", n2.count - 1 === 0 && (await state(p2)).js === NEW_JS, `auto=${n2.count - 1}`);
    } else {
      ok("C3a-before", "BEFORE: reopened after deploy still runs the OLD bundle", s.js === OLD_JS, `bundle=${short(s.js)} auto=${auto}`);
    }
    await ctx.close();
  }
} finally {
  await browser.close(); server.close();
}
console.log(`\n| الحالة [${LABEL}] | الحزمة النهائية | الخادم المُنادى | إعادات تلقائية |\n|---|---|---|---|`);
for (const r of rows) console.log(`| ${r.kase} | ${r.bundle} | ${r.host} | ${r.auto} |`);
console.log(`\n${fails === 0 ? "ALL PASS" : fails + " FAIL"}`);
process.exit(fails ? 1 : 0);
