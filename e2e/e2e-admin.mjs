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
const sidebar = (page) => page.$$eval("aside nav button", (els) => els.map((e) => e.innerText.trim()));

const b = await launch();
try {
  ok("S0 setup: two paying users via simulated webhook", (await subscribe("user")) === 200 && (await subscribe("user2")) === 200);

  /* ================= المالك ================= */
  let o = await adminLogin(b, "owner");
  {
    // M1: صفحة الرسائل تقول «أحدث 100 رسالة» — الطلب يجب أن يطلب 100 (كان يأخذ افتراض الخادم 50)
    const reqP = o.page.waitForRequest((r) => /\/admin\/messages(\?|$)/.test(r.url()), { timeout: 8000 }).catch(() => null);
    await o.page.locator("aside nav button", { hasText: "الرسائل" }).first().click();
    const mr = await reqP;
    ok("M1 messages page requests the 100 it promises (pageSize=100)", Boolean(mr) && new URL(mr.url()).searchParams.get("pageSize") === "100", mr ? mr.url() : "no request");
  }
  ok("O1 owner sidebar shows «المالية»", (await sidebar(o.page)).includes("المالية"));
  await o.page.getByRole("button", { name: "المالية" }).click(); await o.page.waitForTimeout(1200);
  let txt = await o.page.locator("main").innerText();
  ok("O2 KPIs tab renders server numbers (active subscriptions ≥ 2)", /اشتراكات فعّالة الآن/.test(txt) && /\b2\b/.test(txt));
  await o.page.getByRole("button", { name: "المدفوعات", exact: true }).click(); await o.page.waitForTimeout(1200);
  txt = await o.page.locator("main").innerText();
  ok("O3 payments list shows both users' payments", txt.includes(seed.user.email) && txt.includes(seed.user2.email));
  /* استرداد جزئي 10 ريال لدفعة user2 */
  const row = o.page.locator("tr", { hasText: seed.user2.email });
  await row.getByRole("button", { name: /استرداد/ }).click(); await o.page.waitForTimeout(500);
  const modal = o.page.locator("div").filter({ hasText: "استرداد مبلغ" }).last();
  await o.page.locator('input[type=number]').fill("10");
  const inputs = o.page.locator("input:not([type=number]):not([type=checkbox]):not([type=date])");
  await inputs.last().fill("اختبار استرداد جزئي من الواجهة");
  await o.page.locator('input[type=checkbox]').last().check();
  const exec = o.page.getByRole("button", { name: "تنفيذ الاسترداد" });
  await Promise.all([exec.click(), exec.click({ timeout: 2000 }).catch(() => {})]);   // نقرة مزدوجة
  await o.page.waitForTimeout(2500);
  const refunds = await api(o.page, "GET", "/admin/billing/refunds");
  ok("O4 partial refund executed once despite a double click", refunds.status === 200 && refunds.body.total === 1 && Number(refunds.body.refunds[0].amount) === 10, JSON.stringify(refunds.body.refunds?.map((r) => r.amount)));
  ok("O5 refund issued an official credit note", /^CN-KANAF-\d{6}$/.test(refunds.body.refunds?.[0]?.credit_note_number || ""), refunds.body.refunds?.[0]?.credit_note_number);
  txt = await o.page.locator("main").innerText();
  ok("O6 payments row now shows the refunded amount", /10\.00/.test(txt));
  await o.page.getByRole("button", { name: "الاستردادات", exact: true }).click(); await o.page.waitForTimeout(1000);
  ok("O7 refunds tab lists it with its credit note", /CN-KANAF-/.test(await o.page.locator("main").innerText()));
  await o.page.getByRole("button", { name: "أحداث الدفع", exact: true }).click(); await o.page.waitForTimeout(1000);
  await o.page.getByRole("button", { name: /الحمولة/ }).first().click(); await o.page.waitForTimeout(1000);
  const pre = await o.page.locator("pre").innerText();
  ok("O8 owner can inspect a payload; it never contains the webhook secret", pre.includes("payment_paid") || pre.includes("paid") ? !/secret_token|guarded-test-webhook-secret/.test(pre) : false, pre.slice(0, 80));
  await o.page.keyboard.press("Escape"); await o.page.waitForTimeout(300);
  await o.page.getByRole("button", { name: /إعادة/ }).first().click(); await o.page.waitForTimeout(400);
  await o.page.locator("textarea").last().fill("اختبار إعادة المعالجة");
  await o.page.getByRole("button", { name: "إعادة المعالجة" }).click(); await o.page.waitForTimeout(1500);
  const pays = await api(o.page, "GET", "/admin/billing/payments");
  ok("O9 replay is idempotent: still exactly 2 payments", pays.body.total === 2, String(pays.body.total));
  await o.page.getByRole("button", { name: "تكامل البيانات", exact: true }).click(); await o.page.waitForTimeout(1200);
  ok("O10 integrity report renders its checks", /الفحص/.test(await o.page.locator("main").innerText()));

  /* R15-21 مسح رقم واتساب من الإعدادات */
  await api(o.page, "PUT", "/admin/app-settings/whatsapp_number", { value: "966500000000", reason: "تهيئة" });
  await api(o.page, "PUT", "/admin/app-settings/whatsapp_enabled", { value: true, reason: "تهيئة" });
  await o.page.getByRole("button", { name: "الإعدادات" }).click(); await o.page.waitForTimeout(1200);
  const waRow = o.page.locator("tr", { hasText: "رقم واتساب الرسمي" });
  await waRow.getByRole("button", { name: "تعديل" }).click(); await o.page.waitForTimeout(600);
  await o.page.locator("textarea").last().fill("إيقاف واتساب مؤقتاً");
  await o.page.getByRole("button", { name: "مسح الرقم" }).click(); await o.page.waitForTimeout(1500);
  const si = await (await fetch(`${ADM}/api/support-info`)).json();
  ok("W1 clearing the number from the Settings UI hides the app button (no broken link)", si.whatsapp?.enabled === false && si.whatsapp?.url === null, JSON.stringify(si.whatsapp));

  /* F-EXTRA-ADM-PLANS-TOGGLE: إيقاف باقة يطلب سبباً ثم ينجح فعلاً (كان 400 دائماً) */
  await o.page.getByRole("button", { name: "الباقات" }).click(); await o.page.waitForTimeout(1200);
  const before = (await api(o.page, "GET", "/admin/plans")).body.plans || [];
  const target = before.find((p) => p.is_active);
  const prow = o.page.locator("tr", { hasText: target.plan_key });
  await prow.getByRole("button", { name: /إيقاف/ }).click(); await o.page.waitForTimeout(500);
  const promptShown = await o.page.getByText("السبب", { exact: true }).isVisible().catch(() => false);
  await o.page.locator("textarea").last().fill("اختبار E2E لإيقاف الباقة");
  await o.page.getByRole("button", { name: "إيقاف", exact: true }).last().click(); await o.page.waitForTimeout(1500);
  const mid = ((await api(o.page, "GET", "/admin/plans")).body.plans || []).find((p) => p.id === target.id);
  ok("P1 plan toggle asks for a reason and really deactivates the plan", promptShown && mid && mid.is_active === false, JSON.stringify({ promptShown, active: mid?.is_active }));
  await prow.getByRole("button", { name: /تفعيل/ }).click(); await o.page.waitForTimeout(500);
  await o.page.locator("textarea").last().fill("إعادة التفعيل بعد الاختبار");
  await o.page.getByRole("button", { name: "تفعيل", exact: true }).last().click(); await o.page.waitForTimeout(1500);
  const after = ((await api(o.page, "GET", "/admin/plans")).body.plans || []).find((p) => p.id === target.id);
  const log = await api(o.page, "GET", "/admin/audit-log");
  ok("P2 re-activation works and both actions are in the audit log with their reasons", after?.is_active === true && JSON.stringify(log.body).includes("اختبار E2E لإيقاف الباقة"), String(after?.is_active));

  /* F-EXTRA-ADM-PLANS-EDIT: تعديل الباقة يطلب سبباً ثم يُحفظ فعلاً (كان 400 دائماً). اسم فقط، لا سعر. */
  const prow2 = o.page.locator("tr", { hasText: target.plan_key });
  await prow2.getByRole("button", { name: /تعديل/ }).click(); await o.page.waitForTimeout(600);
  const nameInput = o.page.locator("xpath=//label[normalize-space()='الاسم']/following-sibling::input[1]").first();
  const origName = await nameInput.inputValue().catch(() => target.name);
  await nameInput.fill(origName + " ✎");
  await o.page.getByRole("button", { name: "حفظ" }).last().click(); await o.page.waitForTimeout(800);
  const refusedLocally = await o.page.getByText("سبب التغيير مطلوب").isVisible().catch(() => false);
  await o.page.locator("xpath=//label[normalize-space()='سبب التغيير']/following-sibling::input[1]").first().fill("اختبار E2E لتعديل اسم الباقة");
  await o.page.getByRole("button", { name: "حفظ" }).last().click(); await o.page.waitForTimeout(1500);
  const edited = ((await api(o.page, "GET", "/admin/plans")).body.plans || []).find((p) => p.id === target.id);
  ok("P3 plan editor requires a reason, then the edit is saved (no 400)", refusedLocally && edited?.name === origName + " ✎" && Number(edited.price_sar) === Number(target.price_sar), JSON.stringify({ refusedLocally, name: edited?.name }));
  const noReason = await api(o.page, "PATCH", `/admin/plans/${target.id}`, { name: origName });
  ok("P4 root cause: a plan edit without a reason (what the old editor sent) is refused 400 reason_required", noReason.status === 400 && noReason.body.error === "reason_required", JSON.stringify(noReason));
  await api(o.page, "PATCH", `/admin/plans/${target.id}`, { name: origName, reason: "إعادة الاسم بعد الاختبار" });

  /* R15-22 سجل الإجراءات */
  await o.page.getByRole("button", { name: "سجل الإجراءات" }).click(); await o.page.waitForTimeout(1500);
  const rowsTxt = await o.page.locator("main").innerText();
  ok("A1 audit log shows the refund and the setting change", /استرداد|payment_refund/.test(rowsTxt) && /app_setting|إعداد/.test(rowsTxt));
  const expanders = o.page.locator("main tbody tr");
  for (let i = 0; i < Math.min(await expanders.count(), 8); i++) await expanders.nth(i).click().catch(() => {});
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
      await a.page.getByRole("button", { name: "المالية" }).click(); await a.page.waitForTimeout(1000);
      const tabsShown = await a.page.$$eval("main button", (els) => els.map((e) => e.innerText.trim()));
      ok(`R ${who}: «المدفوعات» tab ⇔ payments:view`, tabsShown.includes("المدفوعات") === a.can("payments:view"));
      ok(`R ${who}: «أحداث الدفع» tab ⇔ webhooks:view`, tabsShown.includes("أحداث الدفع") === a.can("webhooks:view"));
      if (a.can("payments:view")) {
        await a.page.getByRole("button", { name: "المدفوعات", exact: true }).click(); await a.page.waitForTimeout(1000);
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
