/* E2E — KANAF-ORD-0038: الدفع بالنموذج المضمَّن، وسطر الموافقة، والتجديد التلقائي في «حسابي» (Chromium)
   الخادم بـAUTORENEW_ENABLED=1 ومفتاح علني اختباري (suites.json → serverEnv). ميسر و3-D Secure مُحاكيان داخل
   المتصفح: لا طلب يغادر الجهاز. ⚠️ شكل ردّ ميسر وإضافة id/status إلى callback_url محاكاة لما وصفه المستشار،
   لا تحقق من ميسر الحقيقي — ذاك في خطوات sk_test_ في التسليم. */
import { launch, newPage, login, seed, API, APP, blocked, finish } from "./lib.mjs";
const R = []; const ok = (l, c, x = "") => { R.push([l, !!c, x]); console.log(`${c ? "PASS" : "FAIL"}  ${l}${!c && x ? "  (" + x + ")" : ""}`); };
const j = (r) => r.json();
const CARD = "4111111111111111", CVC = "987";
const APP_ROOT = APP.replace(/\/+$/, "");
async function apiLogin(who) { return j(await fetch(`${API}/api/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: seed[who].email, password: seed[who].password }) })); }
const openProfile = async (page) => {
  await page.getByRole("button", { name: "حسابي" }).click(); await page.waitForTimeout(400);
  await page.getByRole("button", { name: "الملف الشخصي والإعدادات" }).click(); await page.waitForTimeout(1200);
};

const b = await launch();
try {
  const { ctx, page } = await newPage(b);
  const ourRequests = []; // كل ما أرسله المتصفح إلى خادمنا — يُفحص ألّا يحمل بيانات البطاقة
  page.on("request", (rq) => { if (rq.url().startsWith(API)) ourRequests.push(`${rq.method()} ${rq.url()} ${rq.postData() || ""}`); });
  const consoleLines = []; page.on("console", (m) => consoleLines.push(m.text()));

  let moyasarReq = null, webhookStatus = null, invoiceId = null;
  await page.route("https://api.moyasar.com/**", async (route) => {
    const rq = route.request();
    moyasarReq = { url: rq.url(), method: rq.method(), auth: rq.headers()["authorization"], body: JSON.parse(rq.postData() || "{}") };
    invoiceId = moyasarReq.body.metadata?.kanaf_invoice_id;
    // ميسر يُنشئ الدفعة ويطلب 3-D Secure؛ وإشعار «مدفوع» يصل الخادم بعدها (مسار الإشعار الحقيقي، بتوقيعه).
    const evt = { id: "evt_o38_1", type: "payment_paid", secret_token: "guarded-test-webhook-secret", live: false,
      data: { id: "pay_o38_1", status: "paid", amount: moyasarReq.body.amount, currency: moyasarReq.body.currency, invoice_id: null,
        metadata: moyasarReq.body.metadata, source: { type: "creditcard", company: "visa", number: "4111-11XX-XXXX-1111", token: "token_o38_e2e" } } };
    webhookStatus = (await fetch(`${API}/api/payments/webhook`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(evt) })).status;
    await route.fulfill({ status: 201, contentType: "application/json",
      body: JSON.stringify({ id: "pay_o38_1", status: "initiated", amount: moyasarReq.body.amount, currency: "SAR", source: { type: "creditcard", transaction_url: "https://3ds.e2e.invalid/challenge/pay_o38_1" } }) });
  });
  await page.route("https://3ds.e2e.invalid/**", async (route) => {
    const cb = moyasarReq.body.callback_url;
    const back = `${cb}${cb.includes("?") ? "&" : "?"}id=pay_o38_1&status=paid&message=APPROVED`;
    await route.fulfill({ status: 200, contentType: "text/html", body: `<!doctype html><title>3DS</title><p>3-D Secure</p><script>setTimeout(()=>location.replace(${JSON.stringify(back)}),300)</script>` });
  });

  await login(page, "user");
  await page.getByRole("button", { name: "حسابي" }).click(); await page.waitForTimeout(400);
  await page.getByRole("button", { name: "الملف الشخصي والإعدادات" }).click(); await page.waitForTimeout(900);
  await page.getByRole("button", { name: "اشترك الآن" }).click(); await page.waitForTimeout(900);
  /* ORD-0038-أ: نقرأ ما يظهر في الورقة من الصفحة نفسها، عنصراً عنصراً. */
  const readSheet = async () => {
    const two = async (id) => { const sp = page.locator(`[data-testid="${id}"] span`); return (await sp.count()) === 2 ? [await sp.nth(0).innerText(), await sp.nth(1).innerText()] : [null, null]; };
    const [dueL, dueV] = await two("checkout-due-today"), [renL, renV] = await two("checkout-renews-at");
    return {
      title: await page.locator('[data-testid="checkout-title"]').innerText().catch(() => null), dueL, dueV, renL, renV,
      button: await page.locator('[data-testid="checkout-pay"]').innerText().catch(() => null),
      footnote: await page.locator('[data-testid="checkout-footnote"]').innerText().catch(() => null),
      consentBox: await page.locator('[data-testid="checkout-consent-text"]').count(),
      sheetText: await page.locator('[data-testid="checkout-sheet"]').innerText().catch(() => ""),
    };
  };
  const openPlan = async (planName) => {
    await page.getByRole("button", { name: new RegExp(planName) }).first().click(); await page.waitForTimeout(300);
    await page.getByRole("button", { name: "الاشتراك", exact: true }).click(); await page.waitForTimeout(1500);
  };

  await openPlan("الباقة الشهرية");
  const monthly = await readSheet();
  await page.screenshot({ path: `${process.argv[2]}-checkout-monthly.png`, fullPage: true });
  await page.getByRole("button", { name: "إغلاق" }).last().click(); await page.waitForTimeout(500);
  const appleBefore = /Apple Pay/.test(monthly.sheetText);
  await page.evaluate(() => { window.ApplePaySession = function () {}; }); // جهاز يدعم Apple Pay
  await openPlan("الباقة السنوية");
  const shown = await readSheet();
  await page.screenshot({ path: `${process.argv[2]}-checkout.png`, fullPage: true });

  const sheet = page.locator('[data-testid="checkout-sheet"]');
  ok("C1 the subscribe button opens the in-app card form (no redirect to a hosted page)", await sheet.count() === 1 && page.url().startsWith(APP_ROOT));
  const amt = (t) => { const m = String(t).match(/(\d+(?:\.\d+)?)\s*(?:ريال|ر\.س)/); return m ? Number(m[1]) : NaN; };
  const dueSar = amt(shown.dueV), renSar = amt(shown.renV);
  ok("C2 both amounts stay on the sheet: «تدفع اليوم» and «يتجدد بـ» (same plan price, read exactly)", shown.dueL === "تدفع اليوم" && shown.renL === "يتجدد بـ" && dueSar > 0 && renSar === dueSar, JSON.stringify([shown.dueL, shown.dueV, shown.renL, shown.renV]));
  ok("C2b the renewal line names the plan's real period: monthly «كل شهر», annual «كل سنة» (not «كل فترة»)",
    monthly.renV === "29.00 ريال كل شهر" && shown.renV === "229.00 ريال كل سنة" && !/كل فترة/.test(monthly.sheetText + shown.sheetText), JSON.stringify([monthly.renV, shown.renV]));
  const FOOTNOTE = "بيانات البطاقة تذهب مباشرة إلى بوابة ميسر، وما نحفظها عندنا. تصلك فاتورة ضريبية بعد إتمام العملية.";
  ok("C3 🔴 the consent paragraph is gone (owner's decision); the pay-button text and the small line under it remain",
    shown.consentBox === 0 && monthly.consentBox === 0 && !/أوافق|ثابت ما دامت/.test(shown.sheetText + monthly.sheetText)
    && shown.button === `ادفع ${shown.dueV} وفعّل التجديد التلقائي` && shown.footnote === FOOTNOTE && monthly.footnote === FOOTNOTE, JSON.stringify([shown.button, shown.footnote]));

  ok("C3b Apple Pay (Moyasar's page, no saved card) shows only where the device supports it, and says it does not auto-renew",
    !appleBefore && (await page.locator('[data-testid="checkout-apple-pay"]').innerText()) === "الدفع بـ Apple Pay بدون تجديد تلقائي");

  await page.getByLabel("الاسم على البطاقة").fill("SARA TEST");
  await page.getByLabel("رقم البطاقة").fill("4111 1111 1111 1111");
  await page.getByLabel("تاريخ الانتهاء").fill("12/30");
  await page.getByLabel("رمز الأمان").fill(CVC);
  await page.locator('[data-testid="checkout-pay"]').click();
  await page.waitForURL((u) => u.toString().startsWith(APP_ROOT) && /status=paid/.test(u.toString()), { timeout: 15000 }).catch(() => {});
  const landed = new URL(page.url());

  ok("C4 card data went to Moyasar directly with the publishable key (Basic pk_:)", moyasarReq && moyasarReq.method === "POST" && moyasarReq.url === "https://api.moyasar.com/v1/payments"
    && moyasarReq.auth === "Basic " + Buffer.from("pk_test_e2eonly:").toString("base64") && moyasarReq.body.source?.number === CARD && moyasarReq.body.source?.type === "creditcard");
  ok("C5 save_card is on by default for a first payment", moyasarReq?.body?.source?.save_card === true);
  ok("C6 callback_url = the app root with ?invoice=<our invoice> (not the webhook path); metadata carries the invoice id",
    moyasarReq?.body?.callback_url === `${APP_ROOT}/?invoice=${invoiceId}` && !/webhook|\/api\//.test(moyasarReq?.body?.callback_url || "") && /^[0-9a-f-]{36}$/.test(invoiceId || ""), moyasarReq?.body?.callback_url);
  ok("C7 after 3-D Secure the customer lands on the app root with ?invoice=…&id=…&status=paid", landed.origin + landed.pathname === `${APP_ROOT}/` && landed.searchParams.get("invoice") === invoiceId && landed.searchParams.get("status") === "paid", page.url());
  ok("C8 the signed webhook (matched by metadata, no provider invoice id) was accepted", webhookStatus === 200, String(webhookStatus));
  const leak = ourRequests.filter((r) => r.includes(CARD) || r.includes("4111 1111") || r.includes(`"cvc"`) || r.includes(`"${CVC}"`));
  ok("C9 🔴 no request to our server carried the card number or the CVC", leak.length === 0 && ourRequests.length > 0, leak.join(" · ").slice(0, 200));
  ok("C10 🔴 nothing in the page console carries the card number", !consoleLines.some((l) => l.includes(CARD) || l.includes("4111 1111")));

  await page.waitForTimeout(10000); // التطبيق يعيد سؤال الاشتراك بعد 3 و9 ثوانٍ
  await openProfile(page);
  let t = await page.locator("body").innerText();
  await page.screenshot({ path: `${process.argv[2]}-account-active.png`, fullPage: true });
  ok("C11 «حسابي»: subscription active, «يتجدد في» (a consent is live), auto-renew «مفعّل» with the card's last four",
    /نشط/.test(t) && /يتجدد في/.test(t) && (await page.locator('[data-testid="autorenew-state"]').innerText()) === "مفعّل" && /•••• 1111/.test(t) && /29\.00/.test(t), t.slice(0, 300));

  const s = await apiLogin("user");
  const st = await j(await fetch(`${API}/api/billing/autorenew`, { headers: { Authorization: `Bearer ${s.accessToken}` } }));
  /* ORD-0038-أ §3-3: المخزَّن سطراً بسطر بإزاء ما قُرئ من الشاشة. السطران الأول والأخير ليسا من الشاشة: رأس
     السجلّ، والإحالة إلى الشروط التي يقول نصّها إنها لم تُعرض. */
  const expected = [
    "سجلّ ورقة الدفع — ما ظهر فيها للعميل عن الباقة والمبلغ والتجديد قبل أن يضغط زرّ الدفع، بنصّه حرفاً:",
    `عنوان الورقة: ${shown.title}`, `${shown.dueL}: ${shown.dueV}`, `${shown.renL}: ${shown.renV}`, `الزرّ الذي ضغطه: ${shown.button}`,
    "مرجع التفاصيل: شروط الاستخدام المنشورة على https://tanfs.net/terms.html — لم يُعرض نصّها ولا رابطها في ورقة الدفع.",
  ];
  const stored = String(st.consent?.text || "").split("\n");
  console.log("MEASURE C12_line_by_line " + JSON.stringify(expected.map((e, i) => ({ screen: e, stored: stored[i] ?? null, same: e === stored[i] }))));
  ok("C12 🔴 the stored consent_text = what the sheet showed, line by line (title, both amounts, the button pressed) + the terms reference; version 2026-12-v4",
    st.active === true && st.consent?.version === "2026-12-v4" && stored.length === expected.length && expected.every((e, i) => e === stored[i])
    && st.consent?.amountSar === renSar && moyasarReq?.body?.amount === Math.round(dueSar * 100), JSON.stringify(st.consent || {}).slice(0, 160));

  /* إيقاف ثم عودة من «حسابي» — منفصل عن «إنهاء الاشتراك بنهاية المدة». */
  ok("C13 stop-auto-renewal and end-subscription are two different controls", await page.locator('[data-testid="autorenew-stop"]').count() === 1 && await page.getByRole("button", { name: "إنهاء الاشتراك بنهاية المدة" }).count() === 1);
  await page.locator('[data-testid="autorenew-stop"]').click(); await page.waitForTimeout(300);
  const stopExpl = await page.locator('[data-testid="autorenew-panel"]').innerText();
  await page.locator('[data-testid="autorenew-stop-confirm"]').click(); await page.waitForTimeout(1800);
  t = await page.locator("body").innerText();
  ok("C14 stop: panel says «متوقف», the date reads «ينتهي في», the subscription stays active", /الإيقاف يلغي الخصم التلقائي فقط/.test(stopExpl)
    && (await page.locator('[data-testid="autorenew-state"]').innerText()) === "متوقف" && /ينتهي في/.test(t) && !/يتجدد في/.test(t) && /نشط/.test(t));
  const offerText = await page.locator('[data-testid="autorenew-offer-text"]').innerText().catch(() => "");
  await page.locator('[data-testid="autorenew-start"]').click(); await page.waitForTimeout(1800);
  t = await page.locator("body").innerText();
  const st2 = await j(await fetch(`${API}/api/billing/autorenew`, { headers: { Authorization: `Bearer ${s.accessToken}` } }));
  ok("C15 resume from «حسابي»: «مفعّل» again, and the stored text = the offer shown", (await page.locator('[data-testid="autorenew-state"]').innerText()) === "مفعّل" && /يتجدد في/.test(t) && st2.consent?.text === offerText && offerText.length > 20);
  await page.screenshot({ path: `${process.argv[2]}-account-resumed.png`, fullPage: true });
  await ctx.close();
} catch (e) { ok("!! stopped: " + String(e?.stack || e).slice(0, 300), false); }
await b.close();
ok("Z nothing left the machine except font requests (Moyasar and 3DS were simulated in-browser)", [...new Set(blocked)].every((h) => /fonts\.(googleapis|gstatic)\.com/.test(h)), JSON.stringify([...new Set(blocked)]));
finish(R);
