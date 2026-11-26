/* E2E — R15-01 خطة الأمان ودائرة الدعم عبر الواجهة الفعلية (Chromium) */
import { launch, newPage, login, APP, blocked, finish } from "./lib.mjs";
const R = []; const ok = (l, c, x = "") => { R.push([l, !!c, x]); console.log(`${c ? "PASS" : "FAIL"}  ${l}${!c && x ? "  (" + x + ")" : ""}`); };
const MARK = "علامة-E2E-" + Math.random().toString(36).slice(2, 8);
const b = await launch();
const openPlan = async (page) => {
  await page.getByRole("button", { name: "حسابي" }).click(); await page.waitForTimeout(500);
  await page.getByRole("button", { name: /خطة الأمان الشخصية/ }).click(); await page.waitForTimeout(800);
};
const openCircle = async (page) => {
  await page.getByRole("button", { name: "حسابي" }).click(); await page.waitForTimeout(500);
  await page.getByRole("button", { name: /دائرة الدعم/ }).click(); await page.waitForTimeout(800);
};
try {
  let { ctx, page } = await newPage(b);
  await login(page, "user");
  await openPlan(page);
  const areas = page.locator("textarea");
  ok("E1 safety plan screen shows 3 fields", (await areas.count()) === 3);
  await areas.nth(0).fill(MARK); await areas.nth(1).fill("أتمشى وأكلم صديق"); await areas.nth(2).fill("بيت أهلي");
  await page.getByRole("button", { name: "حفظ خطتي" }).click();
  await page.getByText("تم الحفظ ✓").waitFor({ timeout: 5000 });
  ok("E2 'تم الحفظ' appears after server save", true);
  await page.screenshot({ path: `${process.argv[2]}-plan-saved.png` });

  await page.reload(); await page.waitForTimeout(2500);
  await openPlan(page);
  ok("E3 after a full page reload the plan comes back from the server", (await page.locator("textarea").nth(0).inputValue()) === MARK);

  await openCircle(page);
  const inputs = page.locator("input:not([type=range])");
  await inputs.nth(0).fill("أخوي"); await inputs.nth(1).fill("0500000099"); await inputs.nth(2).fill("أخ");
  await page.getByRole("button", { name: "إضافة", exact: true }).click(); await page.waitForTimeout(1200);
  ok("E4 contact added via server appears with call link", await page.locator('a[href="tel:0500000099"]').count() === 1);
  await inputs.nth(1).fill("abc"); await inputs.nth(0).fill("ثاني");
  await page.getByRole("button", { name: "إضافة", exact: true }).click(); await page.waitForTimeout(1000);
  ok("E5 invalid phone shows an error and adds nothing", await page.getByText("رقم الجوال غير صحيح").count() === 1 && await page.locator('a[href^="tel:"]').count() === 1);

  /* لوحة الأزمة تعرض الدائرة بعد إعادة التحميل */
  await page.reload(); await page.waitForTimeout(2500);
  await page.getByRole("button", { name: "أحتاج مساعدة عاجلة" }).click(); await page.waitForTimeout(800);
  await page.getByRole("button", { name: /نعم، أحتاج مساعدة فورية/ }).click(); await page.waitForTimeout(800);
  await page.screenshot({ path: `${process.argv[2]}-crisis.png` });
  const crisisText = await page.locator("body").innerText();
  ok("E6 crisis panel (after reload) still shows the public numbers", /920033360/.test(crisisText) && /997/.test(crisisText));
  await page.getByRole("button", { name: "رجوع" }).first().click(); await page.waitForTimeout(400);
  await page.getByRole("button", { name: /لا، بس حاب أفهم أكثر/ }).click(); await page.waitForTimeout(600);
  const laterText = await page.locator("body").innerText();
  await page.screenshot({ path: `${process.argv[2]}-crisis-later.png` });
  ok("E7 crisis panel (non-urgent stage) shows the saved contact and plan link after reload", /أخوي/.test(laterText) && /شوف خطة أمانك الشخصية/.test(laterText));

  /* انقطاع الخادم أثناء الحفظ: لا «تم الحفظ» والنص يبقى */
  await page.goto(APP); await page.waitForTimeout(2000);
  await openPlan(page);
  await page.route("**/api/me/safety-plan", (r) => r.abort());
  await page.locator("textarea").nth(1).fill("نص لم يُحفظ");
  await page.getByRole("button", { name: "حفظ خطتي" }).click(); await page.waitForTimeout(1200);
  ok("E8 network failure: no false 'saved' and the typed text stays", await page.getByText("تم الحفظ ✓").count() === 0
     && await page.getByText(/ما قدرنا نحفظ/).count() === 1 && (await page.locator("textarea").nth(1).inputValue()) === "نص لم يُحفظ");
  await page.unroute("**/api/me/safety-plan");

  /* تبديل الحساب على نفس المتصفح */
  await page.getByRole("button", { name: "حسابي" }).click(); await page.waitForTimeout(400);
  await page.getByRole("button", { name: "الملف الشخصي والإعدادات" }).click(); await page.waitForTimeout(600);
  await page.getByRole("button", { name: /تسجيل الخروج/ }).click(); await page.waitForTimeout(1200);
  await page.getByRole("button", { name: "أحتاج مساعدة عاجلة" }).click(); await page.waitForTimeout(600);
  await page.getByRole("button", { name: /لا، بس حاب أفهم أكثر/ }).click(); await page.waitForTimeout(600);
  const loggedOut = await page.locator("body").innerText();
  ok("E9 after logout the crisis panel no longer shows the previous user's contact", !/أخوي/.test(loggedOut) && /937/.test(loggedOut));
  await ctx.close();
  ({ ctx, page } = await newPage(b));
  await login(page, "user2");
  await openPlan(page);
  ok("E10 another account on the same browser sees an empty plan", (await page.locator("textarea").nth(0).inputValue()) === "");
  const all = await page.locator("body").innerText();
  ok("E11 no trace of user1's text for user2", !all.includes(MARK));
  await ctx.close();
} catch (e) { ok("!! stopped: " + e.message.split("\n")[0], false); }
ok("E12 nothing left the machine except blocked font requests", [...new Set(blocked)].every((h) => h === "fonts.googleapis.com" || h === "fonts.gstatic.com"), JSON.stringify([...new Set(blocked)]));
await b.close();
finish(R);
