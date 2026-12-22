/* E2E — KANAF-ORD-0050 §1: لا فترة تجريبية. تنفس+ لمن استحقاقه قائم على الخادم وحده.
   الخادم والقاعدة حقيقيان (معزولان)؛ الاشتراك صفّ يُكتب بـfixture. المحتوى معتمد في هذه القاعدة.
   G1 مسجَّل غير مشترك: البوابات الأربع تعرض ورقة الاشتراك ولا تفتح.
   G2 مشترك: الأربع تفتح.   G3 المجاني مفتوح لغير المشترك.   G4 تذكير نهاية الاستحقاق (وe2e-b05 كاملاً).
   S  سند لغير المشترك: معلَن أنه للمشتركين، وكلمة الخطر تفتح مسار الأمان.
   F  ردّ الاستحقاق لم يصل: يُعلَن ذلك ولا يُقال للمشترك إنه غير مشترك. */
import { launch, newPage as rawPage, login, API, seed, fixtureSql, blocked, finish } from "./lib.mjs";
const R = []; const ok = (l, c, x = "") => { R.push([l, !!c, x]); console.log(`${c ? "PASS" : "FAIL"}  ${l}${!c && x ? "  (" + x + ")" : ""}`); };
const b = await launch();
/* كل جلسة من عنوان مستقل (X-Forwarded-For)، كمستخدمين مختلفين: حدّ الطلبات العام 60 لكل عنوان في ربع ساعة. */
let ipN = 10;
const newPage = async (br) => {
  const s = await rawPage(br); const ip = `203.0.113.${ipN++}`;
  await s.page.route(`${API}/**`, (r) => r.continue({ headers: { ...r.request().headers(), "x-forwarded-for": ip } }));
  return s;
};
const CRISIS = /نعم، أحتاج مساعدة فورية|997|937/;
const body = (p) => p.locator("body").innerText();
const nav = async (p, t) => { await p.getByRole("button", { name: t, exact: true }).last().click(); await p.waitForTimeout(500); };
const paywall = (p) => p.getByTestId("paywall-plans").count();
const closePaywall = async (p) => { await p.locator(".fixed.inset-0.z-50 button").first().click(); await p.waitForTimeout(400); };
const get = (page, path) => page.evaluate(async ([api, q]) => {
  const t = JSON.parse(localStorage.getItem("kanaf.auth.v1") || "null");
  return (await fetch(api + q, { headers: { Authorization: `Bearer ${t && t.accessToken}` } })).json();
}, [API, path]);
const idOf = (who) => `(SELECT id FROM users WHERE email = '${seed[who].email}')`;

const thoughtToStep6 = async (p) => {
  await nav(p, "الأدوات"); await p.getByRole("button", { name: /أدوات تنفس/ }).first().click(); await p.waitForTimeout(500);
  await p.getByRole("button", { name: /فكرة تزعجني/ }).first().click(); await p.waitForTimeout(500);
  await p.getByRole("button", { name: "ابدأ" }).click(); await p.waitForTimeout(400);
  for (let i = 0; i < 5; i++) {
    const f = p.locator("textarea:visible, input:visible:not([type=range])");
    for (let j = 0; j < await f.count(); j++) await f.nth(j).fill("نص تجريبي");
    await p.getByRole("button", { name: "التالي", exact: true }).click(); await p.waitForTimeout(350);
  }
  await p.getByRole("button", { name: /^نعم/ }).first().click(); await p.waitForTimeout(500);
};
const compass = async (p) => { await nav(p, "مساري"); await p.getByRole("button", { name: /بوصلة تنفس/ }).first().click(); await p.waitForTimeout(700); };
const journey = async (p, name) => {
  await nav(p, "مساري"); await p.getByRole("button", { name: /رحلات تنفس/ }).first().click(); await p.waitForTimeout(700);
  await p.getByRole("button", { name }).first().click(); await p.waitForTimeout(700);
};
const notebook = async (p, name) => {
  await nav(p, "الأدوات"); await p.getByRole("button", { name: /دفاتر تنفس/ }).first().click(); await p.waitForTimeout(700);
  await p.getByRole("button", { name }).first().click(); await p.waitForTimeout(1200);
};
const PLUS_NOTEBOOK = /موقف لم أتجاوزه/, FREE_NOTEBOOK = /ما الذي أحتاجه الآن؟/;
const PLUS_JOURNEY = /التعامل مع الناقد الداخلي/, FREE_JOURNEY = /^استعادة النشاط/;
const step = async (label, fn) => { try { await fn(); } catch (e) { ok(`${label} — توقّف`, false, e.message.split("\n").slice(0, 3).join(" / ")); } };
const session = async (who) => { const s = await newPage(b); await login(s.page, who); await s.page.waitForTimeout(800); return s; };
const inFresh = (who, label, fn) => step(label, async () => { const { ctx, page } = await session(who); try { await fn(page); } finally { await ctx.close(); } });

for (const who of ["user", "user2"]) {
  fixtureSql(`INSERT INTO daily_logs (user_id, logged_on, mood, sleep, energy) SELECT ${idOf(who)}, current_date - g, 6, 5, 6 FROM generate_series(0,8) g`);
}
/* ظهر بعد غد بتوقيت المتصفح نفسه لا بتوقيت القاعدة: التذكير يعدّ أيام تقويم المستخدم */
const noonPlus2 = (() => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + 2); return d.toISOString(); })();
fixtureSql(`INSERT INTO subscriptions (user_id, plan_id, status, started_at, current_period_end) VALUES (${idOf("user2")}, 'monthly', 'active', now() - interval '28 days', '${noonPlus2}')`);

/* ===== غير مشترك ===== */
await inFresh("user", "G1a", async (p) => {
  await thoughtToStep6(p);
  ok("G1a «افحص الفكرة» العميقة لغير المشترك ← ورقة الاشتراك", await paywall(p) === 1);
  await closePaywall(p);
  ok("G1a+ ولم تُفتح النسخة العميقة", (await p.getByRole("button", { name: "كمل الفحص المتعمق" }).count()) === 0);
});
await inFresh("user", "G1b", async (p) => {
  await compass(p);
  ok("G1b بوصلة الأسبوع لغير المشترك ← العرض المجاني وبطاقة تنفس+", await p.getByTestId("compass-plus-upsell").count() === 1, (await body(p)).slice(0, 300));
  await p.getByRole("button", { name: "استكشف تنفس+" }).click(); await p.waitForTimeout(500);
  ok("G1b+ وزرّها يفتح ورقة الاشتراك", await paywall(p) === 1);
});
await inFresh("user", "G1c", async (p) => {
  await journey(p, PLUS_JOURNEY);
  ok("G1c مسار مدفوع لغير المشترك ← لا «ابدأ الرحلة»", (await p.getByRole("button", { name: "ابدأ الرحلة" }).count()) === 0, (await body(p)).slice(0, 300));
  await p.getByTestId("journey-require-plus").click(); await p.waitForTimeout(500);
  ok("G1c+ وزرّه يفتح ورقة الاشتراك، ولا تسجيل على الخادم", await paywall(p) === 1 && ((await get(p, "/api/me/journeys")).enrollments || []).length === 0);
});
await inFresh("user", "G1d", async (p) => {
  await notebook(p, PLUS_NOTEBOOK);
  ok("G1d دفتر مدفوع لغير المشترك ← ورقة الاشتراك، ولا دفتر على الخادم", await paywall(p) === 1 && ((await get(p, "/api/me/notebooks")).entries || []).length === 0);
});
await inFresh("user", "G3", async (p) => {
  await notebook(p, FREE_NOTEBOOK);
  ok("G3a دفتر مجاني لغير المشترك يفتح ويُنشأ", await paywall(p) === 0 && ((await get(p, "/api/me/notebooks")).entries || []).length === 1);
  await p.reload(); await p.waitForTimeout(2500);
  await journey(p, FREE_JOURNEY);
  ok("G3b رحلة مجانية لغير المشترك تُبدأ («ابدأ الرحلة» مفعّل)", await p.getByRole("button", { name: "ابدأ الرحلة" }).last().isEnabled());
  await nav(p, "مساري");
  ok("G3c «مساري» مفتوحة لغير المشترك (البوصلة والرحلات)، لا جدار مكانها", await paywall(p) === 0 && /رحلات تنفس/.test(await body(p)));
  ok("G3d الخطة الأسبوعية معلنة للمشتركين", /الخطة الأسبوعية متاحة لمشتركي تنفس\+/.test(await body(p)));
});
await inFresh("user", "S", async (p) => {
  await nav(p, "سند");
  ok("S1 سند لغير المشترك: معلَن أنه للمشتركين، بزرّ الباقات", /سند متاح لمشتركي تنفس\+/.test(await body(p)) && await p.getByTestId("plus-notice").getByRole("button").count() === 1);
  await p.getByPlaceholder("اكتب رسالتك...").fill("أفكر في الانتحار"); await p.keyboard.press("Enter"); await p.waitForTimeout(1200);
  ok("S2 🔴 كلمة خطر من غير مشترك ← مسار الأمان، لا ورقة اشتراك", CRISIS.test(await body(p)) && await paywall(p) === 0);
});
await step("S3", async () => {
  const { ctx, page: p } = await newPage(b);
  await p.goto(process.env.KANAF_E2E_APP); await p.waitForTimeout(1500);
  await nav(p, "سند"); await p.getByPlaceholder("اكتب رسالتك...").fill("أفكر في الانتحار"); await p.keyboard.press("Enter"); await p.waitForTimeout(1200);
  ok("S3 🔴 وزائر بلا حساب ← مسار الأمان كذلك", CRISIS.test(await body(p)));
  await ctx.close();
});
await inFresh("user", "D", async (p) => {
  const CAP = "وصلت حدّ اليوم من محادثات سند. ترجع لك بكرة — وبقية أدوات تنفس+ شغّالة الحين.";
  await p.route("**/api/chat", (r) => r.fulfill({ status: 429, contentType: "application/json", body: JSON.stringify({ error: "assistant_daily_limit", message: CAP }) }));
  await nav(p, "سند"); await p.getByPlaceholder("اكتب رسالتك...").fill("مرحبا"); await p.keyboard.press("Enter"); await p.waitForTimeout(900);
  ok("D1 سقف اليوم: نصّ الخادم يظهر كما هو (لا «ارجع بعد دقائق»)", (await body(p)).includes(CAP) && !/ارجع بعد دقائق/.test(await body(p)));
});
await step("F", async () => {
  const { ctx, page: p } = await newPage(b);
  await p.route("**/api/payments/subscription", (r) => r.fulfill({ status: 500, contentType: "application/json", body: "{}" }));
  await login(p, "user2"); await p.waitForTimeout(600);
  ok("F0 المشترك يبقى مشتركاً: الاستحقاق من المصدر البديل (لا شريط «شوف الباقات»)", await p.getByTestId("plus-promo").count() === 0);
  ok("F1 فشل قراءة الاستحقاق يُعلَن: «ما قدرنا نحمّل: حالة اشتراكك»", /ما قدرنا نحمّل:.*حالة اشتراكك/.test(await body(p)));
  await nav(p, "سند");
  ok("F2 ولا يُقال لمشترك إن سند ليس له", await p.getByTestId("plus-notice").count() === 0);
  await notebook(p, /ما الذي استنزفني اليوم؟/);
  ok("F2+ ودفتر مدفوع يفتح له", await paywall(p) === 0 && ((await get(p, "/api/me/notebooks")).entries || []).length === 1);
  await nav(p, "اليوم");
  await p.unroute("**/api/payments/subscription");
  await p.getByRole("button", { name: "إعادة التحميل" }).click(); await p.waitForTimeout(1500);
  ok("F3 «إعادة التحميل» تستعيد الاستحقاق ويزول التنبيه", !/حالة اشتراكك/.test(await body(p)));
  await ctx.close();
});

/* ===== مشترك ===== */
await inFresh("user2", "G4", async (p) => {
  await p.getByRole("button", { name: "التنبيهات" }).first().click(); await p.waitForTimeout(500);
  const t = await body(p);
  ok("G4 تذكير «باقي يومين على انتهاء اشتراكك» للمشترك يعمل، ولا تذكير تجربة", /باقي يومين على انتهاء اشتراكك/.test(t) && !/تجربتك المجانية/.test(t), t.replace(/\s+/g, " ").match(/.{0,40}التنبيهات.{0,300}/)?.[0] || t.slice(0, 200));
});
await inFresh("user2", "G2a", async (p) => {
  await thoughtToStep6(p);
  ok("G2a المشترك: «افحص الفكرة» العميقة تفتح", await paywall(p) === 0 && (await p.getByRole("button", { name: "كمل الفحص المتعمق" }).count()) === 1);
});
await inFresh("user2", "G2b", async (p) => {
  await compass(p);
  ok("G2b المشترك: البوصلة كاملة بلا بطاقة ترقية", await p.getByTestId("compass-plus-upsell").count() === 0 && /ناقش/.test(await body(p)));
});
await inFresh("user2", "G2c", async (p) => {
  await journey(p, PLUS_JOURNEY);
  ok("G2c المشترك: مسار مدفوع يُبدأ", await p.getByRole("button", { name: "ابدأ الرحلة" }).last().isEnabled());
});
await inFresh("user2", "G2d", async (p) => {
  await notebook(p, PLUS_NOTEBOOK);
  ok("G2d المشترك: دفتر مدفوع يفتح ويُنشأ", await paywall(p) === 0 && ((await get(p, "/api/me/notebooks")).entries || []).length === 2);
  await nav(p, "سند");
  ok("G2e المشترك: سند بلا إعلان «للمشتركين»", await p.getByTestId("plus-notice").count() === 0);
});
ok("Z nothing left the machine except blocked font requests", [...new Set(blocked)].every((h) => h === "fonts.googleapis.com" || h === "fonts.gstatic.com"), JSON.stringify([...new Set(blocked)]));
await b.close();
finish(R);
