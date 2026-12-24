/* E2E — KANAF-ORD-0062: بكسلات الإعلانات. لا شيء قبل الموافقة، وبعدها الزيارة والتسجيل والاشتراك المؤكد وحدها، ومعزولة. */
import { launch, newPage, finish, login, seed, APP, ADM, API } from "./lib.mjs";
const R = []; const ok = (l, c, x = "") => { R.push([l, !!c, x]); console.log(`${c ? "PASS" : "FAIL"}  ${l}${c ? "" : "  → " + x}`); };
const OUT = process.argv[2] || "o62"; const browser = await launch();
const SNAP = "12345678-90ab-cdef-1234-567890abcdef"; const HOSTS = ["www.googletagmanager.com", "static.ads-twitter.com", "sc-static.net", "connect.facebook.net", "analytics.tiktok.com"];

const visitor = async (path = "/", ua) => {
  const { ctx, page } = await newPage(browser); const out = [];
  if (ua) { const c = await ctx.newCDPSession(page); await c.send("Network.setUserAgentOverride", { userAgent: ua }); }
  ctx.on("request", (r) => { const h = new URL(r.url()).hostname; if (HOSTS.includes(h)) out.push(h); });
  await page.goto(APP + path); await page.waitForTimeout(1800);
  return { ctx, page, out };
};
const ask = (p) => p.getByTestId("ads-consent");
const frame = (p) => p.frames().find((f) => f.url().includes("/ads.html"));
/* ما كان سيصل المنصات: الطوابير داخل الإطار (الشبكة الخارجية محجوبة في الاختبار). */
const queues = (p) => frame(p).evaluate(() => { const a = (q) => Array.from(q || []).map((x) => Array.from(x)); return JSON.parse(JSON.stringify({ google: a(window.dataLayer), x: a(window.twq?.queue), snap: a(window.snaptr?.queue), meta: a(window.fbq?.queue), tiktok: a(window.ttq), ref: document.referrer, url: location.href })); });

const v0 = await visitor();
ok("N1 بلا بكسل محفوظ: لا سؤال ولا طلب", (await ask(v0.page).count()) === 0 && !v0.out.length);

/* اللوحة */
const { page: a } = await newPage(browser, { width: 1280, height: 1000 });
await a.goto(ADM); await a.waitForTimeout(1000);
await a.fill("input[type=email]", seed.owner.email); await a.fill("input[type=password]", seed.owner.password); await a.keyboard.press("Enter"); await a.waitForTimeout(2000);
await a.goto(`${ADM}/pixels`); await a.waitForTimeout(1500);
const save = async (label, vals) => { const card = a.locator("div", { has: a.getByRole("heading", { name: label, exact: true }) }).filter({ has: a.locator("textarea") }).last(); for (const [k, v] of Object.entries(vals)) await card.getByLabel(k).fill(v); await card.getByRole("button", { name: "حفظ" }).click(); await a.waitForTimeout(700); };
await a.screenshot({ path: `${OUT}-panel-empty.png`, fullPage: true });
await save("تيك توك", { "تيك توك: كود البكسل أو معرّفه": "hello" });
ok("A1 كود غير صحيح: رسالة عربية مفهومة", (await a.innerText("body")).includes("لم نجد معرّف بكسل لهذه المنصة"));
await save("تيك توك", { "تيك توك: كود البكسل أو معرّفه": "<script>ttq.load('C4ABCDEFGHIJKLMNOPQR'); ttq.page();</script>" });
await save("إنستقرام وفيسبوك (Meta)", { "إنستقرام وفيسبوك (Meta): كود البكسل أو معرّفه": "fbq('init', '1234567890123456');" });
await save("سناب شات", { "سناب شات: كود البكسل أو معرّفه": SNAP });
await save("X (تويتر)", { "X (تويتر): كود البكسل أو معرّفه": "twq('config','o1abc');", "X (تويتر): حدث التسجيل": "tw-o1abc-o2def", "X (تويتر): حدث الاشتراك المدفوع": "tw-o1abc-o3buy" });
await save("Google", { "Google: كود الوسم أو معرّفه": "gtag('config', 'AW-123456789');", "Google: حدث التسجيل": "AW-123456789/SignUpLbl", "Google: حدث الاشتراك المدفوع": "AW-123456789/BuyLabel1" });
const st = await Promise.all(["google", "x", "snapchat", "meta", "tiktok"].map((k) => a.getByTestId(`px-${k}`).innerText()));
ok("A2 المنصات الخمس محفوظة وتعمل، والحقل يعرض المعرّف وحده", st.every((s) => s.trim() === "مفعّل") && (await a.getByLabel("تيك توك: كود البكسل أو معرّفه").inputValue()) === "C4ABCDEFGHIJKLMNOPQR", st.join());
await a.screenshot({ path: `${OUT}-panel.png`, fullPage: true });

/* الموافقة */
const v = await visitor("/?utm_source=snapchat&utm_campaign=c1&gclid=G123&invoice=secret-inv");
ok("C1 يظهر السؤال، ولا طلب لأي منصة قبل الجواب", (await ask(v.page).count()) === 1 && !v.out.length && !frame(v.page), v.out.join());
await v.page.screenshot({ path: `${OUT}-consent.png` });
const bs = await ask(v.page).getByRole("button").evaluateAll((els) => els.map((e) => { const c = getComputedStyle(e); return [Math.round(e.getBoundingClientRect().width), c.backgroundColor, c.color].join(); }));
ok("C2 زرّا القبول والرفض متساويان", bs.length === 2 && bs[0] === bs[1], bs.join(" | "));
await v.page.getByRole("button", { name: "أحتاج مساعدة عاجلة" }).first().click(); await v.page.waitForTimeout(700);
ok("C3 🔴 السؤال يختفي أمام المساعدة العاجلة", (await ask(v.page).count()) === 0);
await v.page.reload(); await v.page.waitForTimeout(1500);
await ask(v.page).getByRole("button", { name: "أوافق", exact: true }).click(); await v.page.waitForTimeout(1800);
const q = await queues(v.page); const s = JSON.stringify(q);
ok("C4 بعد «أوافق»: المنصات الخمس تُستدعى", HOSTS.every((h) => v.out.includes(h)), v.out.join());
ok("C5 يصل: زيارة ووسوم الحملة، بلا رقم فاتورة، والأكواد خارج صفحة الموقع", s.includes("PAGE_VIEW") && s.includes("PageView") && s.includes("gclid=G123") && !s.includes("secret-inv")
  && !/Purchase|PURCHASE|SIGN_UP|CompleteReg/.test(s) && !(await v.page.evaluate(() => ["fbq", "gtag", "ttq", "snaptr", "twq", "dataLayer"].some((k) => k in window))), s.slice(0, 600));
await v.page.getByRole("button", { name: "الأدوات", exact: true }).click(); await v.page.waitForTimeout(500);
await v.page.getByRole("button", { name: "أحتاج مساعدة عاجلة" }).first().click(); await v.page.waitForTimeout(700);
ok("C6 🔴 فتح قسم أو المساعدة العاجلة لا يرسل شيئاً", JSON.stringify(await queues(v.page)) === s);

const no = await visitor(); await ask(no.page).getByRole("button", { name: "لا أوافق" }).click(); await no.page.reload(); await no.page.waitForTimeout(1500);
ok("C7 «لا أوافق»: لا سؤال ثانياً ولا طلب", (await ask(no.page).count()) === 0 && !no.out.length && !frame(no.page));
const store = await visitor("/", "Mozilla/5.0 (iPhone) Safari/604.1 tanaffus-store-shell/1 (platform=ios)");
ok("C8 تطبيق المتجر: لا سؤال ولا بكسل", (await ask(store.page).count()) === 0 && !store.out.length);

/* التسجيل: الخادم الوهمي يؤكد الكود */
const r = await visitor(); await ask(r.page).getByRole("button", { name: "أوافق", exact: true }).click(); await r.page.waitForTimeout(900);
const js = (b, st2 = 200) => (route) => route.fulfill({ status: route.request().method() === "OPTIONS" ? 204 : st2, headers: { "access-control-allow-origin": APP.replace(/\/+$/, ""), "access-control-allow-credentials": "true", "access-control-allow-headers": "content-type,authorization" }, contentType: "application/json", body: JSON.stringify(b) });
await r.page.route(`${API}/api/auth/register`, js({ ok: true })); await r.page.route(`${API}/api/auth/verify-email`, js({ accessToken: "x.y.z", refreshToken: "r", user: { id: "u-secret", name: "سارة", email: "sara@secret.test" } }));
await r.page.getByRole("button", { name: "تسجيل الدخول" }).first().click(); await r.page.getByRole("button", { name: "حساب جديد" }).click();
await r.page.getByRole("button", { name: /أوافق على/ }).click({ position: { x: 12, y: 12 } });
await r.page.getByPlaceholder("الاسم", { exact: true }).fill("سارة"); await r.page.fill("input[type=email]", "sara@secret.test"); await r.page.fill("input[type=password]", "Passw0rd-e2e");
await r.page.getByPlaceholder("كلمة المرور").press("Tab"); await r.page.getByRole("button", { name: "متابعة والتحقق من البريد" }).click(); await r.page.waitForTimeout(800);
await r.page.getByPlaceholder("______").fill("123456"); await r.page.getByRole("button", { name: "تأكيد وإنشاء الحساب" }).click(); await r.page.waitForTimeout(900);
const rq = await queues(r.page); const rs = JSON.stringify(rq);
ok("E1 التسجيل يصل المنصات الخمس مرة واحدة، بلا اسم ولا بريد", rs.split("SIGN_UP").length === 2 && rs.split("CompleteRegistration").length === 3 && rs.split("tw-o1abc-o2def").length === 2 && rs.split("AW-123456789/SignUpLbl").length === 2 && !/سارة|secret\.test|u-secret/.test(rs), rs.slice(-900));

/* الاشتراك: مطفأ ثم مشغَّل */
const buy = async () => {
  const b = await visitor(); let paid = false;
  await ask(b.page).getByRole("button", { name: "أوافق", exact: true }).click();
  await b.page.route(`${API}/api/payments/create-invoice`, async (route) => { const e = JSON.parse(route.request().postData() || "{}").mode === "embedded"; return e ? js({ error: "embedded_unavailable" }, 409)(route) : js({ invoiceId: "inv-e2e", checkoutUrl: `${APP.replace(/\/+$/, "")}/?invoice=inv-e2e&status=paid` }, 201)(route); });
  await b.page.route(`${API}/api/payments/invoices`, (route) => js({ invoices: paid ? [{ id: "inv-e2e", status: "paid", amount_sar: "29.00", created_at: new Date().toISOString(), plan_name: "شهري" }] : [] })(route));
  await login(b.page, "user");
  await b.page.getByRole("button", { name: "حسابي" }).click(); await b.page.waitForTimeout(400);
  await b.page.getByRole("button", { name: "الملف الشخصي والإعدادات" }).click(); await b.page.waitForTimeout(1000);
  await b.page.getByRole("button", { name: "اشترك الآن" }).click(); await b.page.waitForTimeout(900);
  await b.page.getByRole("button", { name: /الباقة الشهرية/ }).first().click(); await b.page.waitForTimeout(300); await b.page.getByRole("button", { name: "الاشتراك", exact: true }).click(); await b.page.waitForTimeout(1200);
  await b.page.getByTestId("checkout-pay").click(); await b.page.waitForTimeout(2200);
  const before = JSON.stringify(await queues(b.page)); paid = true; await b.page.waitForTimeout(8500); // إعادة السؤال بعد 3 و9 ثوانٍ
  return { before, after: JSON.stringify(await queues(b.page)), left: await b.page.evaluate(() => localStorage.getItem("tanfs-ads-purchase")) };
};
const off = await buy();
ok("E2 الاشتراك لا يُرسل ما دام مطفأً في اللوحة", !/Purchase|PURCHASE|BuyLabel1|o3buy/.test(off.after) && off.left === null, off.after.slice(-500));
await a.getByRole("button", { name: "تشغيل الإرسال" }).click(); await a.waitForTimeout(800);
const on = await buy();
ok("E3 بعد تشغيله: لا يُرسل قبل تأكيد الخادم، ثم مرة واحدة بالمبلغ وبلا رقم الفاتورة", !/PURCHASE|BuyLabel1/.test(on.before) && on.after.split("PURCHASE").length === 2 && on.after.split("BuyLabel1").length === 2 && on.after.split("o3buy").length === 2 && on.after.includes('"currency":"SAR"') && !on.after.includes("inv-e2e"), on.after.slice(-900));

/* السحب */
await v.page.goto(`${APP}/privacy.html`); await v.page.waitForTimeout(700); await v.page.locator("#ads").scrollIntoViewIfNeeded(); await v.page.screenshot({ path: `${OUT}-privacy.png` });
await v.page.getByRole("button", { name: "سحب الموافقة" }).click(); v.out.length = 0; await v.page.goto(APP); await v.page.waitForTimeout(1500);
ok("W1 سحب الموافقة من صفحة الخصوصية يوقف كل شيء", !v.out.length && !frame(v.page) && (await ask(v.page).count()) === 0);
const direct = await v.ctx.newPage(); await direct.goto(`${APP}/ads.html?api=${encodeURIComponent(API)}`); await direct.waitForTimeout(700);
ok("W2 فتح ads.html مباشرة لا يشغّل شيئاً", !v.out.length);
await browser.close(); finish(R);
