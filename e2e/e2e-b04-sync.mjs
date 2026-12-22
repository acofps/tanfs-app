/* E2E — KANAF-ORD-0002 B-04: لا «تم الحفظ» قبل تأكيد الخادم، وسبب ظاهر وإعادة آمنة عند الفشل.
   الأعطال تُحقن داخل المتصفح (page.route) على خادم محلي وقاعدة معزولة:
   offline · timeout · 401 · 403 · 400 · 500 · ضياع الرد بعد وصول الكتابة،
   على التسجيل اليومي والاستبيان والدفتر والرحلة وتمرين أدوات تنفس.
   fixture معلن: المحتوى في القاعدة المعزولة يُعتمد قبل التشغيل (up.sh + UPDATE content_items). */
import { launch, newPage, login, API, blocked, finish } from "./lib.mjs";
const R = []; const ok = (l, c, x = "") => { R.push([l, !!c, x]); console.log(`${c ? "PASS" : "FAIL"}  ${l}${!c && x ? "  (" + x + ")" : ""}`); };
const OUT = process.argv[2] || "./out";
const b = await launch();

/* قراءة الخادم بنفس رمز الجلسة — الحقيقة من القاعدة لا من الواجهة */
const server = (page, path) => page.evaluate(async ([api, p]) => {
  const t = JSON.parse(localStorage.getItem("kanaf.auth.v1") || "null");
  const r = await fetch(api + p, { headers: { Authorization: `Bearer ${t && t.accessToken}` } });
  return r.json();
}, [API, path]);
const count = async (page, path, key) => ((await server(page, path))[key] || []).length;
const issue = (page) => page.getByTestId("sync-issue");
const issueText = async (page) => (await issue(page).count()) ? (await issue(page).first().innerText()) : "";
const routeOnce = (page, glob, method, handler) => page.route(glob, (route) => (route.request().method() === method ? handler(route) : route.continue()));
const goTools = async (page, entry) => {
  await page.getByRole("button", { name: "الأدوات" }).first().click(); await page.waitForTimeout(400);
  await page.getByRole("button", { name: entry }).first().click(); await page.waitForTimeout(600);
};
const inbox = async (page) => {
  await page.getByRole("button", { name: "التنبيهات" }).first().click(); await page.waitForTimeout(500);
  const t = await page.locator("body").innerText();
  await page.getByRole("button", { name: "إغلاق التنبيهات" }).click(); await page.waitForTimeout(300);
  return t;
};
const fillScreening = async (page) => {
  await goTools(page, /الاستبيانات/);
  await page.getByRole("button", { name: /مقياس تقدير الذات \(Rosenberg\)/ }).click(); await page.waitForTimeout(400);
  for (let i = 0; i < 10; i++) await page.getByRole("button", { name: "موافق", exact: true }).nth(i).click();
  await page.getByRole("button", { name: "عرض النتيجة", exact: true }).click();
};
const finishCheckThought = async (page) => {
  await goTools(page, /أدوات تنفس/);
  await page.getByRole("button", { name: /فكرة تزعجني/ }).first().click(); await page.waitForTimeout(500);
  await page.getByRole("button", { name: "ابدأ" }).click(); await page.waitForTimeout(400);
  for (let i = 0; i < 5; i++) {
    const f = page.locator("textarea:visible, input:visible:not([type=range])");
    for (let j = 0; j < await f.count(); j++) await f.nth(j).fill("نص تجريبي");
    await page.getByRole("button", { name: "التالي", exact: true }).click(); await page.waitForTimeout(350);
  }
  await page.getByRole("button", { name: "لا، يكفيني كذا" }).click(); await page.waitForTimeout(300);
  await page.getByRole("button", { name: "عرض الملخص" }).click(); await page.waitForTimeout(400);
  await page.getByRole("button", { name: "إنهاء", exact: true }).click();
};

try {
  const { ctx, page } = await newPage(b);
  await login(page, "user");

  /* ---- التسجيل اليومي: انتظار ثم offline ثم إعادة ---- */
  await routeOnce(page, "**/api/me/logs", "POST", async (route) => { await new Promise((r) => setTimeout(r, 1500)); route.abort("internetdisconnected"); });
  await page.getByRole("button", { name: "حفظ اليوم" }).click();
  await page.waitForTimeout(400);
  ok("D1 while the request is in flight: «جارٍ الحفظ…» (indicator + button), not «تم الحفظ»", await page.getByTestId("sync-pending").count() === 1
    && await page.getByRole("button", { name: "جارٍ الحفظ…" }).count() === 1 && await page.getByText("تم الحفظ ✓").count() === 0);
  await issue(page).waitFor({ timeout: 5000 });
  ok("D2 offline → visible reason + retry, inline failure note, no «تم الحفظ ✓»", /ما انحفظ: متابعتك اليومية/.test(await issueText(page)) && /انقطع الاتصال/.test(await issueText(page))
    && await page.getByTestId("sync-retry").count() === 1 && await page.getByTestId("log-save-failed").count() === 1 && await page.getByText("تم الحفظ ✓").count() === 0, await issueText(page));
  ok("D3 nothing on the server, and no false «تم حفظ متابعتك اليومية» in the inbox", await count(page, "/api/me/logs?days=400", "logs") === 0 && !/تم حفظ متابعتك اليومية/.test(await inbox(page)));
  await page.screenshot({ path: `${OUT}-b04-log-offline.png` });
  await page.unroute("**/api/me/logs");
  await page.getByTestId("sync-retry").click(); await page.waitForTimeout(1500);
  ok("D4 retry succeeds: banner gone, one row on the server, success notice only now", await issue(page).count() === 0
    && await count(page, "/api/me/logs?days=400", "logs") === 1 && /تم حفظ متابعتك اليومية/.test(await inbox(page)));

  /* ---- التسجيل اليومي: 500 ---- */
  await page.getByRole("button", { name: "اليوم", exact: true }).first().click(); await page.waitForTimeout(2500);
  await routeOnce(page, "**/api/me/logs", "POST", (route) => route.fulfill({ status: 500, contentType: "application/json", body: '{"error":"internal_error"}' }));
  await page.getByRole("button", { name: "حفظ اليوم" }).click(); await issue(page).waitFor({ timeout: 5000 });
  ok("D5 server 5xx → «تعذّر الحفظ من جهة الخادم» with retry", /تعذّر الحفظ من جهة الخادم/.test(await issueText(page)) && await page.getByTestId("sync-retry").count() === 1, await issueText(page));
  await page.unroute("**/api/me/logs");
  await page.getByTestId("sync-retry").click(); await page.waitForTimeout(1500);
  ok("D6 retry of an upsert after 5xx: still one row for the day", await issue(page).count() === 0 && await count(page, "/api/me/logs?days=400", "logs") === 1);

  /* ---- الاستبيان: الكتابة وصلت ثم ضاع الرد ---- */
  let sentRef = null;
  await routeOnce(page, "**/api/me/screenings", "POST", async (route) => { sentRef = JSON.parse(route.request().postData() || "{}").clientRef; await route.fetch(); route.abort("connectionreset"); });
  await fillScreening(page); await issue(page).waitFor({ timeout: 6000 });
  ok("S1 response lost after the write reached the server → reason shown, not «ما وصل»", /ما انحفظ: نتيجة/.test(await issueText(page)) && !/ما وصل/.test(await issueText(page)), await issueText(page));
  ok("S2 the result is on the server once (the write did arrive)", await count(page, "/api/me/screenings", "screenings") === 1);
  await page.unroute("**/api/me/screenings");
  const replay = page.waitForResponse((r) => r.url().endsWith("/api/me/screenings") && r.request().method() === "POST");
  await page.getByTestId("sync-retry").click();
  const rr = await replay; const rrBody = JSON.parse(rr.request().postData() || "{}");
  await page.waitForTimeout(800);
  ok("S3 retry reuses the same clientRef and the server answers 200 (replayed), not a new 201", rrBody.clientRef === sentRef && !!sentRef && rr.status() === 200, `${rr.status()} ${sentRef} ${rrBody.clientRef}`);
  ok("S4 no duplicate after the retry: still one screening, banner gone, «انحفظت» notice now", await count(page, "/api/me/screenings", "screenings") === 1 && await issue(page).count() === 0 && /انحفظت نتيجة استبيانك/.test(await inbox(page)));

  /* ---- الاستبيان: timeout حقيقي (الرد يتأخر بعد وصول الكتابة) ---- */
  await routeOnce(page, "**/api/me/screenings", "POST", async (route) => { const resp = await route.fetch(); await new Promise((r) => setTimeout(r, 21500)); route.fulfill({ response: resp }).catch(() => {}); });
  await fillScreening(page); await issue(page).waitFor({ timeout: 26000 });
  ok("S5 timeout → «انقطع الرد قبل ما يتأكد الحفظ» with a safe retry", /انقطع الرد قبل ما يتأكد الحفظ/.test(await issueText(page)) && await page.getByTestId("sync-retry").count() === 1, await issueText(page));
  await page.unroute("**/api/me/screenings");
  await page.getByTestId("sync-retry").click(); await page.waitForTimeout(1500);
  ok("S6 after timeout + retry: exactly two screenings in total (no third)", await count(page, "/api/me/screenings", "screenings") === 2 && await issue(page).count() === 0);

  /* ---- الدفتر: 401 ثم إعادة ---- */
  await routeOnce(page, "**/api/me/notebooks", "POST", (route) => route.fulfill({ status: 401, contentType: "application/json", body: '{"error":"invalid_token"}' }));
  await goTools(page, /دفاتر تنفس/);
  await page.getByRole("button", { name: /ما الذي أحتاجه الآن؟/ }).first().click(); await issue(page).waitFor({ timeout: 5000 });
  ok("N1 401 → «انتهت جلستك» with retry; nothing created", /انتهت جلستك/.test(await issueText(page)) && await count(page, "/api/me/notebooks", "entries") === 0, await issueText(page));
  await page.unroute("**/api/me/notebooks");
  await page.getByTestId("sync-retry").click(); await page.waitForTimeout(1200);
  ok("N2 retry creates exactly one notebook entry", await count(page, "/api/me/notebooks", "entries") === 1 && await issue(page).count() === 0);

  /* ---- تمرين أدوات تنفس: 403 بلا إعادة ---- */
  await routeOnce(page, "**/api/me/cbt-sessions", "POST", (route) => route.fulfill({ status: 403, contentType: "application/json", body: '{"error":"content_not_published"}' }));
  await finishCheckThought(page); await issue(page).waitFor({ timeout: 5000 });
  ok("C1 403 → «غير متاح لحسابك» and no retry button (retrying cannot help)", /غير متاح لحسابك/.test(await issueText(page)) && await page.getByTestId("sync-retry").count() === 0, await issueText(page));
  { const ib = await inbox(page); const n = await count(page, "/api/me/cbt-sessions", "sessions");
    ok("C2 no «تم حفظ تمرين» notice and nothing on the server", !/تم حفظ تمرين أدوات تنفس/.test(ib) && n === 0, `n=${n} notice=${/تم حفظ تمرين/.test(ib)}`); }
  await page.unroute("**/api/me/cbt-sessions");
  await page.getByRole("button", { name: "إخفاء" }).first().click();
  await finishCheckThought(page); await page.waitForTimeout(1500);
  { const n = await count(page, "/api/me/cbt-sessions", "sessions"); const ib = await inbox(page);
    ok("C3 normal completion: saved once, notice after confirmation", n === 1 && /تم حفظ تمرين أدوات تنفس/.test(ib) && await issue(page).count() === 0, `n=${n} notice=${/تم حفظ تمرين/.test(ib)} issue=${await issueText(page)}`); }

  /* ---- الرحلة: 400 validation ---- */
  await routeOnce(page, "**/api/me/journeys", "POST", (route) => route.fulfill({ status: 400, contentType: "application/json", body: '{"error":"invalid_journey"}' }));
  await page.getByRole("button", { name: "مساري" }).first().click(); await page.waitForTimeout(400);
  await page.getByRole("button", { name: /رحلات تنفس/ }).first().click(); await page.waitForTimeout(600);
  await page.getByRole("button", { name: /^استعادة النشاط/ }).first().click(); await page.waitForTimeout(500);
  await page.getByRole("button", { name: "ابدأ الرحلة" }).last().click(); await page.waitForTimeout(500);
  await page.locator("textarea:visible, input:visible:not([type=range])").first().fill("أرجع أتحرك");
  await page.getByRole("button", { name: "ابدأ الرحلة" }).last().click(); await issue(page).waitFor({ timeout: 5000 });
  ok("J1 400 → «ما قبل البيانات» without retry; no enrollment on the server", /ما قبل البيانات/.test(await issueText(page)) && await page.getByTestId("sync-retry").count() === 0
    && await count(page, "/api/me/journeys", "enrollments") === 0, await issueText(page));
  ok("J2 the rejected enrollment is rolled back on screen (back to the journey page, no day screen)", await page.getByRole("button", { name: "التالي", exact: true }).count() === 0
    && await page.getByRole("button", { name: "ابدأ الرحلة" }).count() >= 1 && (await issue(page).count()) === 1);
  await page.unroute("**/api/me/journeys");

  /* ---- الخروج: لا تسرّب ---- */
  await routeOnce(page, "**/api/me/logs", "POST", (route) => route.abort("internetdisconnected"));
  await page.getByRole("button", { name: "اليوم", exact: true }).first().click(); await page.waitForTimeout(2500);
  await page.getByRole("button", { name: "حفظ اليوم" }).click(); await issue(page).waitFor({ timeout: 5000 });
  await page.getByRole("button", { name: "حسابي" }).click(); await page.waitForTimeout(400);
  await page.getByRole("button", { name: "الملف الشخصي والإعدادات" }).click(); await page.waitForTimeout(600);
  await page.getByRole("button", { name: /تسجيل الخروج/ }).click(); await page.waitForTimeout(1200);
  ok("L1 after logout no failure banner of the previous account remains", await issue(page).count() === 0 && await page.getByTestId("sync-pending").count() === 0);
  await page.unroute("**/api/me/logs");
  await login(page, "user2");
  const t2 = await page.locator("body").innerText();
  ok("L2 next account on the same browser sees no banner and none of the previous labels", await issue(page).count() === 0 && !/متابعتك اليومية|Rosenberg|ما الذي أحتاجه الآن/.test(t2.split("حفظ اليوم")[0]));

  /* ---- فشل التحميل عند الدخول ---- */
  await page.route("**/api/me/screenings", (route) => (route.request().method() === "GET" ? route.fulfill({ status: 500, contentType: "application/json", body: "{}" }) : route.continue()));
  await page.reload(); await page.getByTestId("load-issue").waitFor({ timeout: 8000 });
  ok("H1 a failed load on sign-in is shown (names the section), not an empty screen", /الاستبيانات/.test(await page.getByTestId("load-issue").innerText()));
  await page.unroute("**/api/me/screenings");
  await page.getByRole("button", { name: "إعادة التحميل" }).click(); await page.waitForTimeout(2000);
  ok("H2 reload after recovery clears the notice", await page.getByTestId("load-issue").count() === 0);
  await ctx.close();
} catch (e) { ok("!! stopped: " + e.message.split("\n").slice(0, 3).join(" / "), false); try { for (const p of b.contexts()[0]?.pages() || []) await p.screenshot({ path: `${OUT}-b04-stopped.png` }); } catch {} }
ok("Z nothing left the machine except blocked font requests", [...new Set(blocked)].every((h) => h === "fonts.googleapis.com" || h === "fonts.gstatic.com"), JSON.stringify([...new Set(blocked)]));
await b.close();
finish(R);
