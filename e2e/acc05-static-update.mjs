#!/usr/bin/env node
/* ============================================================
   ⚠️ تاريخي (KANAF-ORD-0026 B-3): تمرين لإجراء متقادم — الرفع اليدوي إلى cPanel — لا يُتّبع اليوم؛ حلّ محلّه النشر الآلي على Render من main (README-البناء.md «البناء والنشر»).
   تمرين معزول لرفع ملفات التطبيق الثابتة وتراجعها — KANAF-ORD-0003 ACC-05
     node e2e/acc05-static-update.mjs <dist-old> <dist-new> <work-dir>

   لا خادم API ولا شبكة خارجية: مجلد public_html مؤقت يخدمه خادم ثابت محلي يحاكي .htaccess الشائع على
   cPanel (أي مسار غير موجود ← index.html بحالة 200)، ومتصفح Chromium حقيقي بعامل خدمة (workbox) حقيقي.
   ملفات «الخادم وحده» (.htaccess، manifest.webmanifest، apple-touch-icon.png) نسخ اصطناعية تمثّل ما على
   cPanel وليس في المستودع — القائمة الفعلية تحتاج نسخة public_html (BLOCKED_ACCESS).

   ORD-0004 COR-01: مجلد التطبيق هو public_html/app.kanaf.me (المسار يحتاج تأكيداً من المالك قبل التنفيذ)،
   وبجانبه في الحساب نفسه مواقع أخرى. التمرين يبني حساباً مصغراً: public_html/ (ملفات موقع آخر في الجذر)
   + public_html/admin.kanaf.me/ (مجلد مجاور) + public_html/app.kanaf.me/ (التطبيق، جذر الخادم الثابت).

   الإجراء المُختبَر (هو نفسه في 18_DEPLOY_RUNBOOK):
     V0 تحقق أنك في مجلد التطبيق: index.html و sw.js و registerSW.js ومجلد assets — وإلا توقف.
     B  نسخة مجلد التطبيق وحده كاملاً تشمل المخفي + فهرس بصمات.
     U1 ارفع assets/ الجديدة (إضافة، لا حذف).  U2 ثم workbox-*.js و push-sw.js و registerSW.js و sw.js.
     U3 ثم index.html أخيراً.  لا حذف لأي ملف قديم.
     T  التراجع: أعد من النسخة index.html و sw.js و registerSW.js و workbox-*.js و push-sw.js (الأصول الجديدة تبقى).
   W1 لا شيء خارج مجلد التطبيق تغيّر (جذر public_html والمجلد المجاور، بالبصمة).
   ضوابط سلبية: X1 index.html قبل الأصول؛ X2 حذف الأصول القديمة؛ V0x جذر public_html لا يجتاز فحص V0.
   ============================================================ */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import crypto from "node:crypto";
import { chromium } from "playwright";

const [OLD, NEW, WORK] = process.argv.slice(2).map((p) => p && path.resolve(p));
if (!OLD || !NEW || !WORK) { console.error("usage: acc05-static-update.mjs <dist-old> <dist-new> <work-dir>"); process.exit(2); }
fs.mkdirSync(WORK, { recursive: true });
const R = []; const ok = (id, label, c, x = "") => { R.push({ id, label, pass: !!c, detail: x }); console.log(`${c ? "PASS" : "FAIL"}  ${id} ${label}${x ? "  (" + x + ")" : ""}`); };
const note = (id, label, v) => console.log(`OBS   ${id} ${label}: ${typeof v === "string" ? v : JSON.stringify(v)}`);

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".webmanifest": "application/manifest+json", ".png": "image/png" };
function serve(root) {
  const srv = http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    let f = path.join(root, p);
    if (!f.startsWith(root)) { res.writeHead(403); return res.end(); }
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(root, "index.html"); // مثل RewriteRule . /index.html
    res.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream", "Cache-Control": "no-cache" });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise((r) => srv.listen(0, "127.0.0.1", () => r({ srv, B: `http://127.0.0.1:${srv.address().port}` })));
}
const cp = (a, b) => { fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(a, b); };
const ls = (d, base = d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? ls(path.join(d, e.name), base) : [path.relative(base, path.join(d, e.name))]);
const sha = (f) => crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex");
function seedServerOnly(pub) {
  fs.writeFileSync(path.join(pub, ".htaccess"), "# synthetic stand-in for the cPanel rewrite rules (real file not available)\nRewriteEngine On\nRewriteCond %{REQUEST_FILENAME} !-f\nRewriteRule . /index.html [L]\n");
  fs.writeFileSync(path.join(pub, "manifest.webmanifest"), JSON.stringify({ name: "synthetic", start_url: "/" }));
  fs.writeFileSync(path.join(pub, "apple-touch-icon.png"), Buffer.from("89504e470d0a1a0a", "hex"));
}
const looksLikeApp = (d) => ["index.html", "sw.js", "registerSW.js"].every((f) => fs.existsSync(path.join(d, f))) && fs.existsSync(path.join(d, "assets")) && fs.statSync(path.join(d, "assets")).isDirectory();
const snapshotOutside = (acct, app) => ls(acct).filter((f) => !path.join(acct, f).startsWith(app + path.sep)).sort().map((f) => `${f}\t${sha(path.join(acct, f))}`).join("\n");
function deployAll(dist, pub) { for (const f of ls(dist)) cp(path.join(dist, f), path.join(pub, f)); }
function backup(pub, dest) {
  fs.rmSync(dest, { recursive: true, force: true });
  const files = ls(pub).sort();
  for (const f of files) cp(path.join(pub, f), path.join(dest, f));
  fs.writeFileSync(path.join(dest + ".INDEX.tsv"), files.map((f) => `${f}\t${fs.statSync(path.join(pub, f)).size}\t${sha(path.join(pub, f))}`).join("\n") + "\n");
  return files;
}
const ENTRY = (dist) => ls(dist).filter((f) => !f.startsWith("assets/") && f !== "index.html"); // workbox-*.js, push-sw.js, registerSW.js, sw.js
function update(dist, pub, { deleteOld = false } = {}) {
  const oldAssets = fs.existsSync(path.join(pub, "assets")) ? ls(path.join(pub, "assets")) : [];
  for (const f of ls(path.join(dist, "assets"))) cp(path.join(dist, "assets", f), path.join(pub, "assets", f)); // U1
  for (const f of ENTRY(dist).sort((a, b) => (a === "sw.js") - (b === "sw.js"))) cp(path.join(dist, f), path.join(pub, f)); // U2 (sw.js آخرها)
  cp(path.join(dist, "index.html"), path.join(pub, "index.html")); // U3
  if (deleteOld) { const keep = new Set(ls(path.join(dist, "assets"))); for (const f of oldAssets) if (!keep.has(f)) fs.rmSync(path.join(pub, "assets", f)); }
}
function rollback(bak, pub) {
  for (const f of ls(bak).filter((f) => !f.startsWith("assets/"))) if (f !== ".htaccess" && !f.endsWith(".webmanifest") && !f.endsWith(".png")) cp(path.join(bak, f), path.join(pub, f));
  for (const f of ls(path.join(bak, "assets"))) if (!fs.existsSync(path.join(pub, "assets", f))) cp(path.join(bak, "assets", f), path.join(pub, "assets", f));
}
const bundleOf = (dist) => ls(path.join(dist, "assets")).find((f) => /^index-.*\.js$/.test(f));
const OLD_JS = bundleOf(OLD), NEW_JS = bundleOf(NEW);
async function state(page) {
  return page.evaluate(() => ({
    js: [...document.scripts].map((s) => s.src).find((s) => /\/assets\/index-.*\.js/.test(s))?.split("/").pop() || null,
    rendered: (document.getElementById("root")?.children.length || 0) > 0,
    controlled: !!navigator.serviceWorker?.controller,
  }));
}
/* بين إعادتي تحميل: 3 ثوانٍ ثم انتظار استقرار عامل الخدمة (لا تثبيت ولا تفعيل جارٍ؛ مهلة 8 ثوانٍ).
   كان الانتظار 1.2 ث: يكفي في headless_shell، لكن Chromium الكامل يؤجل فحص تحديث sw.js بعد التنقل
   فتُلغيه إعادة التحميل السريعة التالية، فلا يُطلب sw.js أبداً ولا يُرى الانتقال (سجل الطلبات في
   ORD-0004 COR-01: لا طلب /sw.js في أربع إعادات). عيب في إيقاع التمرين لا في التطبيق؛ المستخدم لا يعيد
   التحميل كل ثانية. */
async function settle(page, ms = 8000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const busy = await page.evaluate(async () => { const r = await navigator.serviceWorker?.getRegistration(); return !!(r && (r.installing || r.waiting || (r.active && r.active.state !== "activated"))); }).catch(() => true);
    if (!busy) return;
    await page.waitForTimeout(250);
  }
}
async function reloadUntil(page, want, max = 4) {
  for (let i = 1; i <= max; i++) {
    await page.reload({ waitUntil: "load" }); await page.waitForTimeout(3000);
    await settle(page);
    const s = await state(page);
    if (s.js === want && s.rendered) return { reloads: i, ...s };
  }
  return { reloads: null, ...(await state(page)) };
}

console.log(`OLD bundle ${OLD_JS}  NEW bundle ${NEW_JS}`);
const browser = await chromium.launch({ executablePath: process.env.KANAF_E2E_CHROMIUM || undefined });
try {
  /* ======= المسار الصحيح ======= */
  const acct = path.join(WORK, "public_html"); fs.rmSync(acct, { recursive: true, force: true });
  const pub = path.join(acct, "app.kanaf.me"); fs.mkdirSync(pub, { recursive: true });
  /* مواقع أخرى في الحساب نفسه (اصطناعية): ملفات في جذر public_html ومجلد مجاور قديم */
  fs.writeFileSync(path.join(acct, "index.html"), "<!doctype html><title>another site at the account root</title>");
  fs.writeFileSync(path.join(acct, ".htaccess"), "# synthetic: rules of another site\n");
  fs.mkdirSync(path.join(acct, "admin.kanaf.me", "assets"), { recursive: true });
  fs.writeFileSync(path.join(acct, "admin.kanaf.me", "index.html"), "<!doctype html><title>old admin (not working)</title>");
  fs.writeFileSync(path.join(acct, "admin.kanaf.me", "assets", "old.js"), "/* old */");
  seedServerOnly(pub); deployAll(OLD, pub);
  const outsideBefore = snapshotOutside(acct, pub);
  ok("V0", "the app folder public_html/app.kanaf.me holds index.html, sw.js, registerSW.js and assets/ (the owner's first check)", looksLikeApp(pub));
  ok("V0x", "the account root public_html does NOT pass the same check (another site's index.html alone) — the owner stops there", !looksLikeApp(acct) && !looksLikeApp(path.join(acct, "admin.kanaf.me")));
  const { srv, B } = await serve(pub);
  const ctx = await browser.newContext(); const errs = [];
  const A = await ctx.newPage(); A.on("pageerror", (e) => errs.push(String(e)));
  await A.goto(B + "/", { waitUntil: "load" });
  await A.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await A.reload({ waitUntil: "load" }); await A.waitForTimeout(800);
  let s = await state(A);
  ok("P1", "old build live: tab rendered and controlled by its service worker", s.js === OLD_JS && s.rendered && s.controlled, JSON.stringify(s));

  const bakFiles = backup(pub, path.join(WORK, "backup-app.kanaf.me"));
  ok("B1", "backup of the app folder only: hidden and server-only files (.htaccess, manifest, icon), service workers and every asset, with a hash index; nothing from the account root or the sibling folder",
    [".htaccess", "manifest.webmanifest", "apple-touch-icon.png", "sw.js", "push-sw.js", "index.html"].every((f) => bakFiles.includes(f)) && bakFiles.filter((f) => f.startsWith("assets/")).length === ls(path.join(OLD, "assets")).length
    && !bakFiles.some((f) => f.startsWith("admin.kanaf.me") || f.startsWith("app.kanaf.me")) && fs.existsSync(path.join(WORK, "backup-app.kanaf.me.INDEX.tsv")), `${bakFiles.length} files`);

  update(NEW, pub);
  s = await state(A);
  const oldAssetStatus = await A.evaluate(async (u) => { const r = await fetch(u, { cache: "no-store" }); return { status: r.status, type: r.headers.get("content-type") }; }, `${B}/assets/${OLD_JS}`);
  ok("U1", "an open old tab keeps working after the upload (not reloaded; still rendered; its bundle still served as JS)", s.js === OLD_JS && s.rendered && oldAssetStatus.status === 200 && /javascript/.test(oldAssetStatus.type), JSON.stringify({ s, oldAssetStatus }));
  const up = await reloadUntil(A, NEW_JS);
  ok("U2", "the open tab moves to the new build by reloading (service worker autoUpdate)", up.reloads !== null && up.controlled, JSON.stringify(up));
  note("U2a", "reloads needed in the open tab", up.reloads);
  const ctx2 = await browser.newContext(); const Bp = await ctx2.newPage(); Bp.on("pageerror", (e) => errs.push(String(e)));
  await Bp.goto(B + "/", { waitUntil: "load" }); await Bp.waitForTimeout(800);
  s = await state(Bp);
  ok("U3", "a first-time visitor gets the new build at once", s.js === NEW_JS && s.rendered, JSON.stringify(s));
  ok("U4", "server-only files untouched by the upload", [".htaccess", "manifest.webmanifest", "apple-touch-icon.png"].every((f) => fs.existsSync(path.join(pub, f))));

  rollback(path.join(WORK, "backup-app.kanaf.me"), pub);
  const rb = await reloadUntil(A, OLD_JS);
  ok("T1", "rollback from the backup (entry files back, assets kept): the tab returns to the old build by reloading", rb.reloads !== null, JSON.stringify(rb));
  note("T1a", "reloads needed after rollback", rb.reloads);
  const rb2 = await reloadUntil(Bp, OLD_JS);
  ok("T2", "the other tab also returns to the old build", rb2.reloads !== null, JSON.stringify(rb2));
  ok("T3", "no page error in any tab during update and rollback", errs.length === 0, errs.slice(0, 3).join(" | "));
  ok("W1", "nothing outside the app folder changed through backup, upload and rollback (account root and sibling folder, by hash)", snapshotOutside(acct, pub) === outsideBefore && outsideBefore.length > 0);
  await ctx.close(); await ctx2.close(); srv.close();

  /* ======= X1: index.html قبل الأصول ======= */
  const pub1 = path.join(WORK, "x1-public_html"); fs.rmSync(pub1, { recursive: true, force: true }); fs.mkdirSync(pub1, { recursive: true });
  seedServerOnly(pub1); deployAll(OLD, pub1);
  cp(path.join(NEW, "index.html"), path.join(pub1, "index.html")); // الخطأ: المدخل أولاً
  const x1 = await serve(pub1);
  const c1 = await browser.newContext(); const p1 = await c1.newPage(); const e1 = [];
  p1.on("pageerror", (e) => e1.push(String(e))); p1.on("console", (m) => m.type() === "error" && e1.push(m.text()));
  await p1.goto(x1.B + "/", { waitUntil: "load" }); await p1.waitForTimeout(1500);
  s = await state(p1);
  ok("X1", "NEGATIVE CONTROL: index.html uploaded before its assets → a visitor in that gap gets a blank app (asset answered with index.html)", !s.rendered, JSON.stringify({ s, errors: e1.slice(0, 2) }));
  await c1.close(); x1.srv.close();

  /* ======= X2: حذف الأصول القديمة ======= */
  for (const del of [false, true]) {
    const pub2 = path.join(WORK, `x2-${del ? "deleted" : "kept"}-public_html`); fs.rmSync(pub2, { recursive: true, force: true }); fs.mkdirSync(pub2, { recursive: true });
    seedServerOnly(pub2); deployAll(OLD, pub2);
    const oldIndex = fs.readFileSync(path.join(OLD, "index.html"), "utf8");
    update(NEW, pub2, { deleteOld: del });
    const x2 = await serve(pub2);
    const c2 = await browser.newContext(); const p2 = await c2.newPage();
    /* زائر استلم index.html القديم لحظة قبل الاستبدال (أو من وسيط تخزين) ثم طلب أصوله بعدها */
    await p2.route(x2.B + "/", (route) => route.fulfill({ status: 200, contentType: "text/html", body: oldIndex }));
    await p2.goto(x2.B + "/", { waitUntil: "load" }); await p2.waitForTimeout(1500);
    s = await state(p2);
    if (del) ok("X2", "NEGATIVE CONTROL: old assets deleted → a visitor holding the old index.html gets a blank app", !s.rendered, JSON.stringify(s));
    else ok("X2c", "control: same visitor with old assets kept → the old build renders", s.rendered && s.js === OLD_JS, JSON.stringify(s));
    await c2.close(); x2.srv.close();
  }
} catch (e) { ok("!!", "stopped", false, String(e.stack || e).slice(0, 300)); }
await browser.close();
const f = R.filter((r) => !r.pass).length;
console.log(`\n${R.length - f}/${R.length} passed`);
fs.writeFileSync(path.join(WORK, "acc05-result.json"), JSON.stringify({ at: new Date().toISOString(), old: OLD_JS, new: NEW_JS, results: R }, null, 2));
process.exit(f ? 1 : 0);
