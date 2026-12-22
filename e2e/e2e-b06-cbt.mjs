/* E2E — KANAF-ORD-0002 B-06: شاشة إتمام تمرين أدوات تنفس تظهر فعلاً، و«اكتمل» منفصل عن «انحفظ»،
   ووقت الإتمام يأتي من الخادم بعد إعادة التحميل/الخروج والدخول (لا يختفي من البوصلة ولا «Invalid Date»).
   fixture معلن: المحتوى معتمد في القاعدة المعزولة (انظر e2e/README.md). */
import { launch, newPage, login, API, blocked, finish } from "./lib.mjs";
const R = []; const ok = (l, c, x = "") => { R.push([l, !!c, x]); console.log(`${c ? "PASS" : "FAIL"}  ${l}${!c && x ? "  (" + x + ")" : ""}`); };
const OUT = process.argv[2] || "./out";
const b = await launch();
const server = (page, path) => page.evaluate(async ([api, p]) => {
  const t = JSON.parse(localStorage.getItem("kanaf.auth.v1") || "null");
  return (await fetch(api + p, { headers: { Authorization: `Bearer ${t && t.accessToken}` } })).json();
}, [API, path]);
const sessions = async (page) => (await server(page, "/api/me/cbt-sessions")).sessions || [];
const openHub = async (page) => {
  await page.getByRole("button", { name: "الأدوات", exact: true }).first().click(); await page.waitForTimeout(400);
  await page.getByRole("button", { name: /أدوات تنفس/ }).first().click(); await page.waitForTimeout(600);
};
const runCheckThought = async (page, { doubleFinish = false } = {}) => {
  await openHub(page);
  await page.getByRole("button", { name: /فكرة تزعجني/ }).first().click(); await page.waitForTimeout(500);
  await page.getByRole("button", { name: "ابدأ" }).click(); await page.waitForTimeout(400);
  for (let i = 0; i < 5; i++) {
    const f = page.locator("textarea:visible, input:visible:not([type=range])");
    for (let j = 0; j < await f.count(); j++) await f.nth(j).fill("نص تجريبي");
    await page.getByRole("button", { name: "التالي", exact: true }).click(); await page.waitForTimeout(350);
  }
  await page.getByRole("button", { name: "لا، يكفيني كذا" }).click(); await page.waitForTimeout(300);
  await page.getByRole("button", { name: "عرض الملخص" }).click(); await page.waitForTimeout(400);
  const fin = page.getByRole("button", { name: "إنهاء", exact: true });
  if (doubleFinish) await fin.dblclick(); else await fin.click();
};

try {
  const { ctx, page } = await newPage(b);
  await login(page, "user");

  /* 1) الإتمام مع حفظ بطيء: الشاشة تظهر و«جارٍ حفظه» ثم «انحفظ» */
  await page.route("**/api/me/cbt-sessions", async (route) => { if (route.request().method() !== "POST") return route.continue(); await new Promise((r) => setTimeout(r, 1500)); route.continue(); });
  await runCheckThought(page, { doubleFinish: true });
  await page.getByTestId("cbt-done").waitFor({ timeout: 3000 });
  const t0 = await page.getByTestId("cbt-done-save").innerText();
  ok("C1 the completion screen is actually shown after «إنهاء»", await page.getByTestId("cbt-done").count() === 1);
  ok("C2 while saving it says «جارٍ حفظه», not «انحفظ»", /جارٍ حفظه/.test(t0) && !/انحفظ في حسابك ✓/.test(t0), t0);
  await page.waitForTimeout(2500);
  ok("C3 after the server confirms: «انحفظ في حسابك ✓»", /انحفظ في حسابك ✓/.test(await page.getByTestId("cbt-done-save").innerText()));
  const s1 = await sessions(page);
  ok("C4 double-click on «إنهاء» saves once (one completed row with completed_at)", s1.length === 1 && s1[0].status === "completed" && !!s1[0].completed_at, JSON.stringify(s1.map((s) => [s.status, s.completed_at])));
  await page.screenshot({ path: `${OUT}-b06-done.png` });
  await page.unroute("**/api/me/cbt-sessions");
  await page.getByRole("button", { name: "رجوع لأدوات تنفس" }).click(); await page.waitForTimeout(500);
  ok("C5 «رجوع لأدوات تنفس» returns to the hub", await page.getByRole("button", { name: /فكرة تزعجني/ }).count() >= 1);

  /* 2) فشل الشبكة: «اكتمل» يبقى، «انحفظ» لا */
  await page.route("**/api/me/cbt-sessions", (route) => (route.request().method() === "POST" ? route.abort("internetdisconnected") : route.continue()));
  await runCheckThought(page);
  await page.getByTestId("cbt-done").waitFor({ timeout: 3000 }); await page.waitForTimeout(800);
  const t1 = await page.getByTestId("cbt-done-save").innerText();
  ok("C6 network failure: completion shown, but «ما انحفظ في حسابك بعد» (not saved)", /خلّصت/.test(await page.getByTestId("cbt-done").innerText()) && /ما انحفظ في حسابك بعد/.test(t1), t1);
  await page.unroute("**/api/me/cbt-sessions");
  await page.getByTestId("sync-retry").click(); await page.waitForTimeout(1500);
  ok("C7 retry from the banner saves it and the screen updates to «انحفظ»", /انحفظ في حسابك ✓/.test(await page.getByTestId("cbt-done-save").innerText()) && (await sessions(page)).length === 2);
  await page.getByRole("button", { name: "رجوع لأدوات تنفس" }).click(); await page.waitForTimeout(400);

  /* 3) بعد إعادة التحميل: الوقت من الخادم */
  await page.reload(); await page.waitForTimeout(2500);
  await openHub(page);
  const hub = await page.locator("body").innerText();
  ok("H1 after reload the hub lists the completed exercises with a real date (no «Invalid Date»)", /تمارينك الأخيرة/.test(hub) && !/Invalid Date/.test(hub));
  /* 4) خروج ودخول */
  await page.getByRole("button", { name: "حسابي" }).click(); await page.waitForTimeout(400);
  await page.getByRole("button", { name: "الملف الشخصي والإعدادات" }).click(); await page.waitForTimeout(600);
  await page.getByRole("button", { name: /تسجيل الخروج/ }).click(); await page.waitForTimeout(1200);
  await login(page, "user");
  await openHub(page);
  const hub2 = await page.locator("body").innerText();
  ok("H2 after logout/login the sessions are still there with dates", /تمارينك الأخيرة/.test(hub2) && !/Invalid Date/.test(hub2));
  await page.getByRole("button", { name: "مساري" }).first().click(); await page.waitForTimeout(400);
  await page.getByRole("button", { name: /بوصلة تنفس/ }).first().click(); await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}-b06-compass.png` });
  await ctx.close();
} catch (e) { ok("!! stopped: " + e.message.split("\n").slice(0, 3).join(" / "), false); }
ok("Z nothing left the machine except blocked font requests", [...new Set(blocked)].every((h) => h === "fonts.googleapis.com" || h === "fonts.gstatic.com"), JSON.stringify([...new Set(blocked)]));
await b.close();
finish(R);
