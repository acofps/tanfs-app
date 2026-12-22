#!/usr/bin/env node
/* ============================================================
   وضع المتجر على البناء الحقيقي — KANAF-ORD-0017 §5.3 و§5.4.

   يشغّل dist/ (ما يُرفع فعلاً) في Chromium، والخادم مُحاكى بالكامل (لا طلب يغادر
   الجهاز)، مرة لكل حالة إشارة، ويمرّ بالمواضع الاثني عشر في أربع حالات حساب:
     S2 مستخدم في تجربته · S3 تجربة منتهية (دخول حقيقي ثم تقديم الساعة) ·
     S4 مشترك · وزائر بلا حساب.
   ويتحقق:
     • وضع الويب (بلا إشارة، أو بإشارة مشوّهة، أو localStorage يرمي): المواضع كلها ظاهرة.
     • وضع المتجر (كل إشارة على حدة، والثلاث معاً): المواضع كلها مخفية، والبدائل ظاهرة.
     • F2: لا كلمة شراء ولا سعر في نص أي شاشة زارها في وضع المتجر.
     • F3: لا طلب إلى مسارات الشراء ولا انتقال إلى بوابة الدفع في وضع المتجر.
     • F4: حذف الحساب يعمل في الوضعين.
   الاستعمال:  node test/store-mode.browser.mjs [مجلد الأدلة]
   (يبني بـnpm run build قبله. رمز الخروج غير صفري عند أي مخالفة.)
   ============================================================ */
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.resolve(process.env.STORE_MODE_DIST || path.join(ROOT, "dist")); // للمقارنة: بناء آخر
const OUT = path.resolve(process.argv[2] || path.join(ROOT, "test-results", "store-mode"));
fs.mkdirSync(OUT, { recursive: true });

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require(require.resolve("playwright", { paths: [path.join(ROOT, "e2e")] })); }
catch { playwright = require("playwright"); }
const { chromium } = playwright;

/* ---------- خادم ملفات للبناء ---------- */
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml" };
const server = http.createServer((req, res) => {
  let f = path.join(DIST, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, "index.html");
  res.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream", "Cache-Control": "no-store" });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const APP = `http://127.0.0.1:${server.address().port}/`;

/* ---------- حالات الإشارة ---------- */
const BASE_UA = "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const MODES = [
  { id: "web-no-signal", expect: "web" },
  { id: "store-ua-ios", expect: "store", ua: `${BASE_UA} tanaffus-store-shell/1 (platform=ios)` },
  { id: "store-ua-android", expect: "store", ua: `${BASE_UA} tanaffus-store-shell/1 (platform=android)` },
  { id: "store-storage-only", expect: "store", storage: "1 (platform=ios)" },
  { id: "store-global-only", expect: "store", global: { version: 1, platform: "android" } },
  { id: "store-all-three", expect: "store", ua: `${BASE_UA} tanaffus-store-shell/1 (platform=ios)`, storage: "1 (platform=ios)", global: { version: 1, platform: "ios" } },
  { id: "web-malformed-ua", expect: "web", ua: `${BASE_UA} tanaffus-store-shell/1` },
  { id: "web-malformed-storage", expect: "web", storage: "1" },
  { id: "web-malformed-global", expect: "web", global: { version: 1 } },
  { id: "web-in-app-browser-ua", expect: "web", ua: "Mozilla/5.0 (Linux; Android 14; Pixel 7; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 Instagram 350.0" },
  { id: "web-storage-throws", expect: "web", storageThrows: true },
];

/* ---------- الخادم المُحاكى ---------- */
const DAY = 86400000;
const T0 = Date.parse("2026-11-01T09:00:00+03:00");
const USER = { id: "u1", name: "سارة", email: "sara@example.test", emailVerified: true };
const PLANS = [
  { plan_key: "monthly", name: "شهري", price_sar: 29, duration_days: 30, features: ["سند بلا حدود"] },
  { plan_key: "annual", name: "سنوي", price_sar: 229, duration_days: 365, features: ["سند بلا حدود"] },
];
/* KANAF-ORD-0038-ب: «بوابة الدفع» بحسب مفتاح التطبيق EMBEDDED_CHECKOUT (src/checkoutMode.js):
   مغلق (ما يُبنى بـnpm run build) ← ورقة بلا حقول، وزرّها ينشئ الفاتورة وينتقل إلى صفحة ميسر المستضافة HOSTED_GATEWAY.
   مفتوح (STORE_MODE_DIST = بناء e2e/vite.embedded-checkout.config.mjs) ← النموذج المضمَّن، والانتقال = POST إلى GATEWAY.
   الخادم المُحاكى يجيب بحسب ما يرسله التطبيق: mode=embedded أو لا شيء (كالخادم الحقيقي). */
const GATEWAY = "https://api.moyasar.com/v1/payments";
const HOSTED_GATEWAY = "https://checkout.moyasar.com/invoices/inv_storemode_1";
const HOSTED_CHECKOUT = { invoiceId: "inv-hosted-1", checkoutUrl: HOSTED_GATEWAY };
const EMBEDDED_CHECKOUT = {
  invoiceId: "inv-embedded-1", mode: "embedded", reused: false,
  amounts: { dueTodaySar: 29, renewalSar: 29, currency: "SAR" },
  autorenew: { consentVersion: "2026-12-v4", renewalAmountSar: 29, screen: { title: "الدفع — شهري", dueToday: { label: "تدفع اليوم", value: "29.00 ريال" },
    renews: { label: "يتجدد بـ", value: "29.00 ريال كل شهر" }, payButton: "ادفع 29.00 ريال وفعّل التجديد التلقائي" } },
  payment: { publishableKey: "pk_test_storemode", amountHalalas: 2900, currency: "SAR", description: "اشتراك تنفس+ — شهري",
    callbackUrl: "https://app.invalid/?invoice=inv-embedded-1", metadata: { kanaf_invoice_id: "inv-embedded-1" }, saveCard: true },
};
const subscriber = (now) => ({
  entitled: true,
  subscription: { planId: "monthly", planName: "شهري", priceSar: 29, currency: "SAR", billingCycle: "monthly",
    startedAt: new Date(now - 28 * DAY).toISOString(), currentPeriodEnd: new Date(now + 2 * DAY).toISOString(),
    renewalDate: new Date(now + 2 * DAY).toISOString(), status: "active", cancelAtPeriodEnd: false },
});
/* كتالوج ينشر كل رحلة ودفتر في المصدر بفئة plus، فتظهر الرحلات والدفاتر بشاراتها. */
const SRC = fs.readFileSync(path.join(ROOT, "src", "wellness-companion.jsx"), "utf8");
const keysOf = (field) => [...new Set([...SRC.matchAll(new RegExp(`${field}: "([a-z_0-9]+)"`, "g"))].map((m) => m[1]))];
const gate = { subscription_tier: "plus", clinical_review_status: "approved", launch_enabled: true };
const CATALOG = { types: {
  journey: Object.fromEntries(keysOf("journey_key").map((k) => [k, gate])),
  overlay: Object.fromEntries(keysOf("overlay_key").map((k) => [k, gate])),
  notebook: Object.fromEntries(keysOf("template_key").map((k) => [k, gate])),
} };
/* سبعة أيام متابعة تنتهي في end، فتكتمل بوصلة الأسبوع. */
const weekOfLogs = (end) => Array.from({ length: 7 }, (_, i) => {
  const d = new Date(end - i * DAY);
  const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return { id: `log${i}`, logged_on: day, created_at: d.toISOString(), mood: 6, sleep: 5, energy: 6, note: "", tags: [] };
});
const LEGAL_SAMPLE = {
  privacy_text: "## من نحن\n\nهذا نصّ سياسة خصوصية للاختبار، طويل بما يكفي ليُعرض كاملاً.\n\n- بند أول\n- بند ثانٍ",
  privacy_text_updated_at: "2026-11-20T09:00:00.000Z",
  terms_text: "## القبول\n\nهذا نصّ شروط استخدام للاختبار، طويل بما يكفي ليُعرض كاملاً.\n\n- بند أول",
  terms_text_updated_at: "2026-11-21T09:00:00.000Z",
};
const INVOICES = { invoices: [{ id: "inv1", invoice_number: "INV-2026-0001", created_at: new Date(T0).toISOString(), plan_name: "شهري", amount_sar: 29, currency: "SAR", status: "paid", has_pdf: true }] };

async function newSession(browser, mode, account, calls) {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 900 }, serviceWorkers: "block", locale: "ar-SA", ...(mode.ua ? { userAgent: mode.ua } : {}) });
  await ctx.route("**/*", (route) => {
    const req = route.request();
    const u = new URL(req.url());
    if (u.origin + "/" === APP) return route.continue();
    calls.push({ method: req.method(), url: u.origin + u.pathname, nav: req.isNavigationRequest() });
    if (u.host !== "api.tanfs.net") return route.fulfill({ status: 204, body: "" });
    const json = (status, body) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    switch (u.pathname) {
      case "/api/auth/me": return account.signedIn ? json(200, { user: USER }) : json(401, { error: "unauthorized" });
      case "/api/auth/login": return json(200, { accessToken: "a", refreshToken: "r", user: USER });
      case "/api/content/catalog": return json(200, CATALOG);
      case "/api/me/logs": return json(200, { logs: account.logsEnd ? weekOfLogs(account.logsEnd) : [] });
      case "/api/payments/plans": return json(200, { plans: PLANS });
      case "/api/payments/subscription": return json(200, account.subscriber ? subscriber(account.now) : { subscription: null, entitled: false });
      case "/api/payments/invoices": return json(200, account.subscriber ? INVOICES : { invoices: [] });
      case "/api/payments/create-invoice": return json(201, (JSON.parse(req.postData() || "{}").mode === "embedded") ? EMBEDDED_CHECKOUT : HOSTED_CHECKOUT);
      case "/api/chat": return json(402, { error: "plus_required" });
      case "/api/me/account/delete": return json(200, { ok: true });
      /* KANAF-ORD-0023 ملحق: نصّا الخصوصية والشروط من المصدر الواحد — نصّ اختبار محايد (المحتوى الحقيقي يُقاس منفصلاً). */
      case "/api/public/legal": return json(200, LEGAL_SAMPLE);
      default: return json(200, {});
    }
  });
  await ctx.addInitScript(({ storage, global, storageThrows, signedIn }) => {
    if (signedIn) localStorage.setItem("kanaf.auth.v1", JSON.stringify({ accessToken: "a", refreshToken: "r" }));
    if (storage) localStorage.setItem("tanaffus-store-shell", storage);
    if (global) Object.defineProperty(window, "__TANAFFUS_STORE_SHELL__", { value: Object.freeze(global), configurable: false });
    if (storageThrows) {
      const real = Storage.prototype.getItem;
      Storage.prototype.getItem = function (k) {
        if (k === "tanaffus-store-shell") throw new DOMException("denied", "SecurityError");
        return real.call(this, k);
      };
    }
  }, { storage: mode.storage, global: mode.global, storageThrows: mode.storageThrows, signedIn: account.signedIn });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  if (account.clock) await page.clock.install({ time: account.clock });
  return { ctx, page, errors };
}

const text = async (page) => (await page.innerText("body")).replace(/\s+/g, " ");
const has = async (page, sel) => (await page.locator(sel).count()) > 0;
const tab = async (page, name) => { await page.getByRole("button", { name, exact: true }).last().click(); await page.waitForTimeout(500); };
const open = async (page, label) => { await page.getByRole("button", { name: label }).first().click(); await page.waitForTimeout(600); };
const clickText = async (page, t) => { const l = page.getByText(t, { exact: true }).first(); if (await l.count()) { await l.click(); await page.waitForTimeout(600); return true; } return false; };

/* ---------- جولة كاملة لحالة إشارة واحدة ---------- */
async function probe(browser, mode) {
  const screens = {};           // نص كل شاشة زارها، لفحص F2
  const calls = [];             // كل طلب خرج من الصفحة، لفحص F3
  const seen = {};              // دليل كل موضع
  const errors = [];
  const shot = async (page, name) => { screens[name] = await text(page); await page.screenshot({ path: path.join(OUT, `${mode.id}--${name}.png`) }); };

  /* SL: الشاشتان القانونيتان بلا حساب (مراجع المتجر) — KANAF-ORD-0023 ملحق §2.7 */
  {
    const s = await newSession(browser, mode, { signedIn: false }, calls);
    const p = s.page;
    await p.goto(APP); await p.waitForTimeout(2500);
    await p.locator('button[aria-label="تسجيل الدخول"]').first().click(); await p.waitForTimeout(600);
    await p.getByRole("button", { name: "سياسة الخصوصية", exact: true }).first().click(); await p.waitForTimeout(900);
    seen.L1_privacy_state = await p.locator("[data-legal]").getAttribute("data-legal-state").catch(() => null);
    await shot(p, "legal-privacy");
    await p.getByRole("button", { name: "رجوع", exact: true }).first().click(); await p.waitForTimeout(500);
    await p.getByRole("button", { name: "شروط الاستخدام", exact: true }).first().click(); await p.waitForTimeout(900);
    seen.L1_terms_state = await p.locator("[data-legal]").getAttribute("data-legal-state").catch(() => null);
    await shot(p, "legal-terms");
    errors.push(...s.errors); await s.ctx.close();
  }

  /* S2: مستخدم مسجّل بلا اشتراك */
  {
    const s = await newSession(browser, mode, { signedIn: true, subscriber: false, now: Date.now() }, calls);
    const p = s.page;
    await p.goto(APP); await p.waitForTimeout(2500);
    await shot(p, "s2-home");
    seen.A5_promo = await has(p, '[data-testid="plus-promo"]');
    await tab(p, "حسابي"); await shot(p, "s2-account");
    seen.A10_footer_purchase_words = /الاشتراك والفواتير/.test(screens["s2-account"]);
    seen.A10_footer_neutral = /حذف الحساب موجود بالملف الشخصي/.test(screens["s2-account"]);
    await tab(p, "الأدوات"); await clickText(p, "أدوات تنفس"); await shot(p, "s2-cbt-hub");
    seen.A11_cbt_badge = await has(p, '[data-testid="plus-badge"]');
    await tab(p, "مساري"); await clickText(p, "رحلات تنفس"); await shot(p, "s2-journeys");
    seen.A11_journey_badge = /تنفس\+/.test(screens["s2-journeys"]);
    await tab(p, "سند");
    await p.getByPlaceholder("اكتب رسالتك...").fill("مرحبا");
    await p.keyboard.press("Enter"); await p.waitForTimeout(1500); await shot(p, "s2-chat-402");
    seen.A7_sanad_purchase = /تقدر تشترك/.test(screens["s2-chat-402"]);
    seen.A7_sanad_neutral = /سند غير متاح لحسابك حالياً/.test(screens["s2-chat-402"]);
    await open(p, "الملف الشخصي والإعدادات"); await shot(p, "s2-profile");
    seen.A8_subscribe_button = /اشترك الآن/.test(screens["s2-profile"]);
    seen.A8_section_for_non_subscriber = await has(p, '[data-testid="profile-subscription"]');
    seen.A9_invoices_section_s2 = await has(p, '[data-testid="invoices"]');
    errors.push(...s.errors); await s.ctx.close();
  }

  /* S3: دخول حقيقي بساعة مضبوطة، ثم تقديم الساعة (كان يقيس نهاية التجربة؛ ولا تجربة منذ KANAF-ORD-0050) */
  const loggedInAt = async (days) => {
    const s = await newSession(browser, mode, { signedIn: false, subscriber: false, clock: T0, now: T0, logsEnd: T0 + days * DAY }, calls);
    const p = s.page;
    await p.goto(APP); await p.waitForTimeout(2000);
    // للزائر يحمل زر الرأس اسم «تسجيل الدخول»، ويفتح شاشة الدخول وتبويبه الأول «تسجيل الدخول».
    await p.locator('button[aria-label="تسجيل الدخول"]').click(); await p.waitForTimeout(600);
    await p.getByPlaceholder("البريد الإلكتروني").fill(USER.email);
    await p.getByPlaceholder("كلمة المرور").fill("correct horse battery");
    await p.getByRole("button", { name: "دخول", exact: true }).click(); await p.waitForTimeout(1500);
    await p.clock.fastForward(days * DAY);
    await tab(p, "الأدوات"); await tab(p, "اليوم"); // إعادة رسم بعد تقديم الساعة
    return s;
  };
  {
    const s = await loggedInAt(12); const p = s.page;
    await open(p, "التنبيهات"); await shot(p, "s3-notifications-day12");
    seen.A6_trial_reminder = /باقي يومين على انتهاء تجربتك المجانية/.test(screens["s3-notifications-day12"]);
    errors.push(...s.errors); await s.ctx.close();
  }
  {
    const s = await loggedInAt(15); const p = s.page;
    /* KANAF-ORD-0050: «مساري» مفتوحة، وورقة الاشتراك تُفتح من بوابة مدفوعة: أداة «حلّها خطوة بخطوة». */
    await tab(p, "مساري"); await shot(p, "s3-path");
    seen.G_plan_notice = await has(p, '[data-testid="plus-notice"]');
    await tab(p, "الأدوات"); await clickText(p, "أدوات تنفس");
    await p.getByRole("button", { name: /عندي مشكلة|حلّها خطوة/ }).first().click(); await p.waitForTimeout(700);
    await shot(p, "s3-paywall");
    seen.A1_plans_list = await has(p, '[data-testid="paywall-plans"]');
    seen.A1_neutral_card = await has(p, '[data-testid="store-unavailable"]');
    seen.A3_paywall_invitation = /اشترك عشان تفتح سند/.test(screens["s3-paywall"]);
    if (seen.A1_plans_list) {
      await p.getByRole("button", { name: "الاشتراك", exact: true }).click(); await p.waitForTimeout(1500);
      seen.checkout_mode = await p.locator('[data-testid="checkout-sheet"]').getAttribute("data-checkout-mode").catch(() => null);
      if (seen.checkout_mode === "hosted") {
        await p.locator('[data-testid="checkout-pay"]').click(); await p.waitForTimeout(1200);
      } else if (await has(p, '[data-testid="checkout-sheet"]')) {
        await p.getByLabel("الاسم على البطاقة").fill("SARA TEST");
        await p.getByLabel("رقم البطاقة").fill("4111 1111 1111 1111");
        await p.getByLabel("تاريخ الانتهاء").fill("12/30");
        await p.getByLabel("رمز الأمان").fill("123");
        await p.locator('[data-testid="checkout-pay"]').click(); await p.waitForTimeout(1200);
      }
    }
    seen.A2_create_invoice = calls.some((c) => c.method === "POST" && c.url.endsWith("/api/payments/create-invoice"));
    seen.A12_gateway_navigation = seen.checkout_mode === "hosted"
      ? calls.some((c) => c.nav && c.url.startsWith(HOSTED_GATEWAY))
      : calls.some((c) => c.method === "POST" && c.url.startsWith(GATEWAY));
    errors.push(...s.errors); await s.ctx.close();
  }
  {
    const s = await loggedInAt(15); const p = s.page;
    // مع أسبوع متابعة كامل تصير بطاقة البيت «بوصلة أسبوعك جاهزة» وزرها «استكشف أسبوعك».
    if (!(await clickText(p, "استكشف أسبوعك"))) await clickText(p, "بوصلة تنفس");
    await shot(p, "s3-compass");
    seen.A11_compass_upsell = await has(p, '[data-testid="compass-plus-upsell"]');
    errors.push(...s.errors); await s.ctx.close();
  }

  /* S4: مشترك، باقته تنتهي بعد يومين، وله فاتورة */
  {
    const now = Date.now();
    const s = await newSession(browser, mode, { signedIn: true, subscriber: true, now }, calls);
    const p = s.page;
    await p.goto(APP); await p.waitForTimeout(2500);
    await open(p, "التنبيهات"); await shot(p, "s4-notifications");
    seen.A6_renew_wording = /جدّدها/.test(screens["s4-notifications"]);
    seen.A6_subscriber_notice_neutral = /باقي يومين على انتهاء اشتراكك/.test(screens["s4-notifications"]) && !seen.A6_renew_wording;
    await p.goto(APP); await p.waitForTimeout(2000);
    await open(p, "الملف الشخصي والإعدادات"); await shot(p, "s4-profile");
    seen.A8_price_shown = /29\.00 ريال/.test(screens["s4-profile"]);
    seen.A8_subscriber_readonly = (await has(p, '[data-testid="profile-subscription"]')) && /شهري/.test(screens["s4-profile"]);
    seen.A9_invoices_section = await has(p, '[data-testid="invoices"]');
    seen.A4_change_plan_button = /تغيير الباقة/.test(screens["s4-profile"]);
    if (seen.A4_change_plan_button) {
      await clickText(p, "تغيير الباقة"); await shot(p, "s4-change-plan");
      seen.A4_renew_screen = /تجديد الباقة/.test(screens["s4-change-plan"]);
    } else seen.A4_renew_screen = false;
    /* F4: حذف الحساب */
    await p.goto(APP); await p.waitForTimeout(2000);
    await open(p, "الملف الشخصي والإعدادات");
    await clickText(p, "حذف الحساب");
    await p.getByPlaceholder("كلمة المرور").fill("correct horse battery");
    await p.getByRole("button", { name: "تأكيد طلب الحذف" }).click(); await p.waitForTimeout(1500);
    await shot(p, "s4-after-delete");
    seen.F4_delete_request = calls.some((c) => c.method === "POST" && c.url.endsWith("/api/me/account/delete"));
    errors.push(...s.errors); await s.ctx.close();
  }

  seen.A1_plans_request = calls.some((c) => c.url.endsWith("/api/payments/plans"));
  seen.A9_invoices_request = calls.some((c) => c.url.includes("/api/payments/invoices"));
  return { screens, calls, seen, errors };
}

/* ---------- الحكم ---------- */
const PURCHASE_WORDS = /ر\.س|ريال|اشترك|الباقات|الدفع|جدّد|تنفس\+|ميسر|شامل ضريبة/;
const PURCHASE_PATHS = ["/api/payments/plans", "/api/payments/create-invoice", "/api/payments/invoices", "/api/payments/subscription/reactivate"];

const browser = await chromium.launch();
const report = [];
let failed = 0;
for (const mode of MODES) {
  const r = await probe(browser, mode);
  const v = r.seen;
  const checks = [];
  const check = (id, ok, detail) => { checks.push({ id, ok: !!ok, detail }); if (!ok) failed++; };
  if (mode.expect === "web") {
    check("A1 قائمة الباقات وأسعارها تُعرض وتُجلب", v.A1_plans_list && v.A1_plans_request);
    check("A2 الاشتراك ينشئ فاتورة", v.A2_create_invoice);
    check("A3 دعوة الاشتراك في جدار المحتوى", v.A3_paywall_invitation);
    check("A4 شاشة تجديد الباقة للمشترك", v.A4_change_plan_button && v.A4_renew_screen);
    check("A5 شريط «شوف الباقات»", v.A5_promo);
    check("A6 لا تذكير تجربة (ORD-0050)، ودعوة التجديد للمشترك باقية", !v.A6_trial_reminder && v.A6_renew_wording);
    check("A7 رسالة سند تدعو إلى الاشتراك", v.A7_sanad_purchase);
    check("A8 زر «اشترك الآن» والسعر في الملف الشخصي", v.A8_subscribe_button && v.A8_price_shown);
    check("A9 الفواتير تُجلب وتُعرض", v.A9_invoices_section && v.A9_invoices_request);
    check("A10 التذييل يذكر الاشتراك والفواتير", v.A10_footer_purchase_words);
    check("A11 شارات تنفس+ وعرض البوصلة", v.A11_cbt_badge && v.A11_journey_badge && v.A11_compass_upsell);
    check("A12 الانتقال إلى بوابة الدفع", v.A12_gateway_navigation, `ورقة الدفع: ${v.checkout_mode || "embedded"}`);
    check("F4 حذف الحساب", v.F4_delete_request);
  } else {
    check("A1 لا قائمة باقات، والبطاقة المحايدة مكانها، ولا جلب للباقات", !v.A1_plans_list && v.A1_neutral_card && !v.A1_plans_request);
    check("A2 لا إنشاء فاتورة", !v.A2_create_invoice);
    check("A3 لا دعوة اشتراك", !v.A3_paywall_invitation);
    check("A4 لا «تغيير الباقة» ولا «تجديد الباقة»", !v.A4_change_plan_button && !v.A4_renew_screen);
    check("A5 لا شريط «شوف الباقات»", !v.A5_promo);
    check("A6 لا تذكير تجربة ولا «جدّدها»، ويبقى تنبيه الانتهاء محايداً", !v.A6_trial_reminder && !v.A6_renew_wording && v.A6_subscriber_notice_neutral);
    check("A7 رسالة سند المحايدة (B2)", !v.A7_sanad_purchase && v.A7_sanad_neutral);
    check("A8 لا قسم اشتراك لغير المشترك (B3)، والمشترك يرى باقته بلا سعر (B4)", !v.A8_subscribe_button && !v.A8_section_for_non_subscriber && !v.A8_price_shown && v.A8_subscriber_readonly);
    check("A9 لا فواتير ولا جلبها", !v.A9_invoices_section && !v.A9_invoices_section_s2 && !v.A9_invoices_request);
    check("A10 التذييل يذكر حذف الحساب وحده", !v.A10_footer_purchase_words && v.A10_footer_neutral);
    check("A11 لا شارات تنفس+ ولا عرض البوصلة", !v.A11_cbt_badge && !v.A11_journey_badge && !v.A11_compass_upsell);
    check("A12 لا انتقال إلى بوابة الدفع", !v.A12_gateway_navigation);
    const offending = Object.entries(r.screens).filter(([, t]) => PURCHASE_WORDS.test(t)).map(([n, t]) => `${n}: «${t.match(PURCHASE_WORDS)[0]}»`);
    check("F2 لا كلمة شراء ولا سعر في أي شاشة", offending.length === 0, offending.join(" · "));
    const bad = r.calls.filter((c) => PURCHASE_PATHS.some((p) => c.url.endsWith(p)) || c.url.startsWith("https://api.moyasar.com") || c.url.startsWith("https://checkout.moyasar.com"));
    check("F3 لا طلب شراء ولا انتقال إلى البوابة", bad.length === 0, bad.map((c) => `${c.method} ${c.url}`).join(" · "));
    check("F4 حذف الحساب", v.F4_delete_request);
  }
  /* KANAF-ORD-0023 ملحق §4: الشاشتان تُفتحان (ومنها وضع المتجر)، ولا سعر ولا دعوة شراء فيهما. */
  check("L1 شاشتا الخصوصية والشروط تُفتحان بلا حساب وتعرضان النصّ", v.L1_privacy_state === "text" && v.L1_terms_state === "text", `${v.L1_privacy_state}/${v.L1_terms_state}`);
  const legalBad = ["legal-privacy", "legal-terms"].filter((n) => PURCHASE_WORDS.test(r.screens[n] || "")).map((n) => `${n}: «${r.screens[n].match(PURCHASE_WORDS)[0]}»`);
  check("L2 لا سعر ولا دعوة شراء في الشاشتين", legalBad.length === 0 && !!r.screens["legal-privacy"], legalBad.join(" · "));
  check("لا أخطاء صفحة", r.errors.length === 0, r.errors.join(" · "));
  report.push({ mode: mode.id, expect: mode.expect, checks, seen: v, screens: Object.keys(r.screens) });
  fs.writeFileSync(path.join(OUT, `${mode.id}--screens.json`), JSON.stringify(r.screens, null, 1));
  fs.writeFileSync(path.join(OUT, `${mode.id}--requests.json`), JSON.stringify(r.calls, null, 1));
  console.log(`\n== ${mode.id} (المتوقع: ${mode.expect === "web" ? "وضع الويب" : "وضع المتجر"})`);
  for (const c of checks) console.log(`${c.ok ? "PASS" : "FAIL"}  ${c.id}${c.detail ? "  — " + c.detail : ""}`);
}
await browser.close();
server.close();
fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(report, null, 1));
const total = report.reduce((n, r) => n + r.checks.length, 0);
console.log(`\n${total - failed}/${total} فحصاً ناجحاً في ${MODES.length} حالة إشارة. الأدلة: ${OUT}`);
process.exit(failed ? 1 : 0);
