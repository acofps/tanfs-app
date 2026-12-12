/* E2E — R15-02 طلب الحذف · R15-03 التصدير · R15-10 إنهاء الاشتراك وإعادته (Chromium) */
import { launch, newPage, login, seed, API, blocked, finish } from "./lib.mjs";
import fs from "node:fs";
const R = []; const ok = (l, c, x = "") => { R.push([l, !!c, x]); console.log(`${c ? "PASS" : "FAIL"}  ${l}${!c && x ? "  (" + x + ")" : ""}`); };
const j = (r) => r.json();
async function apiLogin(who) { return j(await fetch(`${API}/api/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: seed[who].email, password: seed[who].password }) })); }
async function subscribe(who) {
  const s = await apiLogin(who);
  const inv = await j(await fetch(`${API}/api/payments/create-invoice`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${s.accessToken}` }, body: JSON.stringify({ planId: "monthly" }) }));
  const pid = "fake_pay_" + Math.random().toString(36).slice(2, 8);
  const evt = { id: "evt_" + pid, type: "payment_paid", secret_token: "guarded-test-webhook-secret", live: false,
    data: { id: pid, status: "paid", amount: 2900, currency: "SAR", invoice_id: null, source: { type: "creditcard", company: "mada", number: "XXXX4444" }, metadata: { kanaf_invoice_id: inv.invoiceId } } };
  return (await fetch(`${API}/api/payments/webhook`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(evt) })).status;
}
const openProfile = async (page) => {
  await page.getByRole("button", { name: "حسابي" }).click(); await page.waitForTimeout(400);
  await page.getByRole("button", { name: "الملف الشخصي والإعدادات" }).click(); await page.waitForTimeout(900);
};
const b = await launch();
try {
  /* ---------- R15-10 ---------- */
  ok("S0 setup: user2 subscribed via simulated webhook", (await subscribe("user2")) === 200);
  let { ctx, page } = await newPage(b);
  await login(page, "user2");
  await openProfile(page);
  await page.getByRole("button", { name: "إنهاء الاشتراك بنهاية المدة" }).click(); await page.waitForTimeout(300);
  const expl = await page.locator("body").innerText();
  /* KANAF-ORD-0038 §5-3: كان S1 يشترط «ما فيه خصم تلقائي» — نصّ صار كاذباً بالتجديد التلقائي وحُذف. يشترط الآن أن
     الشرح يميّز الإنهاء عن إيقاف التجديد التلقائي، ولا تجديد ولا خصم بعده، ولا استرداد. */
  ok("S1 cancel explanation: distinct from stopping auto-renewal, nothing renews or is charged after it, no refund",
    /غير «إيقاف التجديد التلقائي»/.test(expl) && /ما يتجدّد ولا يُخصم شي بعده/.test(expl) && /ما يرجّع مبلغ/.test(expl) && !/ما فيه خصم تلقائي/.test(expl));
  await page.getByRole("button", { name: "تأكيد الإنهاء" }).click(); await page.waitForTimeout(1500);
  let t = await page.locator("body").innerText();
  await page.screenshot({ path: `${process.argv[2]}-canceled.png`, fullPage: true });
  ok("S2 after confirming: status badge shows 'ينتهي بنهاية المدة' and 'ينتهي في'", /ينتهي بنهاية المدة/.test(t) && /ينتهي في/.test(t));
  await page.reload(); await page.waitForTimeout(2500); await openProfile(page);
  t = await page.locator("body").innerText();
  ok("S3 cancel state persists after reload (server is the source)", /ينتهي بنهاية المدة/.test(t) && /التراجع عن الإنهاء/.test(t));
  await page.getByRole("button", { name: "التراجع عن الإنهاء" }).click(); await page.waitForTimeout(1500);
  t = await page.locator("body").innerText();
  /* KANAF-ORD-0038 §5-4: بلا موافقة تجديد تلقائي سارية يُعرض «ينتهي في» لا «يتجدد في» (كان S4 يشترط «يتجدد في»). */
  ok("S4 reactivate returns to active; with no auto-renew consent the date reads 'ينتهي في', not 'يتجدد في'",
    /نشط/.test(t) && /ينتهي في/.test(t) && !/يتجدد في/.test(t) && !/التراجع عن الإنهاء/.test(t));
  await ctx.close();

  /* ---------- R15-03 ---------- */
  ({ ctx, page } = await newPage(b));
  await login(page, "user");
  await page.locator("textarea").first().fill("ملاحظة-تصدير-E2E");
  await page.getByRole("button", { name: "حفظ اليوم" }).click(); await page.waitForTimeout(1200);
  await openProfile(page);
  /* ORD-0035/2: the button is hidden from the UI only. X0 proves it is gone
     (and that its neighbours stay); X1–X3 keep proving the server export that
     remains for manual copy requests, by calling /api/me/export directly. */
  await page.screenshot({ path: `${process.argv[2]}-profile-no-export.png`, fullPage: true });
  t = await page.locator("body").innerText();
  ok("X0 «تنزيل نسخة من بياناتي» is absent from the profile; «حذف الحساب» is still there",
    await page.getByRole("button", { name: "تنزيل نسخة من بياناتي" }).count() === 0 && !t.includes("تنزيل نسخة من بياناتي")
    && await page.getByRole("button", { name: "حذف الحساب" }).count() === 1);
  const xs = await apiLogin("user");
  const exp = (password) => fetch(`${API}/api/me/export`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${xs.accessToken}` }, body: JSON.stringify({ password }) });
  const bad = await exp("wrong-password-1");
  ok("X1 wrong password → server refuses (invalid_password), no file", bad.status !== 200 && (await bad.json()).error === "invalid_password");
  const good = await exp(seed.user.password);
  const data = good.status === 200 ? await good.json() : {};
  ok("X2 server export (kept for manual requests) is the user's own data incl. today's note", data.format === "kanaf-user-export" && JSON.stringify(data).includes("ملاحظة-تصدير-E2E") && data.sections?.profile?.[0]?.email === seed.user.email);
  ok("X3 export contains no other user's email", good.status === 200 && !JSON.stringify(data).includes(seed.user2.email));

  /* ---------- R15-02 ---------- */
  await page.getByRole("button", { name: "حذف الحساب" }).click(); await page.waitForTimeout(300);
  t = await page.locator("body").innerText();
  ok("D1 honest text: locks now, final deletion per retention policy, no refund", /يُقفل فوراً/.test(t) && /سياسة الحذف والاحتفاظ/.test(t) && /ما يرجّع مبلغ/.test(t) && !/بدون رجعة/.test(t));
  const pw = page.locator('input[type=password]').last();
  await pw.fill("wrong-password-1");
  await page.getByRole("button", { name: "تأكيد طلب الحذف" }).click(); await page.waitForTimeout(1200);
  ok("D2 wrong password → message and still logged in", await page.getByText("كلمة المرور غير صحيحة.").count() >= 1);
  const tokensBefore = await page.evaluate(() => localStorage.getItem("kanaf.auth.v1"));
  await pw.fill(seed.user.password);
  await page.getByRole("button", { name: "تأكيد طلب الحذف" }).click(); await page.waitForTimeout(2000);
  const tokensAfter = await page.evaluate(() => localStorage.getItem("kanaf.auth.v1"));
  ok("D3 after the request the browser holds no tokens", !!tokensBefore && tokensAfter === null);
  const old = JSON.parse(tokensBefore);
  const rr = await fetch(`${API}/api/auth/refresh`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ refreshToken: old.refreshToken }) });
  ok("D4 the old refresh token is dead on the server (not only in the browser)", rr.status === 401);
  const lg = await fetch(`${API}/api/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: seed.user.email, password: seed.user.password }) });
  ok("D5 logging in again is refused", lg.status === 401);
  await page.screenshot({ path: `${process.argv[2]}-after-delete.png` });
  await ctx.close();
} catch (e) { ok("!! stopped: " + e.message.split("\n")[0], false); }
ok("Z nothing left the machine except font requests", [...new Set(blocked)].every((h) => /fonts\.(googleapis|gstatic)\.com/.test(h)), JSON.stringify([...new Set(blocked)]));
await b.close();
finish(R);
