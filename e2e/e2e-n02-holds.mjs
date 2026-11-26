/* E2E — KANAF-ORD-0003 N-02/ج: أحداث الدفع المحجوزة في لوحة الإدارة.
   حدث «مدفوع» بمبلغ لا يطابق الفاتورة (100 هللة لباقة 29 ر.س) عبر webhook الخادم المحلي ← لا تفعيل، ويظهر
   في تبويب «أحداث الدفع المحجوزة» بسببه والمتوقع والوارد. المالك: «إعادة الفحص» (يبقى محجوزاً) و«إغلاق»
   بسبب مكتوب؛ لا زر يجعل الدفعة مدفوعة. المحاسب: يرى القائمة بلا أزرار، والخادم يرفض إجراءه (403).
   مدير المحتوى: لا تبويب، والخادم يرفض القائمة (403). */
import { launch, newPage, seed, ADM, blocked, finish } from "./lib.mjs";
const R = []; const ok = (l, c, x = "") => { R.push([l, !!c, x]); console.log(`${c ? "PASS" : "FAIL"}  ${l}${!c && x ? "  (" + x + ")" : ""}`); };
const j = async (r) => { try { return await r.json(); } catch { return {}; } };
const post = (p, body, token) => fetch(`${ADM}${p}`, { method: "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });

async function adminLogin(browser, who) {
  const { ctx, page } = await newPage(browser, { width: 1366, height: 900 });
  await page.goto(ADM + "/"); await page.waitForTimeout(800);
  await page.fill('input[type=email]', seed[who].email);
  await page.fill('input[type=password]', seed[who].password);
  await page.getByRole("button", { name: "دخول" }).click();
  await page.waitForTimeout(1500);
  return { ctx, page };
}
const api = (page, method, path, body) => page.evaluate(async ([m, p, b]) => {
  const r = await fetch(p, { method: m, credentials: "include", headers: { "Content-Type": "application/json" }, body: b ? JSON.stringify(b) : undefined });
  let d = {}; try { d = await r.json(); } catch {} return { status: r.status, body: d };
}, [method, path, body]);
async function openHolds(page) {
  const fin = page.getByRole("button", { name: "المالية" });
  if (!(await fin.count())) return false;
  await fin.click(); await page.waitForTimeout(1000);
  const tab = page.getByRole("button", { name: "أحداث الدفع المحجوزة", exact: true });
  if (!(await tab.count())) return false;
  await tab.click(); await page.waitForTimeout(1200);
  return true;
}

const b = await launch();
try {
  /* fixture: فاتورة حقيقية عبر المسار العادي، ثم حدث بمبلغ خاطئ */
  const s = await j(await post("/api/auth/login", { email: seed.user.email, password: seed.user.password }));
  const inv = await j(await post("/api/payments/create-invoice", { planId: "monthly" }, s.accessToken));
  const pid = "fake_pay_n02_amt100_" + Math.random().toString(36).slice(2, 8);
  const w = await post("/api/payments/webhook", { id: "evt_" + pid, type: "payment_paid", secret_token: "guarded-test-webhook-secret", live: false,
    data: { id: pid, status: "paid", amount: 100, currency: "SAR", invoice_id: null, source: { type: "creditcard", company: "mada", number: "XXXX4444" }, metadata: { kanaf_invoice_id: inv.invoiceId } } });
  const wb = await j(w);
  ok("F0 a genuine-signature payment_paid of 100 halalas for a 29 SAR invoice: 200 (receipt) and held", w.status === 200 && wb.outcome === "held:amount_mismatch", JSON.stringify(wb));
  const sub = await j(await fetch(`${ADM}/api/payments/subscription`, { headers: { Authorization: `Bearer ${s.accessToken}` } }));
  ok("F1 the user is not entitled after the held event", sub.entitled === false, JSON.stringify(sub).slice(0, 120));

  /* ===== المالك ===== */
  const o = await adminLogin(b, "owner");
  ok("O1 owner opens «أحداث الدفع المحجوزة»", await openHolds(o.page));
  const row = o.page.getByTestId("hold-row").filter({ hasText: pid });
  const rowTxt = (await row.count()) ? await row.innerText() : "";
  ok("O2 the held event is listed with its reason, expected (2900) and received (100)", /المبلغ لا يطابق الفاتورة/.test(rowTxt) && /2900 هللة/.test(rowTxt) && /100 هللة/.test(rowTxt), rowTxt.replace(/\s+/g, " ").slice(0, 200));
  const rowButtons = (await row.locator("button").allInnerTexts()).map((t) => t.trim());
  ok("O3 only «إعادة الفحص» and «إغلاق» — no button that marks the payment paid", rowButtons.some((t) => /إعادة الفحص/.test(t)) && rowButtons.some((t) => /^إغلاق$/.test(t)) && !rowButtons.some((t) => /مدفوع|اعتبر|قبول|تفعيل/.test(t)), JSON.stringify(rowButtons));
  await row.getByRole("button", { name: /إعادة الفحص/ }).click(); await o.page.waitForTimeout(400);
  await o.page.getByRole("button", { name: "إعادة الفحص", exact: true }).last().click(); await o.page.waitForTimeout(400);
  ok("O4 recheck without a reason is refused in the dialog", /السبب مطلوب/.test(await o.page.locator("body").innerText()));
  await o.page.locator("textarea").last().fill("إعادة فحص من الواجهة");
  await o.page.getByRole("button", { name: "إعادة الفحص", exact: true }).last().click(); await o.page.waitForTimeout(1500);
  ok("O5 recheck reads the provider (which also reports 100 halalas) and goes through the same verifier: still held, still not entitled", /ما زال محجوزاً/.test(await o.page.locator("body").innerText()) && (await j(await fetch(`${ADM}/api/payments/subscription`, { headers: { Authorization: `Bearer ${s.accessToken}` } }))).entitled === false);

  /* ===== المحاسب ===== */
  const a = await adminLogin(b, "accountant");
  ok("A1 accountant (payments:view) sees the tab and the held event", await openHolds(a.page) && (await a.page.getByTestId("hold-row").filter({ hasText: pid }).count()) === 1);
  ok("A2 accountant sees no recheck/close buttons", (await a.page.getByTestId("hold-row").filter({ hasText: pid }).locator("button").count()) === 0);
  const hid = (await api(a.page, "GET", "/admin/billing/payment-holds")).body.holds?.find((h) => h.providerPaymentId === pid)?.id;
  const ar = await api(a.page, "POST", `/admin/billing/payment-holds/${hid}/dismiss`, { reason: "محاولة مباشرة" });
  ok("A3 the server refuses the accountant's direct dismiss (403)", ar.status === 403, String(ar.status));
  await a.ctx.close();

  /* ===== مدير المحتوى ===== */
  const c = await adminLogin(b, "content");
  ok("C1 content manager has no finance tab for holds", !(await openHolds(c.page)));
  ok("C2 the server refuses the content manager's direct list (403)", (await api(c.page, "GET", "/admin/billing/payment-holds")).status === 403);
  await c.ctx.close();

  /* ===== الإغلاق بلا أثر ===== */
  await row.getByRole("button", { name: /^إغلاق$/ }).click(); await o.page.waitForTimeout(400);
  await o.page.locator("textarea").last().fill("تحقق المالك لدى المزوّد: حدث تجريبي");
  await o.page.getByRole("button", { name: "إغلاق", exact: true }).last().click(); await o.page.waitForTimeout(1500);
  ok("O6 close without money effect removes it from the open list", (await o.page.getByTestId("hold-row").filter({ hasText: pid }).count()) === 0);
  const audit = await api(o.page, "GET", "/admin/audit-log?pageSize=50");
  const acts = JSON.stringify(audit.body).match(/payment_hold_(recheck|dismiss)/g) || [];
  ok("O7 recheck and close are in the audit log", acts.includes("payment_hold_recheck") && acts.includes("payment_hold_dismiss"), `${audit.status} ${[...new Set(acts)]}`);
  await o.page.screenshot({ path: `${process.argv[2] || "./out"}-n02-holds.png` });
  await o.ctx.close();
} catch (e) { ok("!! stopped: " + e.message.split("\n").slice(0, 3).join(" / "), false); }
ok("Z nothing left the machine except blocked font requests", [...new Set(blocked)].every((h) => h === "fonts.googleapis.com" || h === "fonts.gstatic.com"), JSON.stringify([...new Set(blocked)]));
await b.close();
finish(R);
