/* E2E — KANAF-ORD-0002 CONS-03: شاشة تأكيد حذف الحساب تقول صراحة ما يحدث للمدة المدفوعة الباقية.
   السلوك لم يتغير (القفل فوري)، والتغيير المحتمل قرار مالك (D-01). لا يُنفَّذ حذف هنا: يُفتح التأكيد ويُقرأ.
   رد الاشتراك يُستبدل داخل المتصفح بحالتين مصنوعتين (fixture معلن): ساري / لا اشتراك. */
import { launch, newPage, login, blocked, finish } from "./lib.mjs";
const R = []; const ok = (l, c, x = "") => { R.push([l, !!c, x]); console.log(`${c ? "PASS" : "FAIL"}  ${l}${!c && x ? "  (" + x + ")" : ""}`); };
const OUT = process.argv[2] || "./out";
const DAY = 86400000;
const active = { subscription: { id: "s", planId: "monthly", planName: "شهري", status: "active", billingCycle: "monthly", priceSar: 29, currency: "SAR",
  startedAt: new Date(Date.now() - 10 * DAY).toISOString(), currentPeriodStart: new Date(Date.now() - 10 * DAY).toISOString(),
  currentPeriodEnd: new Date(Date.now() + 20 * DAY).toISOString(), renewalDate: null, cancelAtPeriodEnd: false, renewalMode: "manual" }, entitled: true, currency: "SAR" };
const none = { subscription: null, entitled: false, currency: "SAR" };
const b = await launch();
try {
  const { ctx, page } = await newPage(b);
  let current = active;
  await page.route("**/api/payments/subscription", (route) => (route.request().method() === "GET" ? route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(current) }) : route.continue()));
  let deleteCalls = 0;
  page.on("request", (r) => { if (r.url().includes("/api/me/account/delete")) deleteCalls++; });
  await login(page, "user");
  const openDelete = async () => {
    await page.getByRole("button", { name: "الملف الشخصي والإعدادات" }).first().click(); await page.waitForTimeout(1200);
    await page.getByRole("button", { name: "حذف الحساب" }).click(); await page.waitForTimeout(400);
  };
  await openDelete();
  const t = await page.getByTestId("delete-paid-period").innerText().catch(() => "");
  ok("D1 with an active paid period, the confirmation states access ends immediately and the remaining period is lost, not refunded", /اشتراكك ساري حتى/.test(t) && /تفقد المدة الباقية/.test(t) && /لا يُسترد/.test(t), t);
  ok("D2 …and shows the real end date of the period", /\d{4}/.test(t));
  await page.screenshot({ path: `${OUT}-cons03-delete-paid.png` });
  current = none; await page.reload(); await page.waitForTimeout(2500);
  await openDelete();
  ok("D3 without a subscription the paid-period line is not shown (no invented subscription)", await page.getByTestId("delete-paid-period").count() === 0);
  ok("D4 the general text is unchanged (account locked immediately; no refund)", /حسابك يُقفل فوراً/.test(await page.locator("body").innerText()));
  ok("D5 nothing was deleted (no delete request sent)", deleteCalls === 0);
  await ctx.close();
} catch (e) { ok("!! stopped: " + e.message.split("\n").slice(0, 3).join(" / "), false); }
ok("Z nothing left the machine except blocked font requests", [...new Set(blocked)].every((h) => h === "fonts.googleapis.com" || h === "fonts.gstatic.com"), JSON.stringify([...new Set(blocked)]));
await b.close();
finish(R);
