/* E2E — KANAF-ORD-0038-ب و0060: لا مفتاح عام على الخادم ← صفحة ميسر المستضافة (Chromium)
   الخادم **بلا PAYMENT_PUBLISHABLE_KEY إطلاقاً** (suites.json → serverEnv لا يذكره). ميسر وهمي داخل الخادم
   (run-local-server): /v1/invoices يعيد رابط صفحة لا تُخدم، فتحاكيها الصفحة هنا: تُرسل إشعار «مدفوع» الموقَّع
   (Apple Pay، فاتورة المزوّد في invoice_id كما في الصفحة المستضافة) ثم تعيد المتصفح إلى success_url.
   مجموعة e2e-o38b-hosted-autorenew تشغّل الملف نفسه والخادم بـAUTORENEW_ENABLED=1 (والمفتاح العلني غائب أيضاً). */
import { launch, newPage, login, seed, API, APP, fixtureSql, blocked, finish } from "./lib.mjs";
const R = []; const ok = (l, c, x = "") => { R.push([l, !!c, x]); console.log(`${c ? "PASS" : "FAIL"}  ${l}${!c && x ? "  (" + x + ")" : ""}`); };
const M = (k, v) => console.log(`MEASURE ${k} ${JSON.stringify(v)}`);
const j = (r) => r.json();
const APP_ROOT = APP.replace(/\/+$/, "");
const OUT = process.argv[2];
const MAIN_FOOTNOTE = "الدفع عبر بوابة ميسر، وتصلك فاتورة ضريبية بعد إتمام العملية."; // main d13b0b1 ‏src/wellness-companion.jsx:961 حرفاً
async function apiLogin(who) { return j(await fetch(`${API}/api/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: seed[who].email, password: seed[who].password }) })); }
const rows = (sql) => Number((fixtureSql(sql).match(/SELECT (\d+)/) || [])[1]); // fixture-sql يطبع عدد الصفوف
const openProfile = async (page) => {
  await page.getByRole("button", { name: "حسابي" }).click(); await page.waitForTimeout(400);
  await page.getByRole("button", { name: "الملف الشخصي والإعدادات" }).click(); await page.waitForTimeout(1200);
};

const b = await launch();
try {
  const s = await apiLogin("user");
  const auth = { "Content-Type": "application/json", Authorization: `Bearer ${s.accessToken}` };
  const arBefore = await j(await fetch(`${API}/api/billing/autorenew`, { headers: auth }));
  /* الخادم بلا مفتاح علني: الطلب المضمَّن يُمنع (هذا ما يقوله الخادم عن نفسه — لا قراءة لمتغيّراته). */
  const emb = await fetch(`${API}/api/payments/create-invoice`, { method: "POST", headers: auth, body: JSON.stringify({ planId: "monthly", mode: "embedded" }) });
  const embBody = await j(emb);
  M("H0_server", { autorenewAvailable: arBefore.available, embeddedRequest: { status: emb.status, body: embBody } });
  ok("H0 the server has no publishable key: an embedded request is refused (409 embedded_unavailable) and leaves no invoice",
    emb.status === 409 && embBody.error === "embedded_unavailable" && rows(`SELECT i.id FROM invoices i JOIN users u ON u.id = i.user_id WHERE u.email = '${seed.user.email}'`) === 0);

  const { ctx, page } = await newPage(b);
  const ourRequests = []; // ما أرسله المتصفح إلى خادمنا
  page.on("request", (rq) => { if (rq.url().startsWith(API)) ourRequests.push({ method: rq.method(), path: new URL(rq.url()).pathname, body: rq.postData() || "" }); });
  const navs = []; page.on("framenavigated", (f) => { if (f === page.mainFrame()) navs.push(f.url()); });
  /* ردّ create-invoice يُقرأ في الطريق (يمرّ كما هو إلى الصفحة) — جسمه لا يبقى مقروءاً بعد أن ينتقل المتصفح. */
  let createResp = null;
  await page.route(`${API}/api/payments/create-invoice`, async (route) => {
    const r = await route.fetch(); const text = await r.text();
    try { createResp = { status: r.status(), body: JSON.parse(text) }; } catch { createResp = { status: r.status(), body: text }; }
    await route.fulfill({ response: r, body: text });
  });

  /* صفحة ميسر المستضافة (محاكاة): الإشعار الموقَّع ثم العودة إلى success_url. */
  let webhookStatus = null, providerInvoice = null;
  await page.route(`${API}/__fake-checkout/**`, async (route) => {
    providerInvoice = new URL(route.request().url()).pathname.split("/").pop();
    const ours = createResp?.body?.invoiceId;
    const evt = { id: `evt_o38b_${providerInvoice}`, type: "payment_paid", secret_token: "guarded-test-webhook-secret", live: false,
      data: { id: `pay_o38b_${providerInvoice}`, status: "paid", amount: 2900, currency: "SAR", invoice_id: providerInvoice,
        source: { type: "applepay", company: "visa", number: "XXXX-XXXX-XXXX-1111" }, metadata: { kanaf_invoice_id: ours } } };
    webhookStatus = (await fetch(`${API}/api/payments/webhook`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(evt) })).status;
    const back = `${APP_ROOT}/?invoice=${ours}&id=pay_o38b_${providerInvoice}&status=paid&message=APPROVED`;
    await route.fulfill({ status: 200, contentType: "text/html; charset=utf-8",
      body: `<!doctype html><meta charset="utf-8"><title>Moyasar (محاكاة)</title><p>صفحة ميسر المستضافة — Apple Pay أو بطاقة (محاكاة)</p><script>setTimeout(()=>location.replace(${JSON.stringify(back)}),1500)</script>` });
  });

  await login(page, "user");
  await openProfile(page);
  await page.getByRole("button", { name: "اشترك الآن" }).click(); await page.waitForTimeout(900);
  await page.getByRole("button", { name: /الباقة الشهرية/ }).first().click(); await page.waitForTimeout(300);
  const reqsBeforeSheet = ourRequests.length;
  await page.getByRole("button", { name: "الاشتراك", exact: true }).click(); await page.waitForTimeout(1200);

  const sheet = page.locator('[data-testid="checkout-sheet"]');
  const two = async (id) => { const sp = page.locator(`[data-testid="${id}"] span`); return (await sp.count()) === 2 ? [await sp.nth(0).innerText(), await sp.nth(1).innerText()] : [null, null]; };
  const [dueL, dueV] = await two("checkout-due-today");
  const shown = {
    mode: await sheet.getAttribute("data-checkout-mode").catch(() => null),
    title: await page.locator('[data-testid="checkout-title"]').innerText().catch(() => null), dueL, dueV,
    renewsLine: await page.locator('[data-testid="checkout-renews-at"]').count(),
    noAutorenewLine: await page.locator('[data-testid="checkout-no-autorenew"]').count(),
    inputs: await sheet.locator("input").count(),
    cardLabels: await page.locator('[aria-label="الاسم على البطاقة"], [aria-label="رقم البطاقة"], [aria-label="تاريخ الانتهاء"], [aria-label="رمز الأمان"]').count(),
    button: await page.locator('[data-testid="checkout-pay"]').innerText().catch(() => null),
    footnote: await page.locator('[data-testid="checkout-footnote"]').innerText().catch(() => null),
    text: await sheet.innerText().catch(() => ""),
  };
  M("C_sheet", shown);
  await page.screenshot({ path: `${OUT}-hosted-sheet.png`, fullPage: false });
  const sheetReqs = ourRequests.slice(reqsBeforeSheet).filter((r) => r.path === "/api/payments/create-invoice");
  ok("H1 the subscribe button asks for the in-app form, is told it is unavailable, and opens the hosted sheet — no invoice yet", (await sheet.count()) === 1 && shown.mode === "hosted" && sheetReqs.length === 1 && createResp?.status === 409,
    JSON.stringify(ourRequests.slice(reqsBeforeSheet)));
  ok("H2 🔴 no card fields: zero inputs in the sheet, none of the four card labels on the page", shown.inputs === 0 && shown.cardLabels === 0, JSON.stringify([shown.inputs, shown.cardLabels]));
  ok("H3 🔴 «تدفع اليوم» with its amount stays; no «يتجدد بـ» line, no renewal line of any kind", shown.dueL === "تدفع اليوم" && shown.dueV === "29.00 ريال" && shown.renewsLine === 0 && shown.noAutorenewLine === 0
    && !/يتجدد|تجديد|تلقائي/.test(shown.text), shown.text);
  ok("H4 🔴 button «انتقل إلى صفحة الدفع» (no auto-renewal, no activation); the line under it = main's hosted-path text exactly",
    shown.button === "انتقل إلى صفحة الدفع" && shown.footnote === MAIN_FOOTNOTE && !/فعّل|حفظ|نحفظ/.test(shown.text), JSON.stringify([shown.button, shown.footnote]));
  ok("H4b title «الدفع — الباقة الشهرية»", shown.title === "الدفع — الباقة الشهرية", shown.title);

  await page.locator('[data-testid="checkout-pay"]').click();
  await page.waitForURL((u) => u.toString().includes("/__fake-checkout/"), { timeout: 10000 }).catch(() => {});
  const atMoyasar = page.url();
  await page.screenshot({ path: `${OUT}-hosted-moyasar-sim.png`, fullPage: false });
  const createReq = ourRequests.filter((r) => r.method === "POST" && r.path === "/api/payments/create-invoice").at(-1);
  M("C_click", { createRequestBody: createReq?.body, createResponse: createResp, navigatedTo: atMoyasar });
  ok("H5 🔴 the click creates the invoice exactly as main did: POST create-invoice {\"planId\":\"monthly\"} (no mode) → 201 with checkoutUrl",
    createReq?.body === JSON.stringify({ planId: "monthly" }) && createResp?.status === 201 && /\/__fake-checkout\/fake_inv_\d+$/.test(createResp?.body?.checkoutUrl || "") && !("payment" in (createResp?.body || {})),
    JSON.stringify([createReq?.body, createResp]));
  ok("H6 🔴 …and the browser navigates to Moyasar's hosted page URL returned by the server", atMoyasar === createResp?.body?.checkoutUrl && navs.includes(createResp?.body?.checkoutUrl), atMoyasar);

  await page.waitForURL((u) => u.toString().startsWith(APP_ROOT) && /status=paid/.test(u.toString()), { timeout: 15000 }).catch(() => {});
  ok("H7 the signed webhook (Apple Pay, provider invoice id) was accepted and the browser came back to the app root ?invoice=…",
    webhookStatus === 200 && page.url().startsWith(`${APP_ROOT}/?invoice=${createResp?.body?.invoiceId}`), `${webhookStatus} ${page.url()}`);

  await page.waitForTimeout(10000); // التطبيق يعيد سؤال الاشتراك بعد 3 و9 ثوانٍ
  await openProfile(page);
  const t = await page.locator("body").innerText();
  await page.screenshot({ path: `${OUT}-hosted-account.png`, fullPage: true });
  const ar = await j(await fetch(`${API}/api/billing/autorenew`, { headers: auth }));
  const panel = await page.locator('[data-testid="autorenew-panel"]').count();
  const panelText = panel ? await page.locator('[data-testid="autorenew-panel"]').innerText() : "";
  const myInvoices = (await j(await fetch(`${API}/api/payments/invoices`, { headers: auth }))).invoices || [];
  const db = {
    invoicesApi: myInvoices.map((i) => ({ status: i.status, number: i.invoice_number ?? null, amount: i.amount_sar, has_pdf: i.has_pdf ?? null })),
    paidInvoicesWithNumber: rows(`SELECT i.id FROM invoices i JOIN users u ON u.id = i.user_id WHERE u.email = '${seed.user.email}' AND i.status = 'paid' AND i.zatca_invoice_number IS NOT NULL`),
    activeSubscriptions: rows(`SELECT s.id FROM subscriptions s JOIN users u ON u.id = s.user_id WHERE u.email = '${seed.user.email}' AND s.status = 'active'`),
    cards: rows(`SELECT pm.id FROM payment_methods pm JOIN users u ON u.id = pm.user_id WHERE u.email = '${seed.user.email}'`),
    consents: rows(`SELECT c.id FROM autorenew_consents c JOIN users u ON u.id = c.user_id WHERE u.email = '${seed.user.email}'`),
    checkoutRecords: rows(`SELECT ic.invoice_id FROM invoice_checkouts ic JOIN invoices i ON i.id = ic.invoice_id JOIN users u ON u.id = i.user_id WHERE u.email = '${seed.user.email}'`),
  };
  M("C_after_payment", { db, autorenew: ar, panel, panelText, accountExcerpt: t.slice(t.indexOf("الاشتراك"), t.indexOf("الاشتراك") + 220) });
  ok("H8 🔴 full payment in closed mode: subscription active, the invoice paid (29.00)", db.activeSubscriptions === 1 && /نشط/.test(t)
    && db.invoicesApi.length === 1 && db.invoicesApi[0].status === "paid" && Number(db.invoicesApi[0].amount) === 29, JSON.stringify(db.invoicesApi));
  /* الفاتورة الضريبية تُرسم PDF بمتصفح على الخادم (KANAF_E2E_PDF_CHROME في run-all). بلاه لا يُرسم المستند في أي مجموعة —
     كما في تشغيلات المرجع — فلا يُقاس هنا ويُطبع ذلك صراحة؛ test-66 (ح2) يقيسه على الخادم، وتشغيل مخصّص بالمتصفح هنا. */
  if (process.env.KANAF_E2E_PDF_CHROME)
    ok("H8b 🔴 the tax invoice is issued: numbered and with its PDF", db.paidInvoicesWithNumber === 1 && db.invoicesApi[0]?.number && db.invoicesApi[0]?.has_pdf === true, JSON.stringify(db.invoicesApi));
  else console.log("NOTE  H8b tax-invoice document not measured in this run: no Chrome for server-side PDF (KANAF_E2E_PDF_CHROME unset)");
  ok("H9 🔴 zero cards, zero consents, zero checkout records in the database", db.cards === 0 && db.consents === 0 && db.checkoutRecords === 0, JSON.stringify(db));
  ok("H10 «حسابي ← الاشتراك» promises no renewal: the date reads «ينتهي في» (not «يتجدد في»), and no «يُعرض عليك مع أول دفعة بالبطاقة»",
    /ينتهي في/.test(t) && !/يتجدد في/.test(t) && !/يُعرض عليك مع أول دفعة/.test(t) && !/يُخصم .* في كل تجديد/.test(t), t.slice(0, 400));
  ok(`H11 the auto-renew panel: ${ar.available ? "AUTORENEW_ENABLED=1 → shown «متوقف» with no card, no offer, no promise line" : "AUTORENEW_ENABLED unset (production) → not rendered"}`,
    ar.available ? panel === 1 && /متوقف/.test(panelText) && !ar.card && !ar.offer && (await page.locator('[data-testid="autorenew-no-offer"]').count()) === 0 && (await page.locator('[data-testid="autorenew-start"]').count()) === 0
      : panel === 0 && ar.available === false, panelText);
  await ctx.close();
} catch (e) { ok("!! stopped: " + String(e?.stack || e).slice(0, 300), false); }
await b.close();
ok("Z nothing left the machine except font requests (Moyasar's hosted page was simulated in-browser)", [...new Set(blocked)].every((h) => /fonts\.(googleapis|gstatic)\.com/.test(h)), JSON.stringify([...new Set(blocked)]));
finish(R);
