/* E2E — KANAF-ORD-0002 B-07: تعديل إداري مخوّل للعنوان/التصنيف/الترتيب → DB → قراءة التطبيق → ظهور القيمة،
   ورفض غير المخوّل؛ والجنس يظهر في ملف المستخدم الإداري بنفس صلاحية الفئة العمرية.
   الحسابات اصطناعية من seed-local؛ القاعدة معزولة؛ fixture معلن: المحتوى معتمد (e2e/README.md). */
import { launch, newPage, login, seed, API, ADM, blocked, finish } from "./lib.mjs";
const R = []; const ok = (l, c, x = "") => { R.push([l, !!c, x]); console.log(`${c ? "PASS" : "FAIL"}  ${l}${!c && x ? "  (" + x + ")" : ""}`); };
const OUT = process.argv[2] || "./out";
const b = await launch();
async function adminLogin(who) {
  const { ctx, page } = await newPage(b, { width: 1366, height: 900 });
  await page.goto(ADM + "/"); await page.waitForTimeout(800);
  await page.fill("input[type=email]", seed[who].email);
  await page.fill("input[type=password]", seed[who].password);
  await page.getByRole("button", { name: "دخول" }).click(); await page.waitForTimeout(1500);
  return { ctx, page };
}
const adm = (page, method, path, body) => page.evaluate(async ([m, p, bd]) => {
  const r = await fetch(p, { method: m, credentials: "include", headers: { "Content-Type": "application/json" }, body: bd ? JSON.stringify(bd) : undefined });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}, [method, path, body]);
const NEW_TITLE = "استعادة النشاط (عنوان من اللوحة)";

try {
  /* غير المخوّل أولاً */
  const sup = await adminLogin("support");
  let r = await adm(sup.page, "PATCH", "/admin/content/journey/reactivate_your_day/presentation", { title: "محاولة", reason: "اختبار صلاحية" });
  ok("A1 a role without content:edit_presentation is refused by the server (403)", r.status === 403, String(r.status));
  await sup.ctx.close();

  /* المخوّل */
  const cm = await adminLogin("content");
  r = await adm(cm.page, "PATCH", "/admin/content/journey/reactivate_your_day/presentation", { title: NEW_TITLE, category: "energy", displayOrder: 99, reason: "اختبار B-07" });
  ok("A2 content manager edits title/order (200)", r.status === 200, JSON.stringify(r.body).slice(0, 160));
  r = await adm(cm.page, "PATCH", "/admin/content/journey/break_the_thought_loop/presentation", { category: "zz_unknown_category", reason: "اختبار B-07 (تصنيف لا يعرفه التطبيق)" });
  ok("A3 an unknown category is accepted by the admin API (free text) — the app must fall back", r.status === 200, String(r.status));
  const u0 = await adm(cm.page, "GET", `/admin/users`);
  ok("A4 content manager cannot read the user directory (no users:view) — gender is not exposed to that role", u0.status === 403, String(u0.status));
  await cm.ctx.close();

  /* التطبيق يقرأ */
  const { ctx, page } = await newPage(b);
  await login(page, "user");
  await page.getByRole("button", { name: "مساري", exact: true }).first().click(); await page.waitForTimeout(400);
  await page.getByRole("button", { name: /رحلات تنفس/ }).first().click(); await page.waitForTimeout(800);
  const hub = await page.locator("body").innerText();
  ok("U1 the app shows the title saved by the admin", hub.includes(NEW_TITLE));
  ok("U2 …and the admin's display order (99 → after the other journeys)", hub.indexOf(NEW_TITLE) > hub.indexOf("الاقتراب من الآخرين"), `${hub.indexOf(NEW_TITLE)} vs ${hub.indexOf("الاقتراب من الآخرين")}`);
  ok("U3 a journey with an unknown category still shows (falls back to its bundled category)", hub.includes("الخروج من دوامة التفكير"));
  await page.getByRole("button", { name: "القلق والتفكير" }).first().click(); await page.waitForTimeout(400);
  ok("U4 …under its bundled category filter", (await page.locator("body").innerText()).includes("الخروج من دوامة التفكير"));
  await page.getByRole("button", { name: new RegExp(NEW_TITLE.replace(/[()]/g, "\\$&")) }).first().click().catch(async () => {
    await page.getByRole("button", { name: "الكل" }).first().click(); await page.waitForTimeout(300);
    await page.getByRole("button", { name: /عنوان من اللوحة/ }).first().click();
  });
  await page.waitForTimeout(600);
  ok("U5 the detail screen uses the same title", (await page.locator("body").innerText()).includes(NEW_TITLE));
  await page.screenshot({ path: `${OUT}-b07-journeys.png` });
  /* الجنس في ملف الإدارة */
  await page.evaluate(async (api) => {
    const t = JSON.parse(localStorage.getItem("kanaf.auth.v1"));
    await fetch(`${api}/api/me/profile`, { method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${t.accessToken}` }, body: JSON.stringify({ gender: "female" }) });
  }, API);
  await ctx.close();

  const own = await adminLogin("support");
  const list = await adm(own.page, "GET", `/admin/users?q=${encodeURIComponent(seed.user.email)}`);
  const uid = (list.body.users || list.body.items || []).find((x) => x.email === seed.user.email)?.id;
  const det = await adm(own.page, "GET", `/admin/users/${uid}`);
  ok("G1 the admin API (users:view) returns the saved gender", det.status === 200 && (det.body.user || det.body).gender === "female", `${det.status} ${JSON.stringify(det.body).slice(0, 120)}`);
  await own.page.locator("aside nav a", { hasText: "المستخدمون" }).first().click(); await own.page.waitForTimeout(800);
  await own.page.locator("tr", { hasText: seed.user.email }).locator("a", { hasText: "الملف" }).first().click(); await own.page.waitForTimeout(1200);
  const prof = await own.page.locator("body").innerText();
  ok("G2 the admin user profile shows «الجنس: أنثى» (was fetched but never displayed)", /الجنس\s*\n?\s*أنثى/.test(prof) || /الجنسأنثى/.test(prof.replace(/\s/g, "")), prof.slice(prof.indexOf("الفئة العمرية"), prof.indexOf("الفئة العمرية") + 80));
  await own.page.screenshot({ path: `${OUT}-b07-admin-user.png` });
  await own.ctx.close();
} catch (e) { ok("!! stopped: " + e.message.split("\n").slice(0, 3).join(" / "), false); try { for (const c of b.contexts()) for (const p of c.pages()) await p.screenshot({ path: `${OUT}-b07-stopped.png` }); } catch {} }
ok("Z nothing left the machine except blocked font requests", [...new Set(blocked)].every((h) => h === "fonts.googleapis.com" || h === "fonts.gstatic.com"), JSON.stringify([...new Set(blocked)]));
await b.close();
finish(R);
