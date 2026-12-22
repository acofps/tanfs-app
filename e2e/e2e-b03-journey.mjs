/* E2E — KANAF-ORD-0002 B-03: إيقاف الرحلة واستئنافها وإنهاؤها تصل الخادم وتبقى بعد إعادة الدخول،
   ولا نجاح قبل الرد، والفشل يعيد الحالة دون فقد. fixture معلن: المحتوى معتمد في القاعدة المعزولة. */
import { launch, newPage, login, API, blocked, finish } from "./lib.mjs";
const R = []; const ok = (l, c, x = "") => { R.push([l, !!c, x]); console.log(`${c ? "PASS" : "FAIL"}  ${l}${!c && x ? "  (" + x + ")" : ""}`); };
const OUT = process.argv[2] || "./out";
const KEY = "reactivate_your_day";
const b = await launch();
const server = (page) => page.evaluate(async ([api]) => {
  const t = JSON.parse(localStorage.getItem("kanaf.auth.v1") || "null");
  return (await fetch(api + "/api/me/journeys", { headers: { Authorization: `Bearer ${t && t.accessToken}` } })).json();
}, [API]);
const sStatus = async (page) => ((await server(page)).enrollments || []).find((e) => e.journey_key === KEY)?.status;
const openJourney = async (page) => {
  await page.getByRole("button", { name: "مساري", exact: true }).first().click(); await page.waitForTimeout(400);
  await page.getByRole("button", { name: /رحلات تنفس/ }).first().click(); await page.waitForTimeout(700);
  await page.getByRole("button", { name: /^استعادة النشاط/ }).first().click(); await page.waitForTimeout(700);
};
const inbox = async (page) => {
  await page.getByRole("button", { name: "التنبيهات" }).first().click(); await page.waitForTimeout(500);
  const t = await page.locator("body").innerText();
  await page.getByRole("button", { name: "إغلاق التنبيهات" }).click(); await page.waitForTimeout(300);
  return t;
};
const pause = async (page) => { await page.getByRole("button", { name: /أوقف الرحلة مؤقتاً/ }).click(); await page.getByRole("button", { name: "تأكيد الإيقاف" }).click(); };

try {
  const { ctx, page } = await newPage(b);
  await login(page, "user");
  await openJourney(page);
  await page.getByRole("button", { name: "ابدأ الرحلة" }).last().click(); await page.waitForTimeout(500);
  await page.locator("textarea:visible, input:visible:not([type=range])").first().fill("أرجع أتحرك");
  await page.getByRole("button", { name: "ابدأ الرحلة" }).last().click(); await page.waitForTimeout(1500);
  ok("E0 enrolled (server active)", await sStatus(page) === "active");
  await page.getByRole("button", { name: "حفظ والخروج" }).click(); await page.waitForTimeout(700);

  /* إيقاف بطيء: لا رسالة نجاح قبل الرد */
  await page.route(`**/api/me/journeys/${KEY}/status`, async (route) => { await new Promise((r) => setTimeout(r, 1500)); route.continue(); });
  await pause(page); await page.waitForTimeout(300);
  ok("P1 while the request is in flight there is no «أوقفت رحلتك» notice yet", !/أوقفت رحلتك مؤقتاً/.test(await inbox(page)));
  await page.waitForTimeout(2000);
  ok("P2 after the server confirms: paused on the server and the notice appears", await sStatus(page) === "paused" && /أوقفت رحلتك مؤقتاً/.test(await inbox(page)));
  await page.unroute(`**/api/me/journeys/${KEY}/status`);

  /* إعادة الدخول */
  await page.reload(); await page.waitForTimeout(2500);
  await page.getByRole("button", { name: "مساري", exact: true }).first().click(); await page.waitForTimeout(400);
  await page.getByRole("button", { name: /رحلات تنفس/ }).first().click(); await page.waitForTimeout(700);
  ok("P3 after reload the journey is still shown paused («موقوفة مؤقتاً»)", /موقوفة مؤقتاً/.test(await page.locator("body").innerText()));
  await page.getByRole("button", { name: /^استعادة النشاط/ }).first().click(); await page.waitForTimeout(700);

  /* استئناف */
  await page.getByRole("button", { name: "واصل رحلتك" }).click(); await page.waitForTimeout(1500);
  ok("R1 «واصل رحلتك» resumes on the server (active)", await sStatus(page) === "active");
  await page.getByRole("button", { name: "حفظ والخروج" }).click(); await page.waitForTimeout(700);

  /* فشل الإيقاف: تعود الحالة ولا يُدّعى نجاح */
  await page.route(`**/api/me/journeys/${KEY}/status`, (route) => route.fulfill({ status: 500, contentType: "application/json", body: "{}" }));
  await pause(page); await page.waitForTimeout(1500);
  const it = await page.getByTestId("sync-issue").first().innerText().catch(() => "");
  ok("F1 failed pause: reason shown, local state back to active (pause button visible again), server active", /إيقاف رحلة/.test(it)
    && await page.getByRole("button", { name: /أوقف الرحلة مؤقتاً/ }).count() === 1 && await sStatus(page) === "active", it);
  await page.unroute(`**/api/me/journeys/${KEY}/status`);
  await page.getByTestId("sync-retry").click(); await page.waitForTimeout(1500);
  ok("F2 retry applies it on the server (paused)", await sStatus(page) === "paused");
  ok("F3 …and the screen follows the server (no pause button, «واصل رحلتك»)", await page.getByRole("button", { name: /أوقف الرحلة مؤقتاً/ }).count() === 0
    && await page.getByRole("button", { name: "واصل رحلتك" }).count() === 1);

  /* إنهاء */
  await openJourney(page);
  await page.getByRole("button", { name: "أنهِ الرحلة" }).click(); await page.getByRole("button", { name: "تأكيد الإنهاء" }).click(); await page.waitForTimeout(1500);
  ok("S1 stop reaches the server (abandoned)", await sStatus(page) === "abandoned");
  await page.reload(); await page.waitForTimeout(2500);
  await openJourney(page);
  const d = await page.locator("body").innerText();
  ok("S2 after reload the journey is not active again; restarting is honestly unavailable", /أنهيت هذه الرحلة سابقاً/.test(d) && await page.getByRole("button", { name: "ابدأ الرحلة" }).last().isDisabled());
  await page.screenshot({ path: `${OUT}-b03-stopped.png` });
  await ctx.close();
} catch (e) { ok("!! stopped: " + e.message.split("\n").slice(0, 3).join(" / "), false); try { for (const c of b.contexts()) for (const p of c.pages()) await p.screenshot({ path: `${OUT}-b03-stoppedrun.png` }); } catch {} }
ok("Z nothing left the machine except blocked font requests", [...new Set(blocked)].every((h) => h === "fonts.googleapis.com" || h === "fonts.gstatic.com"), JSON.stringify([...new Set(blocked)]));
await b.close();
finish(R);
