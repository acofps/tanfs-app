import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

/* ============================================================
   مكتبة مجموعات E2E — كل الإعداد من البيئة يضبطه المشغّل (run-all.mjs) لكل تشغيل
   (ORD-0003 ACC-03): لا مسار جلسة ولا منفذ مكتوب حرفياً. تشغيل مجموعة خارج
   المشغّل يحتاج المتغيرات نفسها، وغيابها فشل صريح لا افتراض.
     KANAF_E2E_API       عنوان الخادم المحلي (http://127.0.0.1:<port>) — يخدم اللوحة أيضاً
     KANAF_E2E_APP       عنوان تطبيق المستخدم المبني لهذا التشغيل
     KANAF_E2E_SEED      ملف seed.json لهذا التشغيل
     KANAF_SERVER_DIR / KANAF_APP_DIR   المستودعان (لسطر REVISION وأدوات الخادم)
     KANAF_E2E_BUILD_REVISION           الـcommit الذي بُني منه التطبيق في هذا التشغيل
     KANAF_E2E_CHROMIUM (اختياري)       متصفح بعينه؛ وإلا متصفح Playwright المثبّت
   ============================================================ */
function need(k) {
  const v = process.env[k];
  if (!v) { console.error(`E2E_CONFIG_MISSING ${k} — شغّل المجموعة عبر e2e/run-all.mjs أو اضبط المتغير`); process.exit(2); }
  return v;
}
export const API = need("KANAF_E2E_API");
export const ADM = API;
export const APP = need("KANAF_E2E_APP");
export const SERVER_DIR = need("KANAF_SERVER_DIR");
export const APP_DIR = need("KANAF_APP_DIR");
export const RUN_DIR = process.env.KANAF_E2E_RUN_DIR || path.resolve("out");
export const seed = JSON.parse(fs.readFileSync(need("KANAF_E2E_SEED"), "utf8"));

/* رأس كل سجل: الإصدار الذي شُغّل عليه الاختبار فعلاً — دليل لا استنتاج من الزمن. */
const rev = (dir) => { try { const h = execFileSync("git", ["-C", dir, "rev-parse", "--short", "HEAD"], { encoding: "utf8" }).trim(); const d = execFileSync("git", ["-C", dir, "status", "--porcelain", "--untracked-files=no"], { encoding: "utf8" }).trim(); return d ? h + "+dirty" : h; } catch { return "UNKNOWN"; } };
console.log(`REVISION kanaf-server=${rev(SERVER_DIR)} kanaf-app=${rev(APP_DIR)} dist-e2e=${process.env.KANAF_E2E_BUILD_REVISION || "UNKNOWN"}`);

export const blocked = [];

/* أخطاء الصفحة غير المتوقعة تُفشل المجموعة (ACC-03/4). الاستثناء محدود: نمط + معرّف
   الفحص الذي يتعمّده + سبب؛ لا سماح عام. السطر الخام PAGEERROR يبقى في السجل دائماً. */
export const pageErrors = [];
const allowed = [];
export function allowPageError(re, testId, reason) {
  if (!(re instanceof RegExp) || !testId || !reason) throw new Error("allowPageError يحتاج نمطاً ومعرّف فحص وسبباً");
  allowed.push({ re, testId, reason });
}

export async function launch() {
  const opts = { args: ["--no-sandbox"] };
  if (process.env.KANAF_E2E_CHROMIUM) opts.executablePath = process.env.KANAF_E2E_CHROMIUM;
  return chromium.launch(opts);
}
export async function newPage(browser, viewport = { width: 420, height: 900 }) {
  const ctx = await browser.newContext({ locale: "ar-SA", viewport });
  // حاجز ثانٍ: لا طلب يغادر الجهاز (الإنتاج أو غيره)
  await ctx.route("**/*", (route) => {
    const u = new URL(route.request().url());
    if (["127.0.0.1", "localhost"].includes(u.hostname)) return route.continue();
    blocked.push(u.hostname); return route.abort();
  });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => {
    const msg = String(e && e.message || e);
    console.log("PAGEERROR", msg);
    const a = allowed.find((x) => x.re.test(msg));
    pageErrors.push({ msg, allowedFor: a ? a.testId : null });
  });
  return { ctx, page };
}

/* يكتب fixture في قاعدة هذا التشغيل عبر test-support/fixture-sql.mjs — الحارس يتحقق من العزل
   (مضيف، دور، علامة، nonce) قبل أي كتابة. TEST_DATABASE_URL و KANAF_TEST_MARKER من المشغّل. */
export function fixtureSql(sql) {
  need("TEST_DATABASE_URL"); need("KANAF_TEST_MARKER");
  return execFileSync(process.execPath, [path.join(SERVER_DIR, "test-support", "fixture-sql.mjs"), sql],
    { cwd: SERVER_DIR, encoding: "utf8", env: { PATH: process.env.PATH, HOME: process.env.HOME, TEST_DATABASE_URL: process.env.TEST_DATABASE_URL, KANAF_TEST_MARKER: process.env.KANAF_TEST_MARKER } }).trim();
}

/* نهاية كل مجموعة: فحص أخطاء الصفحة ثم الملخص ورمز الخروج. */
export function finish(R) {
  const unexpected = pageErrors.filter((e) => !e.allowedFor);
  const label = "P0 no unexpected page errors (pageerror) during the suite";
  const okPE = unexpected.length === 0;
  R.push([label, okPE, okPE ? "" : JSON.stringify(unexpected.map((e) => e.msg).slice(0, 5))]);
  console.log(`${okPE ? "PASS" : "FAIL"}  ${label}${okPE ? "" : "  (" + unexpected.length + ": " + unexpected.map((e) => e.msg).slice(0, 3).join(" | ") + ")"}`);
  for (const e of pageErrors.filter((x) => x.allowedFor)) console.log(`NOTE  allowed pageerror for ${e.allowedFor}: ${e.msg}`);
  const f = R.filter((r) => !r[1]).length;
  console.log(`\n${R.length - f}/${R.length} passed`);
  process.exit(f ? 1 : 0);
}

export async function buttons(page) {
  return page.$$eval("button, a", (els) => els.map((e) => (e.innerText || e.getAttribute("aria-label") || "").trim()).filter(Boolean));
}
export async function login(page, who) {
  await page.goto(APP); await page.waitForTimeout(1200);
  await page.getByRole("button", { name: "تسجيل الدخول" }).first().click();
  await page.fill('input[type=email]', seed[who].email);
  await page.fill('input[type=password]', seed[who].password);
  await page.getByRole("button", { name: "دخول", exact: true }).click();
  await page.waitForTimeout(2000);
}
