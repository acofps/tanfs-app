/* E2E — KANAF-ORD-0002 B-05: تذكير «باقي يومين على انتهاء اشتراكك» من نهاية الفترة الفعلية
   (current_period_end من مسار الفوترة) لا من startedAt + مدة الباقة.
   رد /api/payments/subscription يُستبدل داخل المتصفح بحالات مصنوعة (fixture معلن):
   لا اشتراك حقيقي يُنشأ ولا دفع. الحساب محلي في التطبيق، فهذا يختبره كما يراه المستخدم. */
import { launch, newPage, login, blocked, finish } from "./lib.mjs";
const R = []; const ok = (l, c, x = "") => { R.push([l, !!c, x]); console.log(`${c ? "PASS" : "FAIL"}  ${l}${!c && x ? "  (" + x + ")" : ""}`); };
const b = await launch();
const DAY = 86400000;
/* تاريخ تقويمي محلي + n يوماً عند الظهر (بعيداً عن حدود منتصف الليل) */
const localNoonPlus = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d.toISOString(); };
const sub = (over) => ({
  subscription: { id: "sub-test", planId: "monthly", planName: "شهري", status: "active", billingCycle: "monthly", priceSar: 29, currency: "SAR",
    startedAt: new Date(Date.now() - 28 * DAY).toISOString(), currentPeriodStart: new Date(Date.now() - 28 * DAY).toISOString(),
    currentPeriodEnd: localNoonPlus(2), renewalDate: localNoonPlus(2), cancelAtPeriodEnd: false, renewalMode: "manual", ...over },
  entitled: true, currency: "SAR",
});
const reminderCount = async (page) => {
  await page.getByRole("button", { name: "التنبيهات" }).first().click(); await page.waitForTimeout(500);
  const n = ((await page.locator("body").innerText()).match(/باقي يومين على انتهاء اشتراكك/g) || []).length;
  await page.getByRole("button", { name: "إغلاق التنبيهات" }).click(); await page.waitForTimeout(300);
  return n;
};
let current = sub({});
try {
  const { ctx, page } = await newPage(b);
  await page.route("**/api/payments/subscription", (route) => (route.request().method() === "GET"
    ? route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(current) }) : route.continue()));
  await login(page, "user");
  /* KANAF-ORD-0053: كان طرف 10 مكتوباً عنده «متعب جداً». المؤشر عند أعلى قيمة يجب أن يقع عند الوصف الأعلى. */
  for (const [high, low, i] of [["مرتاح جداً", "متعب جداً", 0], ["ممتازة", "سيئة", 1], ["نشيط", "منهك", 2]]) {
    const el = page.locator("input[type=range]").nth(i); const box = await el.boundingBox();
    await page.mouse.click(box.x + 6, box.y + box.height / 2); const v = Number(await el.inputValue());
    const hx = (await page.getByText(high, { exact: true }).first().boundingBox()).x, lx = (await page.getByText(low, { exact: true }).first().boundingBox()).x;
    ok(`S${i + 1} the 10 end of the slider is labelled «${high}», the 0 end «${low}»`, v >= 9 ? hx < lx : v <= 1 && hx > lx, JSON.stringify({ v, hx, lx }));
  }
  const caseRun = async (label, payload, expect) => {
    current = payload; await page.reload(); await page.waitForTimeout(2500);
    const n = await reminderCount(page);
    ok(label, n === expect, `count=${n}`);
  };
  await caseRun("B1 period ends the day after tomorrow (ISO string) → one reminder", sub({}), 1);
  await caseRun("B2 three days left → no reminder", sub({ currentPeriodEnd: localNoonPlus(3) }), 0);
  await caseRun("B3 one day left → no «يومين» reminder", sub({ currentPeriodEnd: localNoonPlus(1) }), 0);
  await caseRun("B4 renewed/extended: started 28 days ago on a monthly plan but the period now ends in 32 days → no reminder (old formula said 2)",
    sub({ currentPeriodEnd: localNoonPlus(32) }), 0);
  await caseRun("B5 period end missing → no reminder, no crash", sub({ currentPeriodEnd: null, renewalDate: null }), 0);
  await caseRun("B6 period end not a date → no reminder, no crash", sub({ currentPeriodEnd: "not-a-date" }), 0);
  await caseRun("B7 already ended → no reminder", sub({ currentPeriodEnd: new Date(Date.now() - DAY).toISOString() }), 0);
  await caseRun("B8 cancel at period end, two days left → reminder (access really ends then)", sub({ status: "canceling", cancelAtPeriodEnd: true }), 1);
  /* لا تكرار داخل الجلسة: الحالة تُعاد رسمها مراراً (أي تفاعل) والتذكير بمعرّف الفترة */
  const pageErrs = [];
  page.on("pageerror", (e) => pageErrs.push(e.message));
  current = sub({}); await page.reload(); await page.waitForTimeout(2500);
  for (const t of ["مساري", "الأدوات", "اليوم"]) { await page.getByRole("button", { name: t, exact: true }).first().click(); await page.waitForTimeout(400); }
  ok("B9 re-renders and tab changes do not produce a second reminder for the same period", await reminderCount(page) === 1);
  ok("B10 no page errors from date handling", pageErrs.length === 0, pageErrs.join(" | "));
  await ctx.close();
} catch (e) { ok("!! stopped: " + e.message.split("\n").slice(0, 3).join(" / "), false); }
ok("Z nothing left the machine except blocked font requests", [...new Set(blocked)].every((h) => h === "fonts.googleapis.com" || h === "fonts.gstatic.com"), JSON.stringify([...new Set(blocked)]));
await b.close();
finish(R);
