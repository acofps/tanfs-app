/* E2E — لوحة الإدارة: الشاشات المالية لكل دور (R15-09)، مسح رقم واتساب
   من الإعدادات (R15-21)، فرق سجل الإجراءات بلا ضجيج الطوابع (R15-22).
   Chromium على الخادم المحلي KANAF_E2E_API (اللوحة تُخدَم من الخادم المحلي على
   قاعدة معزولة). لكل دور: ما تعرضه الواجهة يطابق صلاحياته من /admin/auth/me،
   والإجراء الممنوع يُرفض من الخادم مباشرة (403) لا بإخفاء الزر وحده. */
import { launch, newPage, seed, ADM, blocked, finish } from "./lib.mjs";
const R = []; const ok = (l, c, x = "") => { R.push([l, !!c, x]); console.log(`${c ? "PASS" : "FAIL"}  ${l}${!c && x ? "  (" + x + ")" : ""}`); };
const j = async (r) => { try { return await r.json(); } catch { return {}; } };

async function subscribe(who) {
  const s = await j(await fetch(`${ADM}/api/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: seed[who].email, password: seed[who].password }) }));
  const inv = await j(await fetch(`${ADM}/api/payments/create-invoice`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${s.accessToken}` }, body: JSON.stringify({ planId: "monthly" }) }));
  const pid = "fake_pay_" + Math.random().toString(36).slice(2, 8);
  const evt = { id: "evt_" + pid, type: "payment_paid", secret_token: "guarded-test-webhook-secret", live: false,
    data: { id: pid, status: "paid", amount: 2900, currency: "SAR", invoice_id: null, source: { type: "creditcard", company: "mada", number: "XXXX4444" }, metadata: { kanaf_invoice_id: inv.invoiceId } } };
  return (await fetch(`${ADM}/api/payments/webhook`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(evt) })).status;
}
async function adminLogin(browser, who) {
  const { ctx, page } = await newPage(browser, { width: 1366, height: 900 });
  await page.goto(ADM + "/"); await page.waitForTimeout(800);
  await page.fill('input[type=email]', seed[who].email);
  await page.fill('input[type=password]', seed[who].password);
  await page.getByRole("button", { name: "دخول" }).click();
  await page.waitForTimeout(1500);
  const me = await page.evaluate(async () => (await (await fetch("/admin/auth/me", { credentials: "include" })).json()).admin);
  return { ctx, page, me, can: (p) => (me?.permissions || []).includes(p) };
}
const api = (page, method, path, body) => page.evaluate(async ([m, p, b]) => {
  const r = await fetch(p, { method: m, credentials: "include", headers: { "Content-Type": "application/json" }, body: b ? JSON.stringify(b) : undefined });
  let d = {}; try { d = await r.json(); } catch {} return { status: r.status, body: d };
}, [method, path, body]);
const sidebar = (page) => page.$$eval("aside nav a", (els) => els.map((e) => e.innerText.trim()));
const nav = async (page, label) => { await page.locator("aside nav a", { hasText: label }).first().click(); await page.waitForTimeout(1200); };
const tabTo = async (page, label) => { await page.locator("main nav a", { hasText: label }).first().click(); await page.waitForTimeout(1200); };


const b = await launch();
try {
  ok("S0 setup: two paying users via simulated webhook", (await subscribe("user")) === 200 && (await subscribe("user2")) === 200);

  /* ================= المالك ================= */
  let o = await adminLogin(b, "owner");
  {
    // M1: عدّادات صفحة الرسائل من الخادم لا من الصفحة المحمّلة — KANAF-ORD-0053
    const resP = o.page.waitForResponse((r) => /\/admin\/messages(\?|$)/.test(r.url()), { timeout: 8000 }).catch(() => null);
    await nav(o.page, "الرسائل");
    const mr = await (await resP)?.json().catch(() => null);
    ok("M1 messages page gets its counters from the server", mr && ["all", "unread", "read", "replied"].every((k) => Number.isInteger(mr.counts?.[k])), JSON.stringify(mr?.counts));
  }
  ok("O1 owner sidebar shows «المالية»", (await sidebar(o.page)).includes("المالية"));
  await nav(o.page, "المالية");
  let txt = await o.page.locator("main").innerText();
  ok("O2 KPIs tab renders server numbers (active subscriptions ≥ 2)", /اشتراكات فعّالة الآن/.test(txt) && /\b2\b/.test(txt));
  await tabTo(o.page, "المدفوعات");
  txt = await o.page.locator("main").innerText();
  ok("O3 payments list shows both users' payments", txt.includes(seed.user.email) && txt.includes(seed.user2.email));
  /* استرداد جزئي 10 ريال لدفعة user2 */
  const row = o.page.locator("tr", { hasText: seed.user2.email });
  await row.getByRole("button", { name: /استرداد/ }).click(); await o.page.waitForTimeout(500);
  const modal = o.page.locator("div").filter({ hasText: "استرداد مبلغ" }).last();
  await o.page.locator('input[type=number]').fill("10");
  await o.page.locator('input[type=checkbox]').last().check();
  const exec = o.page.getByRole("button", { name: "تنفيذ الاسترداد" });
  await Promise.all([exec.click(), exec.click({ timeout: 2000 }).catch(() => {})]);   // نقرة مزدوجة
  await o.page.waitForTimeout(2500);
  const refunds = await api(o.page, "GET", "/admin/billing/refunds");
  ok("O4 partial refund executed once despite a double click", refunds.status === 200 && refunds.body.total === 1 && Number(refunds.body.refunds[0].amount) === 10, JSON.stringify(refunds.body.refunds?.map((r) => r.amount)));
  ok("O5 refund issued an official credit note", /^(TNFS-CN|CN-KANAF)-\d{6}$/.test(refunds.body.refunds?.[0]?.credit_note_number || ""), refunds.body.refunds?.[0]?.credit_note_number);
  txt = await o.page.locator("main").innerText();
  ok("O6 payments row now shows the refunded amount", /10\.00/.test(txt));
  await tabTo(o.page, "الاستردادات");
  ok("O7 refunds tab lists it with its credit note", /(TNFS-CN|CN-KANAF)-/.test(await o.page.locator("main").innerText()));
  await tabTo(o.page, "أحداث الدفع");
  await o.page.getByRole("button", { name: /البيانات/ }).first().click(); await o.page.waitForTimeout(1000);
  const pre = await o.page.locator("pre").innerText();
  ok("O8 owner can inspect a payload; it never contains the webhook secret", pre.includes("payment_paid") || pre.includes("paid") ? !/secret_token|guarded-test-webhook-secret/.test(pre) : false, pre.slice(0, 80));
  await o.page.goBack(); await o.page.waitForTimeout(1200);
  await o.page.locator("tbody").getByRole("button", { name: /إعادة المعالجة/ }).first().click(); await o.page.waitForTimeout(400);
  await o.page.getByRole("button", { name: "إعادة المعالجة" }).last().click(); await o.page.waitForTimeout(1500);
  const pays = await api(o.page, "GET", "/admin/billing/payments");
  ok("O9 replay is idempotent: still exactly 2 payments", pays.body.total === 2, String(pays.body.total));
  await tabTo(o.page, "سلامة البيانات");
  ok("O10 integrity report renders its checks", /الفحص/.test(await o.page.locator("main").innerText()));

  /* R15-21 مسح رقم واتساب من الإعدادات */
  await api(o.page, "PUT", "/admin/app-settings/whatsapp_number", { value: "966500000000", reason: "تهيئة" });
  await api(o.page, "PUT", "/admin/app-settings/whatsapp_enabled", { value: true, reason: "تهيئة" });
  await nav(o.page, "الإعدادات");
  await o.page.locator('[data-setting="whatsapp_number"]').getByRole("button", { name: "تعديل" }).click(); await o.page.waitForTimeout(600);
  await o.page.getByRole("button", { name: "مسح القيمة" }).click(); await o.page.waitForTimeout(1500);
  const si = await (await fetch(`${ADM}/api/support-info`)).json();
  ok("W1 clearing the number from the Settings UI hides the app button (no broken link)", si.whatsapp?.enabled === false && si.whatsapp?.url === null, JSON.stringify(si.whatsapp));

  /* الباقات: التأكيد بنقرة، والسبب تلقائي من الخادم (KANAF-ORD-0013، قرار المالك 1). */
  await nav(o.page, "الباقات");
  const before = (await api(o.page, "GET", "/admin/plans")).body.plans || [];
  const target = before.find((p) => p.is_active);
  const card = o.page.getByTestId("plan-card").filter({ has: o.page.getByRole("heading", { name: target.name, exact: false }) });
  await card.getByRole("button", { name: /إيقاف البيع/ }).click(); await o.page.waitForTimeout(500);
  const stillOn = ((await api(o.page, "GET", "/admin/plans")).body.plans || []).find((p) => p.id === target.id)?.is_active;
  await o.page.getByRole("button", { name: "إيقاف", exact: true }).last().click(); await o.page.waitForTimeout(1500);
  const mid = ((await api(o.page, "GET", "/admin/plans")).body.plans || []).find((p) => p.id === target.id);
  ok("P1 plan toggle asks for confirmation, then really deactivates the plan", stillOn === true && mid?.is_active === false, JSON.stringify({ stillOn, active: mid?.is_active }));
  await card.getByRole("button", { name: /عرض للبيع/ }).click(); await o.page.waitForTimeout(500);
  await o.page.getByRole("button", { name: "تفعيل", exact: true }).last().click(); await o.page.waitForTimeout(1500);
  const after = ((await api(o.page, "GET", "/admin/plans")).body.plans || []).find((p) => p.id === target.id);
  const log = JSON.stringify((await api(o.page, "GET", "/admin/audit-log")).body);
  ok("P2 re-activation works and both actions are in the audit log", after?.is_active === true && log.includes("plan_deactivated") && log.includes("plan_activated"), String(after?.is_active));
  await card.getByRole("button", { name: /تعديل/ }).click(); await o.page.waitForTimeout(600);
  const nameInput = o.page.locator("xpath=//label[normalize-space()='الاسم']/following-sibling::input[1]").first();
  await nameInput.fill(target.name + " ✎");
  await o.page.getByRole("button", { name: "حفظ" }).last().click(); await o.page.waitForTimeout(1500);
  const edited = ((await api(o.page, "GET", "/admin/plans")).body.plans || []).find((p) => p.id === target.id);
  ok("P3 the plan editor saves the name and leaves the price alone", edited?.name === target.name + " ✎" && Number(edited.price_sar) === Number(target.price_sar), JSON.stringify({ name: edited?.name }));
  await api(o.page, "PATCH", `/admin/plans/${target.id}`, { name: target.name });

  /* R15-22 سجل الإجراءات */
  await nav(o.page, "سجل الإجراءات");
  const rowsTxt = await o.page.locator("main").innerText();
  ok("A1 audit log shows the refund and the setting change", /استرداد|payment_refund/.test(rowsTxt) && /app_setting|إعداد/.test(rowsTxt));
  const expanders = o.page.locator("main tbody tr");
  const openers = expanders.getByRole("button", { name: "ما قبل وما بعد" });
  for (let i = 0; i < Math.min(await openers.count(), 8); i++) await openers.nth(i).click().catch(() => {});
  await o.page.waitForTimeout(500);
  ok("A2 diff view hides updated_at noise", !/updated_at:/.test(await o.page.locator("main").innerText()));
  await o.ctx.close();

  /* ================= الأدوار الأخرى ================= */
  for (const who of ["admin", "accountant", "support", "content"]) {
    const a = await adminLogin(b, who);
    const side = await sidebar(a.page);
    const finAny = ["subscriptions:view", "payments:view", "refunds:view", "reports:view_kpis", "reports:view_integrity", "webhooks:view"].some(a.can);
    ok(`R ${who}: «المالية» in sidebar ⇔ holds a finance permission`, side.includes("المالية") === finAny, `${side.includes("المالية")} vs ${finAny}`);
    if (finAny) {
      await nav(a.page, "المالية");
      const tabsShown = await a.page.$$eval("main nav a", (els) => els.map((e) => e.innerText.trim()));
      ok(`R ${who}: «المدفوعات» tab ⇔ payments:view`, tabsShown.includes("المدفوعات") === a.can("payments:view"));
      ok(`R ${who}: «أحداث الدفع» tab ⇔ webhooks:view`, tabsShown.includes("أحداث الدفع") === a.can("webhooks:view"));
      if (a.can("payments:view")) {
        await tabTo(a.page, "المدفوعات");
        const refundBtns = await a.page.locator("tbody").getByRole("button", { name: /استرداد/ }).count();
        ok(`R ${who}: refund button visible ⇔ payments:refund`, (refundBtns > 0) === a.can("payments:refund"), `${refundBtns} buttons, can=${a.can("payments:refund")}`);
      }
    }
    const pay = await api(a.page, "GET", "/admin/billing/payments");
    ok(`R ${who}: server answers payments list per permission (${a.can("payments:view") ? 200 : 403})`, pay.status === (a.can("payments:view") ? 200 : 403), String(pay.status));
    if (!a.can("payments:refund") && pay.status === 200) {
      const r = await api(a.page, "POST", `/admin/billing/payments/${pay.body.payments[0].id}/refund`, { reason: "محاولة دور غير مخوّل", amountSar: 1 });
      ok(`R ${who}: direct refund API call refused 403 (not just a hidden button)`, r.status === 403, String(r.status));
    }
    const ev = await api(a.page, "GET", "/admin/billing/webhook-events");
    ok(`R ${who}: webhook events per permission`, ev.status === (a.can("webhooks:view") ? 200 : 403), String(ev.status));
    await a.ctx.close();
  }
} catch (e) { ok("!! stopped: " + e.message.split("\n")[0], false); }
ok("Z nothing left the machine except font requests", [...new Set(blocked)].every((h) => /fonts\.(googleapis|gstatic)\.com/.test(h)), JSON.stringify([...new Set(blocked)]));
await b.close();
finish(R);
