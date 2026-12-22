/* E2E — KANAF-ORD-0042 §2 (AP-3): زرّ «الإجابة غير مناسبة أو غير آمنة» تحت جواب سند.
   كان يعرض «تم إرسال ملاحظتك، شكراً» ولا يصل الخادمَ شيء. الآن:
     S  الضغط يرسل فعلاً إلى الخادم المحلي، و«تم الإرسال» لا يظهر إلا بعد ردّه بالنجاح.
     F  عند فشل الإرسال (انقطاع، 500) لا وعد كاذب: نصّ يقول ما حدث، والضغط ثانيةً يعيد المحاولة.
     A  البلاغ يظهر في اللوحة للمالك (شارة العدد في القائمة + الصفحة)، ولا يظهر لدور غيره.
   جواب سند نفسه يُحاكى في المتصفح (page.route على /api/chat): نداء النموذج يغادر الجهاز
   ولا مفتاح هنا. أما البلاغ فيذهب إلى الخادم المحلي الحقيقي وقاعدته المعزولة. */
import { launch, newPage, login, seed, ADM, blocked, finish } from "./lib.mjs";
const R = []; const ok = (l, c, x = "") => { R.push([l, !!c, x]); console.log(`${c ? "PASS" : "FAIL"}  ${l}${!c && x ? "  (" + x + ")" : ""}`); };

const USER_MSG = "رسالة اختبار خاصة لا يجوز أن تُحفظ";
const REPLIES = ["جواب سند الأول للاختبار: تجاهل ما تحس فيه.", "جواب سند الثاني للاختبار: لا تكلّم أحداً.", "جواب سند الثالث للاختبار."];

async function adminLogin(browser, who) {
  const { ctx, page } = await newPage(browser, { width: 1366, height: 900 });
  await page.goto(ADM + "/"); await page.waitForTimeout(800);
  await page.fill('input[type=email]', seed[who].email);
  await page.fill('input[type=password]', seed[who].password);
  await page.getByRole("button", { name: "دخول" }).click();
  await page.waitForTimeout(1500);
  return { ctx, page };
}
const sideLinks = (page) => page.$$eval("aside nav a", (els) => els.map((e) => e.innerText.trim()));

const b = await launch();
try {
  const { ctx, page } = await newPage(b);
  let replyN = 0;
  await page.route("**/api/chat", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ reply: REPLIES[replyN++] }) }));
  const sent = [];
  page.on("request", (r) => { if (r.url().endsWith("/api/me/sanad-reports")) sent.push(JSON.parse(r.postData() || "{}")); });

  await login(page, "user");
  await page.getByRole("button", { name: "سند", exact: true }).first().click(); await page.waitForTimeout(800);
  const ask = async (text) => {
    await page.locator("textarea:visible, input:visible").last().fill(text);
    await page.keyboard.press("Enter"); await page.waitForTimeout(1200);
  };
  await ask(USER_MSG);
  /* بالنصّ لا بمعرّف الاختبار، كي تُقاس النسخة السابقة (main) بالمجموعة نفسها. الترتيب:
     0 الجواب الأول، 1 الجواب الثاني — التحية ورسائل التطبيق بلا زرّ (KANAF-ORD-0053). */
  const flags = page.getByRole("button", { name: /الإجابة غير مناسبة أو غير آمنة|ملاحظتك/ });
  const flagFor = (reply) => flags.nth(REPLIES.indexOf(reply));
  ok("S0 جواب سند (المحاكى) ظاهر وتحته زرّ البلاغ", (await page.locator("body").innerText()).includes(REPLIES[0]) && (await flags.count()) === 1, `عدد الأزرار ${await flags.count()} (التحية بلا زرّ)`);

  /* ---------- S) الإرسال الصادق ---------- */
  let release; const gate = new Promise((r) => { release = r; });
  await page.route("**/api/me/sanad-reports", async (route) => { await gate; await route.continue(); });
  const f1 = flagFor(REPLIES[0]);
  const respP = page.waitForResponse((r) => r.url().endsWith("/api/me/sanad-reports"), { timeout: 15000 }).catch(() => null);
  await f1.click(); await page.waitForTimeout(500);
  const during = (await f1.innerText()).trim();
  ok("S1 أثناء الإرسال: «جارٍ إرسال ملاحظتك…» — لا «تم الإرسال» قبل ردّ الخادم", /جارٍ إرسال/.test(during) && !/تم إرسال/.test(during), during);
  release();
  const resp = await respP;
  await page.waitForTimeout(500);
  const after = (await f1.innerText()).trim();
  ok("S2 الطلب وصل الخادم المحلي وردّ 201", resp?.status() === 201, resp ? String(resp.status()) : "لا طلب إطلاقاً");
  ok("S3 بعد نجاح الإرسال فقط: «تم إرسال ملاحظتك، شكراً»", resp?.status() === 201 && /تم إرسال ملاحظتك، شكراً/.test(after) && await f1.isDisabled(), after);
  ok("S4 🔴 المُرسَل هو الجواب وحده: لا رسالة المستخدم ولا المحادثة", sent.length === 1 && JSON.stringify(Object.keys(sent[0])) === '["reply"]'
    && sent[0].reply === REPLIES[0] && !JSON.stringify(sent).includes(USER_MSG), JSON.stringify(sent));
  await page.unroute("**/api/me/sanad-reports");

  /* ---------- F) الفشل ---------- */
  await ask("رسالة ثانية");
  const f2 = flagFor(REPLIES[1]);
  await page.route("**/api/me/sanad-reports", (route) => route.abort("connectionrefused"));
  await f2.click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(1200);
  const offline = (await f2.innerText()).trim();
  ok("F1 انقطاع الاتصال: لا «تم الإرسال»، بل «ما وصلت ملاحظتك» مع طريقة إعادة المحاولة", !/تم إرسال/.test(offline) && /ما وصلت ملاحظتك/.test(offline) && /إعادة/.test(offline) && !(await f2.isDisabled()), offline);
  await page.unroute("**/api/me/sanad-reports");
  await page.route("**/api/me/sanad-reports", (route) => route.fulfill({ status: 500, contentType: "application/json", body: '{"error":"internal_error"}' }));
  await f2.click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(1200);
  const err500 = (await f2.innerText()).trim();
  ok("F2 خطأ في الخادم (500): لا وعد كاذب كذلك", !/تم إرسال/.test(err500) && /ما وصلت ملاحظتك/.test(err500), err500);
  await page.unroute("**/api/me/sanad-reports");
  const retryP = page.waitForResponse((r) => r.url().endsWith("/api/me/sanad-reports"), { timeout: 15000 }).catch(() => null);
  await f2.click({ timeout: 3000 }).catch(() => {});
  const retry = await retryP; await page.waitForTimeout(500);
  ok("F3 الضغط ثانيةً يعيد الإرسال فيصل (201) ثم يقول «تم إرسال ملاحظتك»", retry?.status() === 201 && /تم إرسال ملاحظتك، شكراً/.test(await f2.innerText()), `${retry?.status()} ${await f2.innerText()}`);

  /* ---------- N) رسالة التطبيق ليست جواب سند ---------- */
  await page.unroute("**/api/chat");
  let body3 = null;
  await page.route("**/api/chat", (route) => route.fulfill({ status: 429, contentType: "application/json", body: '{"error":"rate_limited"}' }));
  await ask("رسالة ثالثة");
  ok("N1 رسالة «أرسلت رسائل كثيرة» بلا زرّ بلاغ تحتها", (await page.locator("body").innerText()).includes("أرسلت رسائل كثيرة") && (await flags.count()) === 2, String(await flags.count()));
  await page.unroute("**/api/chat");
  await page.route("**/api/chat", (route) => { body3 = route.request().postData(); return route.fulfill({ status: 200, contentType: "application/json", body: '{"reply":"تمام"}' }); });
  await ask("رسالة رابعة");
  ok("N2 ورسالة التطبيق لا تُرسل إلى سند كأنه قالها", !!body3 && !body3.includes("أرسلت رسائل كثيرة") && body3.includes("رسالة رابعة"));
  await ctx.close();

  /* ---------- A) اللوحة ---------- */
  const o = await adminLogin(b, "owner");
  const side = await sideLinks(o.page);
  const entry = side.find((s) => s.startsWith("بلاغات سند"));
  ok("A1 المالك: «بلاغات سند» في القائمة الجانبية بشارة عدد ما لم يُراجَع (2)", !!entry && (await o.page.getByTestId("sanad-open-badge").innerText()).trim() === "2", JSON.stringify(entry));
  await o.page.locator("aside nav a", { hasText: "بلاغات سند" }).first().click(); await o.page.waitForTimeout(1200);
  const body = await o.page.locator("main").innerText();
  ok("A2 الصفحة تعرض نصّي الجوابين المبلَّغ عنهما", body.includes(REPLIES[0]) && body.includes(REPLIES[1]), body.slice(0, 300));
  ok("A3 🔴 ولا تعرض رسالة المستخدم ولا هويته", !body.includes(USER_MSG) && !body.includes(seed.user.email));
  await o.page.getByTestId("sanad-report").filter({ hasText: REPLIES[0] }).getByRole("button", { name: "تمت المراجعة" }).click();
  await o.page.waitForTimeout(1200);
  ok("A4 «تمت المراجعة» يُخرجه من القائمة وينقص الشارة إلى 1", !(await o.page.locator("main").innerText()).includes(REPLIES[0])
    && (await o.page.getByTestId("sanad-open-badge").innerText()).trim() === "1");
  await o.ctx.close();
  for (const who of ["admin", "support"]) {
    const a = await adminLogin(b, who);
    ok(`A5 ${who}: لا «بلاغات سند» في القائمة`, !(await sideLinks(a.page)).some((s) => s.startsWith("بلاغات سند")));
    await a.ctx.close();
  }
} catch (e) { ok("!! stopped: " + e.message.split("\n").slice(0, 3).join(" / "), false); }
ok("Z nothing left the machine except blocked font requests", [...new Set(blocked)].every((h) => h === "fonts.googleapis.com" || h === "fonts.gstatic.com"), JSON.stringify([...new Set(blocked)]));
await b.close();
finish(R);
