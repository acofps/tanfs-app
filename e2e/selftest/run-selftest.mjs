#!/usr/bin/env node
/* ============================================================
   اختبارات قبول المشغّل run-all.mjs نفسه (ORD-0003 ACC-03) — بمجموعات اصطناعية، قبل اختبارات التطبيق.
     node e2e/selftest/run-selftest.mjs [results-root]
   كل حالة تشغّل المشغّل الحقيقي (تجهيز حقيقي: قاعدة معزولة + خادم + بناء) وتتحقق من رمز خروجه ومن
   الدليل على القرص (summary.json والسجل الخام). يخرج بغير صفر إن خالفت أي حالة المتوقع.
   ============================================================ */
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawn, spawnSync, execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const E2E = path.resolve(HERE, "..");
const APP = path.resolve(E2E, "..");
const ROOT = path.resolve(process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), "kanaf e2e اختبار ")));
fs.mkdirSync(ROOT, { recursive: true });
const RUNNER = path.join(E2E, "run-all.mjs");
const baseEnv = { ...process.env, KANAF_E2E_SUITE_DIR: path.join(HERE, "suites"), KANAF_E2E_SUITES_FILE: path.join(HERE, "suites.json"), KANAF_E2E_RESULTS: ROOT };
delete baseEnv.SUPERUSER_URL;
const results = [];
const check = (id, label, cond, detail = "") => { results.push({ id, label, ok: !!cond, detail }); console.log(`${cond ? "PASS" : "FAIL"}  ${id} ${label}${detail ? "  (" + detail + ")" : ""}`); };
const sum = (runId) => JSON.parse(fs.readFileSync(path.join(ROOT, runId, "summary.json"), "utf8"));
const raw = (runId, suite) => { const p = path.join(ROOT, runId, "raw", `${suite}.log`); return fs.existsSync(p) ? fs.readFileSync(p, "utf8") : null; };
let n = 0;
function run(suites, extraEnv = {}) {
  const runId = `st-${process.pid}-${++n}`;
  const r = spawnSync(process.execPath, [RUNNER, ...suites], { cwd: E2E, env: { ...baseEnv, ...extraEnv, KANAF_E2E_RUN_ID: runId }, encoding: "utf8", timeout: 900000 });
  return { runId, code: r.status, out: (r.stdout || "") + (r.stderr || "") };
}
console.log(`selftest results root: ${ROOT}`);

/* T1 نجاح */
let r = run(["st-pass"]);
check("T1", "a passing suite → runner exit 0", r.code === 0 && sum(r.runId).suites["st-pass"].status === "PASSED", `exit ${r.code}`);

/* T2 خروج 7 */
r = run(["st-exit7"]);
let s = sum(r.runId), lg = raw(r.runId, "st-exit7") || "";
check("T2", "a suite exiting 7 → runner non-zero; raw log keeps exit cause, PAGEERROR line and stderr", r.code !== 0 && s.suites["st-exit7"].exit === 7 && s.suites["st-exit7"].status === "FAILED" && /^PAGEERROR SYNTHETIC_RUNTIME_FAILURE$/m.test(lg) && /stderr: synthetic failure reason/.test(lg), `exit ${r.code}, suite exit ${s.suites["st-exit7"].exit}`);

/* T3 مهلة */
r = run(["st-timeout"], { KANAF_E2E_SUITE_TIMEOUT: "8" });
s = sum(r.runId);
check("T3", "a suite exceeding the timeout → TIMEOUT and runner non-zero", r.code !== 0 && s.suites["st-timeout"].status === "TIMEOUT" && s.suites["st-timeout"].exit === 124, `exit ${r.code}, status ${s.suites["st-timeout"].status}`);

/* T4 pageerror غير متوقع */
r = run(["st-pageerror"]);
s = sum(r.runId); lg = raw(r.runId, "st-pageerror") || "";
check("T4", "an unexpected pageerror fails the scenario although the other assertions passed; it stays in the raw log", r.code !== 0 && s.suites["st-pageerror"].status === "FAILED" && /^PAGEERROR .*SYNTHETIC_UNEXPECTED_PAGEERROR/m.test(lg) && /^PASS  S1 /m.test(lg) && /^FAIL  P0 /m.test(lg), `exit ${r.code}`);

/* T5 نجاح أخير لا يمحو فشلاً سابقاً */
r = run(["st-exit7", "st-pass"]);
s = sum(r.runId);
check("T5", "a later success does not erase an earlier failure", r.code !== 0 && s.suites["st-exit7"].status === "FAILED" && s.suites["st-pass"].status === "PASSED" && s.counts.failed === 1, `exit ${r.code}`);

/* T6 مجموعة مفقودة */
r = run(["st-pass", "st-missing"]);
s = sum(r.runId);
check("T6", "a missing suite → MISSING, runner non-zero", r.code !== 0 && s.suites["st-missing"].status === "MISSING" && s.counts.not_run === 1, `exit ${r.code}`);

/* T7 فشل تجهيز: الخادم لا يجهز ضمن المهلة */
r = run(["st-pass"], { KANAF_E2E_READY_TIMEOUT: "0" });
s = sum(r.runId);
check("T7", "setup failure (not ready) → suite not run, runner non-zero", r.code !== 0 && s.suites["st-pass"].status === "SETUP_FAILED" && !s.suites["st-pass"].executed, `exit ${r.code}`);

/* T8 فشل تجهيز: مستودع خادم غير صالح */
const fakeServer = fs.mkdtempSync(path.join(os.tmpdir(), "kanaf لا خادم "));
r = run(["st-pass"], { KANAF_SERVER_DIR: fakeServer });
s = sum(r.runId);
check("T8", "preflight failure (server dir without test-support) → nothing runs, runner non-zero", r.code !== 0 && s.counts.executed === 0 && s.failures.some((f) => /create-db/.test(f)), `exit ${r.code}`);

/* T9 فشل بناء: نسخة من التطبيق فيها خطأ تركيبي committed */
const broken = fs.mkdtempSync(path.join(os.tmpdir(), "kanaf تطبيق معطوب "));
execFileSync("git", ["clone", "-q", APP, broken]);
fs.symlinkSync(path.join(APP, "node_modules"), path.join(broken, "node_modules"));
fs.appendFileSync(path.join(broken, "src", "main.jsx"), "\nconst = ;\n");
execFileSync("git", ["-C", broken, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qam", "broken"]);
r = run(["st-pass"], { KANAF_APP_DIR: broken, KANAF_SERVER_DIR: path.resolve(APP, "..", "kanaf-server") });
s = sum(r.runId);
check("T9", "build failure → no suite runs on an old build, runner non-zero", r.code !== 0 && s.counts.executed === 0 && s.failures.some((f) => /build failed/.test(f)), `exit ${r.code}`);

/* T10 شجرة غير نظيفة: البناء لا يُنسب */
fs.appendFileSync(path.join(broken, "src", "main.jsx"), "\n// dirty\n");
execFileSync("git", ["-C", broken, "checkout", "-q", "HEAD~1", "--", "src/main.jsx"]);
fs.appendFileSync(path.join(broken, "src", "main.jsx"), "\n// uncommitted\n");
r = run(["st-pass"], { KANAF_APP_DIR: broken, KANAF_SERVER_DIR: path.resolve(APP, "..", "kanaf-server") });
s = sum(r.runId);
check("T10", "dirty app tree → build refused, nothing runs, runner non-zero", r.code !== 0 && s.counts.executed === 0 && s.failures.some((f) => /غير نظيفة/.test(f)), `exit ${r.code}`);

/* T11 تشغيلان متزامنان: إيقاف أحدهما لا يقتل الآخر ولا تختلط قاعدتاهما وسجلاتهما */
const idA = `st-${process.pid}-A`, idB = `st-${process.pid}-B`;
const A = spawn(process.execPath, [RUNNER, "st-health"], { cwd: E2E, env: { ...baseEnv, KANAF_E2E_RUN_ID: idA, ST_HEALTH_SECONDS: "40" }, stdio: "ignore" });
const B = spawn(process.execPath, [RUNNER, "st-health"], { cwd: E2E, env: { ...baseEnv, KANAF_E2E_RUN_ID: idB, ST_HEALTH_SECONDS: "40" }, stdio: "ignore" });
const exitOf = (p) => new Promise((res) => p.on("exit", (c) => res(c)));
/* انتظر حتى تبدأ مجموعة A فعلاً (سجلها الخام موجود) ثم أوقف A */
for (let i = 0; i < 240 && !fs.existsSync(path.join(ROOT, idA, "raw", "st-health.log")); i++) await new Promise((x) => setTimeout(x, 500));
await new Promise((x) => setTimeout(x, 3000));
A.kill("SIGTERM");
const [ca, cb] = await Promise.all([exitOf(A), exitOf(B)]);
const sa = sum(idA), sb = sum(idB);
check("T11", "two concurrent runs: stopping A (130) leaves B running to success; separate ports, databases and logs",
  ca === 130 && cb === 0 && sb.suites["st-health"].status === "PASSED" && sa.ports.server !== sb.ports.server && sa.ports.app !== sb.ports.app && sa.run_id !== sb.run_id,
  `A exit ${ca}, B exit ${cb}, ports A ${JSON.stringify(sa.ports)} B ${JSON.stringify(sb.ports)}`);

fs.rmSync(broken, { recursive: true, force: true }); fs.rmSync(fakeServer, { recursive: true, force: true });
const f = results.filter((x) => !x.ok).length;
fs.writeFileSync(path.join(ROOT, "selftest-report.json"), JSON.stringify({ at: new Date().toISOString(), runner: RUNNER, results }, null, 2));
console.log(`\n${results.length - f}/${results.length} runner acceptance checks passed — report ${path.join(ROOT, "selftest-report.json")}`);
process.exit(f ? 1 : 0);
