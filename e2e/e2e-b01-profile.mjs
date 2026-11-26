/* E2E — KANAF-ORD-0002 B-01: إعداد الملف الأول يُحفظ في الخادم (الفئة العمرية والجنس والصورة)،
   والتحرير لا يكتب «SA» لمن لم يختر دولة، و«إلغاء» يعيد آخر قيم محفوظة، والصورة في الرأس من الخادم.
   fixture معلن (قاعدة معزولة): رمز تحقق البريد يُضبط في email_verification_codes بقيمة معروفة —
   SMTP معطّل في بيئة الاختبار فلا بريد يصل. */
import { launch, newPage, login, API, APP, SERVER_DIR, RUN_DIR, fixtureSql, blocked, finish } from "./lib.mjs";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
const R = []; const ok = (l, c, x = "") => { R.push([l, !!c, x]); console.log(`${c ? "PASS" : "FAIL"}  ${l}${!c && x ? "  (" + x + ")" : ""}`); };
const OUT = process.argv[2] || "./out";
/* fixture عبر الحارس (fixture-sql.mjs) لا psql مباشرة على عنوان من ملف */
const psql = (sql) => fixtureSql(sql);
const CODE = "246810";
const codeHash = execFileSync(process.execPath, ["-e", `import("bcrypt").then(b=>b.default.hash("${CODE}",4)).then(h=>process.stdout.write(h))`], { cwd: SERVER_DIR, encoding: "utf8" });
const EMAIL = `b01-${Date.now().toString(36)}@kanaf.test`;
/* صورة حقيقية: لقطة شاشة PNG تولّدها Chromium نفسها أول التشغيل (لا ملف خارجي). */
const AVATAR = path.join(RUN_DIR, `b01-avatar-${process.pid}.png`);
const b = await launch();
const server = (page, path) => page.evaluate(async ([api, p]) => {
  const t = JSON.parse(localStorage.getItem("kanaf.auth.v1") || "null");
  const r = await fetch(api + p, { headers: { Authorization: `Bearer ${t && t.accessToken}` } });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}, [API, path]);
const openProfile = async (page) => { await page.getByRole("button", { name: "الملف الشخصي والإعدادات" }).first().click(); await page.waitForTimeout(800); };

try {
  const { ctx, page } = await newPage(b);
  await page.goto(APP); await page.waitForTimeout(1200);
  await page.screenshot({ path: AVATAR, clip: { x: 0, y: 0, width: 300, height: 300 } });
  await page.getByRole("button", { name: "تسجيل الدخول" }).first().click(); await page.waitForTimeout(800);
  await page.getByRole("button", { name: "حساب جديد" }).click(); await page.waitForTimeout(500);
  await page.fill('input[placeholder="الاسم"]', "مستخدم إعداد");
  await page.fill("input[type=email]", EMAIL);
  await page.fill("input[type=password]", "Kanaf-e2e-Pass-2026");
  { const c = page.getByRole("button", { name: /أوافق على سياسة الخصوصية/ }); const bx = await c.boundingBox();
    await c.click({ position: { x: bx.width - 10, y: bx.height / 2 } }); } // مربع الموافقة (يمين)، لا رابط السياسة داخل النص
  await page.getByRole("button", { name: "متابعة والتحقق من البريد" }).click();
  await page.waitForTimeout(2000);
  psql(`UPDATE email_verification_codes SET code_hash = '${codeHash}' WHERE email = '${EMAIL}' AND consumed_at IS NULL`);
  await page.locator('input[placeholder="______"]').fill(CODE);
  await page.getByRole("button", { name: "تأكيد وإنشاء الحساب" }).click(); await page.waitForTimeout(2000);
  ok("R1 a new account reaches the first-profile setup screen", await page.getByText("الفئة العمرية").count() >= 1);

  /* فشل الحفظ أولاً: لا إكمال كأنه حُفظ */
  await page.route("**/api/me/profile", (route) => (route.request().method() === "PATCH" ? route.fulfill({ status: 500, contentType: "application/json", body: "{}" }) : route.continue()));
  await page.locator("input[type=file]").setInputFiles(AVATAR);
  await page.getByRole("button", { name: "30 - 40", exact: true }).first().click();
  await page.getByRole("button", { name: "أنثى" }).click();
  await page.getByRole("button", { name: "متابعة", exact: true }).click(); await page.waitForTimeout(1500);
  ok("S1 save failure is shown on the setup screen (not silently continued)", await page.getByTestId("setup-save-error").count() === 1 && await page.getByText("الفئة العمرية").count() >= 1);
  await page.unroute("**/api/me/profile");
  await page.getByRole("button", { name: "إعادة المحاولة" }).click(); await page.waitForTimeout(3000);
  const p1 = await server(page, "/api/me/profile");
  ok("S2 after retry: age range and gender are on the server", p1.body.profile?.ageRange === "30-40" && p1.body.profile?.gender === "female", JSON.stringify(p1.body.profile));
  ok("S3 the photo chosen at setup is on the server", p1.body.profile?.photo?.exists === true, JSON.stringify(p1.body.profile?.photo));
  ok("S4 setup did not write a country", p1.body.profile?.country == null, String(p1.body.profile?.country));
  ok("S5 the header avatar is the server image (blob: URL), not a local data: URL", /^blob:/.test(await page.locator('button[aria-label="الملف الشخصي والإعدادات"] img').getAttribute("src").catch(() => "")));

  /* بعد إعادة التحميل */
  await page.reload(); await page.waitForTimeout(3000);
  await openProfile(page);
  const txt = await page.locator("body").innerText();
  ok("F1 after reload the profile shows the saved values", /30/.test(txt) && /أنثى/.test(txt));
  ok("F2 after reload the header avatar still comes from the server", /^blob:/.test(await page.locator('button[aria-label="الملف الشخصي والإعدادات"] img').getAttribute("src").catch(() => "")));

  /* تحرير: الإلغاء يعيد المحفوظ، والحفظ لا يكتب SA */
  await page.getByRole("button", { name: "تعديل الملف الشخصي" }).click(); await page.waitForTimeout(400);
  ok("E1 the country selector starts as «غير محددة», not a pre-filled Saudi Arabia", (await page.locator("select").first().inputValue()) === "");
  await page.getByRole("button", { name: "ذكر" }).first().click();
  await page.getByRole("button", { name: "إلغاء", exact: true }).click(); await page.waitForTimeout(300);
  await page.getByRole("button", { name: "تعديل الملف الشخصي" }).click(); await page.waitForTimeout(300);
  ok("E2 «إلغاء» restored the saved gender (no unsaved edit kept as if real)", (await page.locator("button").filter({ hasText: /^أنثى$/ }).first().evaluate((e) => getComputedStyle(e).color)) === "rgb(255, 255, 255)");
  await page.getByRole("button", { name: "50 - 60", exact: true }).first().click();
  await page.getByRole("button", { name: "حفظ", exact: true }).click(); await page.waitForTimeout(1500);
  const p2 = await server(page, "/api/me/profile");
  ok("E3 saving another field does not invent country SA", p2.body.profile?.country == null && p2.body.profile?.ageRange === "50-60", JSON.stringify(p2.body.profile));

  /* خروج ودخول بحساب آخر: لا وراثة للصورة */
  await page.getByRole("button", { name: /تسجيل الخروج/ }).click(); await page.waitForTimeout(1200);
  await login(page, "user2");
  ok("L1 the next account on this browser does not show the previous account's photo", await page.locator('button[aria-label="الملف الشخصي والإعدادات"] img').count() === 0);
  await ctx.close();
} catch (e) { ok("!! stopped: " + e.message.split("\n").slice(0, 3).join(" / "), false); try { for (const c of b.contexts()) for (const p of c.pages()) await p.screenshot({ path: `${OUT}-b01-stopped.png` }); } catch {} }
ok("Z nothing left the machine except blocked font requests", [...new Set(blocked)].every((h) => h === "fonts.googleapis.com" || h === "fonts.gstatic.com"), JSON.stringify([...new Set(blocked)]));
await b.close();
finish(R);
