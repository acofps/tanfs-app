/* E2E — KANAF-ORD-0002 B-02: الدفاتر تُحفظ في الخادم (الإجابات، الإنهاء، التقييم، الحذف)،
   بلا دفتر مكرر، وبلا كتابة فوق نسخة أحدث من تبويب آخر، ومع نتيجة حذف صادقة.
   fixture معلن: المحتوى معتمد في القاعدة المعزولة (انظر e2e/README.md). */
import { launch, newPage, login, API, blocked, finish } from "./lib.mjs";
const R = []; const ok = (l, c, x = "") => { R.push([l, !!c, x]); console.log(`${c ? "PASS" : "FAIL"}  ${l}${!c && x ? "  (" + x + ")" : ""}`); };
const OUT = process.argv[2] || "./out";
const b = await launch();
const req = (page, method, path, body) => page.evaluate(async ([api, m, p, bd]) => {
  const t = JSON.parse(localStorage.getItem("kanaf.auth.v1") || "null");
  const r = await fetch(api + p, { method: m, headers: { "Content-Type": "application/json", Authorization: `Bearer ${t && t.accessToken}` }, body: bd ? JSON.stringify(bd) : undefined });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}, [API, method, path, body]);
const entries = async (page) => (await req(page, "GET", "/api/me/notebooks")).body.entries || [];
const NEED = /ما الذي أحتاجه الآن؟/;
const openHub = async (page) => {
  await page.getByRole("button", { name: "الأدوات", exact: true }).first().click(); await page.waitForTimeout(400);
  await page.getByRole("button", { name: /دفاتر تنفس/ }).first().click(); await page.waitForTimeout(700);
};
const next = (page) => page.getByRole("button", { name: "التالي", exact: true });
/* إجابة السؤال الحالي حسب نوعه (من الاستكشاف: نص، مشاعر، شدة، نص اختياري، خيار، نص، نص) */
async function answerCurrent(page, text) {
  const ta = page.locator('textarea:visible, input:visible:not([type=range]):not([placeholder^="ابحث"])');
  if (await ta.count()) { await ta.first().fill(text); return; }
  const rg = page.locator("input[type=range]:visible");
  if (await rg.count()) { await rg.first().fill("6"); return; }
  // خيارات: لا نضغط إن كان السؤال مجاباً (الضغط يلغي الاختيار)
  const n = next(page);
  if ((await n.count()) && await n.isEnabled()) return;
  for (const chip of ["قلق", "راحة"]) { const c = page.getByRole("button", { name: chip, exact: true }); if (await c.count()) { await c.first().click(); return; } }
}

try {
  const { ctx, page } = await newPage(b);
  await login(page, "user");
  await openHub(page);

  /* 1) إنشاء بنقرتين سريعتين → دفتر واحد */
  await page.getByRole("button", { name: NEED }).first().dblclick(); await page.waitForTimeout(1500);
  let es = await entries(page);
  ok("N1 a double tap on the template creates one server entry", es.length === 1 && es[0].template_key === "need_right_now", String(es.length));
  const id = es[0]?.id;

  /* 2) نقطة حفظ «التالي» */
  await answerCurrent(page, "إجابة أولى من المتصفح");
  await next(page).click(); await page.waitForTimeout(1200);
  es = await entries(page);
  ok("N2 «التالي» saves the answer on the server (was local only)", JSON.stringify(es[0]?.answers || {}).includes("إجابة أولى من المتصفح"), JSON.stringify(es[0]?.answers));
  await answerCurrent(page, "");
  await page.getByRole("button", { name: "حفظ والخروج" }).click(); await page.waitForTimeout(1200);
  es = await entries(page);
  ok("N3 «حفظ والخروج» saves the second answer and position", Object.keys(es[0]?.answers || {}).length >= 2 && es[0].status === "draft", JSON.stringify(es[0]?.answers));

  /* 3) إعادة الدخول بعد تحديث الصفحة */
  await page.reload(); await page.waitForTimeout(2500);
  await openHub(page);
  await page.screenshot({ path: `${OUT}-b02-hub.png` });
  ok("R1 after reload the draft is listed under «تابع من حيث توقفت»", /تابع من حيث توقفت/.test(await page.locator("body").innerText()));
  await page.getByRole("button", { name: NEED }).first().click(); await page.waitForTimeout(800); // أول بطاقة = المسودة
  ok("R2 resuming opens the saved position with the saved answer", /سؤال [2-7] من 7/.test(await page.locator("body").innerText()));

  /* 4) تعارض: تبويب آخر حفظ نسخة أحدث */
  const other = await req(page, "PATCH", `/api/me/notebooks/${id}`, { answers: { ...es[0].answers, from_other_tab: "نسخة التبويب الآخر" } });
  await answerCurrent(page, "تعديل هنا");
  await next(page).click(); await page.waitForTimeout(1500);
  const issue = page.getByTestId("sync-issue");
  const it = (await issue.count()) ? await issue.first().innerText() : "";
  es = await entries(page);
  ok("C1 a save over a newer copy is refused with an explanation (no silent overwrite)", other.status === 200 && /تغيّر من تبويب أو جهاز ثاني/.test(it), it);
  ok("C2 the newer copy on the server is intact", es[0]?.answers?.from_other_tab === "نسخة التبويب الآخر");
  await page.screenshot({ path: `${OUT}-b02-conflict.png` });

  /* 5) بعد تحديث الصفحة (أحدث نسخة) — إكمال حتى النهاية */
  await page.reload(); await page.waitForTimeout(2500);
  await openHub(page);
  await page.getByRole("button", { name: NEED }).first().click(); await page.waitForTimeout(800);
  for (let i = 0; i < 8; i++) {
    await answerCurrent(page, `إجابة ${i}`);
    const fin = page.getByRole("button", { name: "مراجعة وإنهاء" });
    if (await fin.count()) { await fin.click(); break; }
    await next(page).click(); await page.waitForTimeout(400);
  }
  await page.waitForTimeout(1500);
  es = await entries(page);
  ok("F1 «مراجعة وإنهاء» completes the entry on the server (completed_at set)", es[0]?.status === "completed" && !!es[0]?.completed_at, JSON.stringify([es[0]?.status, es[0]?.completed_at]));
  const rate = page.getByRole("button", { name: "مفيد", exact: true });
  if (await rate.count()) await rate.first().click();
  await page.getByRole("button", { name: "احفظ الدفتر فقط" }).click(); await page.waitForTimeout(1200);
  es = await entries(page);
  ok("F2 the rating is saved", es[0]?.helpfulness === 2, String(es[0]?.helpfulness));
  ok("F3 still one entry (no duplicates)", es.length === 1);

  /* 6) حذف يفشل ثم ينجح */
  await page.getByRole("button", { name: NEED }).first().click(); await page.waitForTimeout(1200);
  for (let i = 0; i < 8; i++) {
    await answerCurrent(page, `للحذف ${i}`);
    const fin = page.getByRole("button", { name: "مراجعة وإنهاء" });
    if (await fin.count()) { await fin.click(); break; }
    await next(page).click(); await page.waitForTimeout(400);
  }
  await page.waitForTimeout(1500);
  es = await entries(page); const second = es.find((e) => e.id !== id);
  await page.route("**/api/me/notebooks/*", (route) => (route.request().method() === "DELETE" ? route.fulfill({ status: 500, contentType: "application/json", body: "{}" }) : route.continue()));
  await page.getByRole("button", { name: "احذف الدفتر" }).click(); await page.getByRole("button", { name: "تأكيد الحذف" }).click(); await page.waitForTimeout(1500);
  const di = (await issue.count()) ? await issue.first().innerText() : "";
  ok("D1 a failed delete is reported («ما انحفظ: حذف دفتر») and the entry stays on the server", /حذف دفتر/.test(di) && (await entries(page)).some((e) => e.id === second?.id), di);
  await openHub(page);
  ok("D2 …and it is visible again in the hub (not hidden as if deleted)", (await page.locator("body").innerText()).split(NEED).length > 2);
  await page.unroute("**/api/me/notebooks/*");
  await page.getByTestId("sync-retry").click(); await page.waitForTimeout(1500);
  ok("D3 retry deletes it on the server", !(await entries(page)).some((e) => e.id === second?.id) && (await entries(page)).some((e) => e.id === id));

  /* 7) إنشاء فشل وأُخفي تنبيهه: نقطة الحفظ التالية تعيد الإنشاء ولا تنتظر بلا نهاية */
  await openHub(page);
  const before7 = (await entries(page)).length;
  await page.route("**/api/me/notebooks", (route) => (route.request().method() === "POST" ? route.fulfill({ status: 500, contentType: "application/json", body: "{}" }) : route.continue()));
  await page.getByRole("button", { name: /افهم شعورك/ }).first().click(); await page.waitForTimeout(1200);
  await page.getByRole("button", { name: "إخفاء" }).first().click(); await page.waitForTimeout(300);
  await page.unroute("**/api/me/notebooks");
  await answerCurrent(page, "إجابة بعد إخفاء التنبيه");
  await next(page).click(); await page.waitForTimeout(2500);
  const es7 = await entries(page);
  ok("H1 after a dismissed create failure, the next save point re-creates the entry and saves the answer (no silent hang)",
    es7.length === before7 + 1 && es7.some((e) => JSON.stringify(e.answers || {}).includes("إجابة بعد إخفاء التنبيه")), JSON.stringify(es7.map((e) => [e.template_key, e.answers])).slice(0, 200));
  await ctx.close();
} catch (e) { ok("!! stopped: " + e.message.split("\n").slice(0, 3).join(" / "), false); try { for (const c of b.contexts()) for (const p of c.pages()) await p.screenshot({ path: `${OUT}-b02-stopped.png` }); } catch {} }
ok("Z nothing left the machine except blocked font requests", [...new Set(blocked)].every((h) => h === "fonts.googleapis.com" || h === "fonts.gstatic.com"), JSON.stringify([...new Set(blocked)]));
await b.close();
finish(R);
