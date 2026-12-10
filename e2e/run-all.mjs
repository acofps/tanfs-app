#!/usr/bin/env node
/* ============================================================
   مشغّل E2E — KANAF-ORD-0003 ACC-03 (صدق النتيجة + قابلية النقل)
     node e2e/run-all.mjs [suite ...]            (بلا وسائط: كل ما في e2e/suites.json)

   كل تشغيل:
   - معرّف تشغيل ومجلد نتائج جديد: results/<run-id>/ (raw/ لكل مجموعة سجل خام كامل: stdout + stderr
     بما فيه PAGEERROR؛ summary.json و summary.txt؛ build/ وبصمته). مجلد موجود = فشل، لا خلط.
   - منفذان حران خاصان به، وقاعدة معزولة جديدة لكل مجموعة (create-db باسم يحمل معرّف التشغيل).
   - يبني التطبيق من رأس المستودع الحالي (شجرة متتبَّعة نظيفة وإلا فشل) بعنوان خادم هذا التشغيل،
     ويختم البناء بالـcommit ويحسب بصمة كل ملف. لا يُعرض بناء قديم.
   - الخادم وخادم الملفات في مجموعتي عمليات خاصتين، موسومتين بـ KANAF_E2E_RUN_ID؛ الإيقاف يتحقق من
     الوسم في /proc/<pid>/environ قبل الإرسال، فلا يُوقَف تشغيل آخر ولا مشروع آخر.
   - جاهزية بحد زمني (KANAF_E2E_READY_TIMEOUT ث، افتراضي 60) ثم فشل صريح.
   - مهلة لكل مجموعة (KANAF_E2E_SUITE_TIMEOUT ث، افتراضي 600) ← TIMEOUT فشل.
   - رمز الخروج الكلي 0 فقط إن نُفّذت كل المجموعات المتوقعة ونجحت؛ أي فشل تجهيز أو بناء أو عزل أو مجموعة
     أو مهلة أو سجل مفقود ← 1. الإيقاف لا يمحو الرمز. المقاطعة (SIGINT/SIGTERM) ← 130 بعد الإيقاف والملخص.

   البيئة (كلها اختيارية بقيم من موضع الملف):
     KANAF_APP_DIR (افتراضي: المجلد الأب لـ e2e)   KANAF_SERVER_DIR (افتراضي: ../kanaf-server بجانب التطبيق)
     KANAF_E2E_RESULTS (افتراضي: e2e/results)       KANAF_E2E_SUITE_DIR (افتراضي: e2e)
     KANAF_E2E_SUITES_FILE (افتراضي: e2e/suites.json)  KANAF_E2E_RUN_ID
     KANAF_E2E_CHROMIUM (متصفح الاختبار)  KANAF_E2E_PDF_CHROME (متصفح PDF للخادم؛ PUPPETEER_EXECUTABLE_PATH)
   يتطلب: قاعدة معزولة مُعدّة (test-support/setup-isolated-db.mjs) و npm ci في kanaf-app و kanaf-app/e2e و kanaf-server.
   ============================================================ */
import fs from "node:fs";
import path from "node:path";
import net from "node:net";
import crypto from "node:crypto";
import { spawn, spawnSync, execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const E2E_DIR = path.dirname(fileURLToPath(import.meta.url));
const APP_DIR = path.resolve(process.env.KANAF_APP_DIR || path.join(E2E_DIR, ".."));
const SERVER_DIR = path.resolve(process.env.KANAF_SERVER_DIR || path.join(APP_DIR, "..", "kanaf-server"));
const RESULTS = path.resolve(process.env.KANAF_E2E_RESULTS || path.join(E2E_DIR, "results"));
const SUITE_DIR = path.resolve(process.env.KANAF_E2E_SUITE_DIR || E2E_DIR);
const SUITES_FILE = path.resolve(process.env.KANAF_E2E_SUITES_FILE || path.join(E2E_DIR, "suites.json"));
const SUITE_TIMEOUT = Number(process.env.KANAF_E2E_SUITE_TIMEOUT || 600);
const READY_TIMEOUT = Number(process.env.KANAF_E2E_READY_TIMEOUT || 60);
const RUN_ID = process.env.KANAF_E2E_RUN_ID || `${new Date().toISOString().replace(/[-:]/g, "").replace(/\..*/, "")}-${crypto.randomBytes(3).toString("hex")}`;
if (!/^[A-Za-z0-9-]+$/.test(RUN_ID)) { console.error("KANAF_E2E_RUN_ID: [A-Za-z0-9-] فقط"); process.exit(2); }
const RUN_DIR = path.join(RESULTS, RUN_ID);
const RAW = path.join(RUN_DIR, "raw");
const started = new Date();
const sha256 = (f) => crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex");
const git = (dir, args) => execFileSync("git", ["-C", dir, ...args], { encoding: "utf8" }).trim();

const summary = {
  run_id: RUN_ID, command: process.argv.slice(1).join(" "), started_at: started.toISOString(), finished_at: null,
  node: process.version, app_dir: APP_DIR, server_dir: SERVER_DIR, suite_dir: SUITE_DIR,
  heads: {}, build: null, runner_sha256: {}, ports: {}, expected: [], suites: {}, counts: null, exit_code: null, failures: [],
};
for (const f of ["run-all.mjs", "lib.mjs", "serve-dist.mjs"]) { const p = path.join(E2E_DIR, f); if (fs.existsSync(p)) summary.runner_sha256[f] = sha256(p); }

function fail(reason) { summary.failures.push(reason); log(`FAILURE ${reason}`); }
function log(s) { const line = `[${new Date().toISOString()}] ${s}`; console.log(line); try { fs.appendFileSync(path.join(RUN_DIR, "runner.log"), line + "\n"); } catch {} }
function writeSummary() {
  summary.finished_at = new Date().toISOString();
  const st = Object.values(summary.suites);
  summary.counts = {
    expected: summary.expected.length,
    executed: st.filter((s) => s.executed).length,
    passed: st.filter((s) => s.status === "PASSED").length,
    failed: st.filter((s) => s.executed && s.status !== "PASSED").length,
    not_run: summary.expected.length - st.filter((s) => s.executed).length,
    assertions_pass: st.reduce((a, s) => a + (s.pass || 0), 0), assertions_fail: st.reduce((a, s) => a + (s.fail || 0), 0),
    page_errors: st.reduce((a, s) => a + (s.page_errors || 0), 0),
  };
  fs.writeFileSync(path.join(RUN_DIR, "summary.json"), JSON.stringify(summary, null, 2) + "\n");
  const L = [`run ${RUN_ID}  exit=${summary.exit_code}  ${summary.started_at} → ${summary.finished_at}`,
    `heads: server=${summary.heads.server} app=${summary.heads.app}  build=${summary.build?.revision ?? "—"}`,
    `expected=${summary.counts.expected} executed=${summary.counts.executed} passed=${summary.counts.passed} failed=${summary.counts.failed} not_run=${summary.counts.not_run}  assertions ${summary.counts.assertions_pass} pass / ${summary.counts.assertions_fail} fail  pageerror=${summary.counts.page_errors}`, ""];
  for (const n of summary.expected) { const s = summary.suites[n] || {}; L.push(`${(s.status || "NOT_RUN").padEnd(13)} ${n}  exit=${s.exit ?? "—"} pass=${s.pass ?? 0} fail=${s.fail ?? 0} pageerror=${s.page_errors ?? 0} ${s.reason ? "— " + s.reason : ""}`); }
  if (summary.failures.length) L.push("", "failures:", ...summary.failures.map((f) => "  " + f));
  fs.writeFileSync(path.join(RUN_DIR, "summary.txt"), L.join("\n") + "\n");
}

/* ---------- العمليات المملوكة لهذا التشغيل ---------- */
const owned = new Set();
function startOwned(cmd, args, opts, logFile) {
  const out = fs.openSync(logFile, "a");
  const p = spawn(cmd, args, { ...opts, detached: true, stdio: ["ignore", out, out], env: { ...opts.env, KANAF_E2E_RUN_ID: RUN_ID } });
  fs.closeSync(out);
  owned.add(p.pid);
  p.on("exit", () => owned.delete(p.pid));
  return p;
}
function isOurs(pid) {
  try { return fs.readFileSync(`/proc/${pid}/environ`, "utf8").split("\0").includes(`KANAF_E2E_RUN_ID=${RUN_ID}`); } catch { return false; }
}
async function stopOwned() {
  for (const pid of [...owned]) { if (isOurs(pid)) { try { process.kill(-pid, "SIGTERM"); } catch {} } else owned.delete(pid); }
  for (let i = 0; i < 20 && [...owned].some(isOurs); i++) await sleep(250);
  for (const pid of [...owned]) { if (isOurs(pid)) { try { process.kill(-pid, "SIGKILL"); } catch {} } owned.delete(pid); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function freePort() { return new Promise((res, rej) => { const s = net.createServer(); s.unref(); s.on("error", rej); s.listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => res(port)); }); }); }
async function waitReady(urls, procs, seconds) {
  const deadline = Date.now() + seconds * 1000;
  while (Date.now() < deadline) {
    for (const p of procs) if (p.exitCode !== null) return `process ${p.spawnargs.slice(0, 3).join(" ")} exited ${p.exitCode}`;
    let all = true;
    for (const u of urls) { try { const r = await fetch(u); if (!r.ok) all = false; } catch { all = false; } }
    if (all) return null;
    await sleep(500);
  }
  return `not ready after ${seconds}s: ${urls.join(", ")}`;
}

let interrupted = false, finishing = null;
/* نهاية واحدة فقط: المقاطعة قد تنهي المجموعة الجارية فتستأنف الحلقة وتصل نهايتها أثناء الإيقاف؛
   النداء الأول يحكم، والمقاطعة تعني 130 دائماً. */
function finishRun(code) {
  if (!finishing) finishing = finishRunOnce(interrupted ? 130 : code);
  return finishing;
}
async function finishRunOnce(code) {
  await stopOwned();
  summary.exit_code = code;
  writeSummary();
  log(`exit ${code} — ${path.join(RUN_DIR, "summary.txt")}`);
  process.exit(code);
}
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => { if (interrupted) return; interrupted = true; fail(`interrupted by ${sig}`); finishRun(130); });

/* ---------- البدء ---------- */
if (fs.existsSync(RUN_DIR)) { console.error(`مجلد النتائج موجود: ${RUN_DIR} — معرّف تشغيل جديد مطلوب`); process.exit(2); }
fs.mkdirSync(RAW, { recursive: true });
log(`run ${RUN_ID} app=${APP_DIR} server=${SERVER_DIR}`);

const manifest = JSON.parse(fs.readFileSync(SUITES_FILE, "utf8")).suites;
const wanted = process.argv.slice(2);
const plan = wanted.length ? wanted.map((n) => manifest.find((m) => m.name === n) || { name: n, unknown: true }) : manifest;
summary.expected = plan.map((s) => s.name);

/* تحقق مسبق: لا اختبار على بيئة ناقصة */
const pre = [];
if (!fs.existsSync(path.join(SERVER_DIR, "test-support", "create-db.mjs"))) pre.push(`KANAF_SERVER_DIR بلا test-support/create-db.mjs: ${SERVER_DIR}`);
if (!fs.existsSync(path.join(SERVER_DIR, "test-support", ".local", "test-env.json"))) pre.push("القاعدة المعزولة غير مُعدّة (test-support/.local/test-env.json) — شغّل setup-isolated-db.mjs");
if (!fs.existsSync(path.join(APP_DIR, "package.json"))) pre.push(`KANAF_APP_DIR ليس مستودع التطبيق: ${APP_DIR}`);
if (spawnSync(process.execPath, ["-e", "import('playwright')"], { cwd: E2E_DIR }).status !== 0) pre.push("playwright غير مثبّت في e2e (npm ci داخل e2e)");
if (pre.length) { pre.forEach(fail); summary.expected.forEach((n) => (summary.suites[n] = { status: "NOT_RUN", executed: false, reason: "preflight failed" })); await finishRun(1); }

try { summary.heads = { server: git(SERVER_DIR, ["rev-parse", "HEAD"]), server_dirty: git(SERVER_DIR, ["status", "--porcelain", "--untracked-files=no"]) !== "", app: git(APP_DIR, ["rev-parse", "HEAD"]), app_dirty: git(APP_DIR, ["status", "--porcelain", "--untracked-files=no"]) !== "" }; }
catch (e) { fail(`git heads: ${e.message}`); await finishRun(1); }

const SERVER_PORT = await freePort(), APP_PORT = await freePort();
summary.ports = { server: SERVER_PORT, app: APP_PORT };
const API = `http://127.0.0.1:${SERVER_PORT}`, APP = `http://127.0.0.1:${APP_PORT}`;

/* البناء من رأس التطبيق الحالي */
const DIST = path.join(RUN_DIR, "build", "dist");
if (summary.heads.app_dirty) { fail("شجرة التطبيق المتتبَّعة غير نظيفة — البناء لا يُنسب إلى commit"); }
else {
  log(`build from app ${summary.heads.app.slice(0, 7)} with VITE_API_BASE=${API}`);
  const b = spawnSync("npx", ["vite", "build", "--outDir", DIST, "--emptyOutDir"], { cwd: APP_DIR, env: { ...process.env, VITE_API_BASE: API }, encoding: "utf8", timeout: 300000 });
  fs.writeFileSync(path.join(RUN_DIR, "build", "build.log"), (b.stdout || "") + (b.stderr || ""));
  if (b.status !== 0 || !fs.existsSync(path.join(DIST, "index.html"))) fail(`build failed (exit ${b.status})`);
  else {
    const files = []; (function w(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); e.isDirectory() ? w(p) : files.push(p); } })(DIST);
    const sums = files.sort().map((f) => `${sha256(f)}  ${path.relative(DIST, f)}`).join("\n") + "\n";
    fs.writeFileSync(path.join(RUN_DIR, "build", "dist.sha256"), sums);
    summary.build = { revision: summary.heads.app.slice(0, 7), api_base: API, files: files.length, dist_sha256_of_list: crypto.createHash("sha256").update(sums).digest("hex") };
  }
}
if (!summary.build) { summary.expected.forEach((n) => (summary.suites[n] = { status: "NOT_RUN", executed: false, reason: "build failed or not attributable" })); await finishRun(1); }

/* KANAF-ORD-0038-ب: مجموعة تطلب "build" في suites.json تُشغَّل على بناء ثانٍ من الرأس نفسه بإعداد vite معلن
   (e2e/vite.<build>.config.mjs) — يُبنى مرة واحدة عند أول طلب. البناء الافتراضي أعلاه هو ما يُنشر. */
const VARIANTS = {};
function variantDist(variant) {
  if (VARIANTS[variant] !== undefined) return VARIANTS[variant];
  const cfg = path.join(E2E_DIR, `vite.${variant}.config.mjs`);
  const out = path.join(RUN_DIR, "build", `dist-${variant}`);
  VARIANTS[variant] = null;
  if (!/^[a-z0-9-]+$/.test(variant) || !fs.existsSync(cfg)) { fail(`build variant ${variant}: no ${cfg}`); return null; }
  log(`build variant ${variant} from app ${summary.heads.app.slice(0, 7)} with ${path.relative(APP_DIR, cfg)}`);
  const b = spawnSync("npx", ["vite", "build", "--config", cfg, "--outDir", out, "--emptyOutDir"], { cwd: APP_DIR, env: { ...process.env, VITE_API_BASE: API }, encoding: "utf8", timeout: 300000 });
  fs.writeFileSync(path.join(RUN_DIR, "build", `build-${variant}.log`), (b.stdout || "") + (b.stderr || ""));
  if (b.status !== 0 || !fs.existsSync(path.join(out, "index.html"))) { fail(`build variant ${variant} failed (exit ${b.status})`); return null; }
  const files = []; (function w(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); e.isDirectory() ? w(p) : files.push(p); } })(out);
  const sums = files.sort().map((f) => `${sha256(f)}  ${path.relative(out, f)}`).join("\n") + "\n";
  fs.writeFileSync(path.join(RUN_DIR, "build", `dist-${variant}.sha256`), sums);
  (summary.build.variants ||= {})[variant] = { config: path.relative(APP_DIR, cfg), config_sha256: sha256(cfg), files: files.length, dist_sha256_of_list: crypto.createHash("sha256").update(sums).digest("hex") };
  return (VARIANTS[variant] = out);
}

/* ---------- المجموعات ---------- */
for (const s of plan) {
  if (interrupted) break;
  const name = s.name, rec = (summary.suites[name] = { status: "NOT_RUN", executed: false });
  const file = path.join(SUITE_DIR, `${name}.mjs`);
  if (s.unknown || !fs.existsSync(file)) { rec.status = "MISSING"; rec.reason = s.unknown ? "not in suites file" : `no ${file}`; fail(`${name}: ${rec.reason}`); continue; }
  const suiteDist = s.build ? variantDist(s.build) : DIST;
  if (!suiteDist) { rec.status = "SETUP_FAILED"; rec.reason = `build variant ${s.build} failed`; fail(`${name}: ${rec.reason}`); continue; }
  if (s.build) rec.build = s.build;
  const purpose = `e2e-${RUN_ID}-${name}`.toLowerCase();
  const setupLog = path.join(RAW, `${name}.setup.log`);
  const baseEnv = { PATH: process.env.PATH, HOME: process.env.HOME, LANG: "C.UTF-8" };
  log(`suite ${name}: setup`);
  /* قاعدة جديدة + بذر — عبر الحارس (create-db يطبع TEST_DATABASE_URL و KANAF_TEST_MARKER) */
  const c = spawnSync(process.execPath, ["test-support/create-db.mjs", purpose], { cwd: SERVER_DIR, env: baseEnv, encoding: "utf8" });
  fs.appendFileSync(setupLog, `# create-db exit=${c.status}\n${(c.stderr || "").trim()}\n`);
  const dbEnv = {};
  for (const m of (c.stdout || "").matchAll(/^export (\w+)='([^']*)'$/gm)) dbEnv[m[1]] = m[2];
  if (c.status !== 0 || !dbEnv.TEST_DATABASE_URL || !dbEnv.KANAF_TEST_MARKER) { rec.status = "SETUP_FAILED"; rec.reason = "create-db failed"; fail(`${name}: ${rec.reason}`); continue; }
  const seedFile = path.join(RUN_DIR, "seed", `${name}.json`);
  /* أسرار JWT عشوائية لكل مجموعة، نفسها للبذر والخادم */
  const jwtEnv = { USER_JWT_SECRET: crypto.randomBytes(32).toString("hex"), ADMIN_JWT_SECRET: crypto.randomBytes(32).toString("hex") };
  const sd = spawnSync(process.execPath, ["test-support/seed-local.mjs"], { cwd: SERVER_DIR, env: { ...baseEnv, ...dbEnv, ...jwtEnv, KANAF_SEED_OUT: seedFile }, encoding: "utf8" });
  fs.appendFileSync(setupLog, `# seed exit=${sd.status}\n${(sd.stdout || "")}${(sd.stderr || "")}`);
  if (sd.status !== 0 || !fs.existsSync(seedFile)) { rec.status = "SETUP_FAILED"; rec.reason = "seed failed"; fail(`${name}: ${rec.reason}`); dropDb(purpose); continue; }
  const srvEnv = { ...baseEnv, ...dbEnv, PORT: String(SERVER_PORT), ALLOWED_ORIGINS: APP, KANAF_FAKE_MODEL: "1", KANAF_FAKE_LAZY_PAYMENTS: "1", ...jwtEnv };
  if (process.env.KANAF_E2E_PDF_CHROME) srvEnv.PUPPETEER_EXECUTABLE_PATH = process.env.KANAF_E2E_PDF_CHROME;
  /* KANAF-ORD-0038: متغيّرات خادم لمجموعة بعينها من suites.json (serverEnv)، و{APP} يُستبدل بعنوان التطبيق. */
  for (const [k, v] of Object.entries(s.serverEnv || {})) srvEnv[k] = String(v).replaceAll("{APP}", APP.replace(/\/+$/, ""));
  const srv = startOwned(process.execPath, ["test-support/run-local-server.mjs"], { cwd: SERVER_DIR, env: srvEnv }, path.join(RAW, `${name}.server.log`));
  const web = startOwned(process.execPath, [path.join(E2E_DIR, "serve-dist.mjs"), suiteDist, String(APP_PORT)], { cwd: E2E_DIR, env: baseEnv }, path.join(RAW, `${name}.app.log`));
  const notReady = await waitReady([`${API}/api/health`, `${APP}/`], [srv, web], READY_TIMEOUT);
  if (notReady) { rec.status = "SETUP_FAILED"; rec.reason = notReady; fail(`${name}: ${notReady}`); await stopOwned(); dropDb(purpose); continue; }
  if (s.approveContent) {
    const fx = spawnSync(process.execPath, ["test-support/fixture-sql.mjs", "UPDATE content_items SET clinical_review_status='approved', launch_enabled=true"], { cwd: SERVER_DIR, env: { ...baseEnv, ...dbEnv }, encoding: "utf8" });
    fs.appendFileSync(setupLog, `# fixture approveContent exit=${fx.status}\n${fx.stdout || ""}${fx.stderr || ""}`);
    if (fx.status !== 0) { rec.status = "SETUP_FAILED"; rec.reason = "content fixture refused or failed"; fail(`${name}: ${rec.reason}`); await stopOwned(); dropDb(purpose); continue; }
  }
  /* المجموعة: سجل خام كامل (stdout + stderr معاً) بلا ترشيح */
  const rawFile = path.join(RAW, `${name}.log`);
  const suiteEnv = { ...baseEnv, ...dbEnv, KANAF_E2E_API: API, KANAF_E2E_APP: APP, KANAF_E2E_SEED: seedFile, KANAF_SERVER_DIR: SERVER_DIR, KANAF_APP_DIR: APP_DIR,
    KANAF_E2E_RUN_DIR: path.join(RUN_DIR, "out"), KANAF_E2E_BUILD_REVISION: summary.build.revision, KANAF_E2E_BUILD_VARIANT: s.build || "default" };
  if (process.env.KANAF_E2E_CHROMIUM) suiteEnv.KANAF_E2E_CHROMIUM = process.env.KANAF_E2E_CHROMIUM;
  if (process.env.KANAF_E2E_PDF_CHROME) suiteEnv.KANAF_E2E_PDF_CHROME = process.env.KANAF_E2E_PDF_CHROME; // ORD-0038-ب: المجموعة تعرف إن كان الخادم يرسم الفاتورة
  if (process.env.PLAYWRIGHT_BROWSERS_PATH) suiteEnv.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH;
  fs.mkdirSync(suiteEnv.KANAF_E2E_RUN_DIR, { recursive: true });
  log(`suite ${name}: run (timeout ${SUITE_TIMEOUT}s)`);
  const t0 = Date.now();
  const proc = startOwned(process.execPath, [file, path.join(suiteEnv.KANAF_E2E_RUN_DIR, name)], { cwd: SUITE_DIR, env: suiteEnv }, rawFile);
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; try { process.kill(-proc.pid, "SIGKILL"); } catch {} }, SUITE_TIMEOUT * 1000);
  const exit = await new Promise((r) => proc.on("exit", (code, sig) => r(code ?? (sig ? 128 : 1))));
  clearTimeout(timer);
  if (interrupted) { rec.executed = true; rec.status = "INTERRUPTED"; rec.exit = exit; await finishRun(130); }
  rec.executed = true; rec.exit = timedOut ? 124 : exit; rec.seconds = Math.round((Date.now() - t0) / 1000);
  if (!fs.existsSync(rawFile)) { rec.status = "FAILED"; rec.reason = "raw log missing"; }
  else {
    const txt = fs.readFileSync(rawFile, "utf8");
    rec.pass = (txt.match(/^PASS\s/gm) || []).length; rec.fail = (txt.match(/^FAIL\s/gm) || []).length;
    rec.page_errors = (txt.match(/^PAGEERROR\b/gm) || []).length;
    rec.revision_line = (txt.match(/^REVISION .*$/m) || [null])[0];
    rec.raw_sha256 = sha256(rawFile);
    if (timedOut) { rec.status = "TIMEOUT"; rec.reason = `exceeded ${SUITE_TIMEOUT}s`; }
    else if (rec.exit !== 0) { rec.status = "FAILED"; rec.reason = `exit ${rec.exit}`; }
    else if (rec.fail > 0 || rec.pass === 0) { rec.status = "FAILED"; rec.reason = rec.pass === 0 ? "no PASS lines" : `${rec.fail} FAIL lines with exit 0`; }
    else rec.status = "PASSED";
  }
  if (rec.status !== "PASSED") fail(`${name}: ${rec.status} ${rec.reason || ""}`);
  log(`suite ${name}: ${rec.status} exit=${rec.exit} pass=${rec.pass} fail=${rec.fail} pageerror=${rec.page_errors}`);
  await stopOwned();
  dropDb(purpose);
}

function dropDb(purpose) {
  const d = spawnSync(process.execPath, ["test-support/drop-db.mjs", purpose], { cwd: SERVER_DIR, env: { PATH: process.env.PATH, HOME: process.env.HOME }, encoding: "utf8" });
  if (d.status !== 0) log(`drop-db ${purpose} exit=${d.status} ${(d.stderr || "").trim()}`);
}

const allPassed = summary.expected.every((n) => summary.suites[n]?.status === "PASSED");
await finishRun(allPassed && summary.failures.length === 0 ? 0 : 1);
