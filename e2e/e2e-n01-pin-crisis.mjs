/* E2E — KANAF-ORD-0003 N-01: شاشة قفل PIN فيها مدخل الأزمة. اللوحة تفتح بلا رمز وبالمحتوى العام وحده
   (أرقام الطوارئ)، لا جهة اتصال محفوظة ولا طلب بيانات خاصة ولا تنقّل لشاشة أخرى، والإغلاق يعيد للقفل،
   والرمز ما زال يعمل، وتعمل بلا شبكة، وفشل إشارة الإحصاء لا يعطّلها.
   fixture: جهة اتصال اصطناعية في دائرة الدعم عبر المسار العادي للمستخدم نفسه. */
import { launch, newPage, login, API, blocked, finish } from "./lib.mjs";
const R = []; const ok = (l, c, x = "") => { R.push([l, !!c, x]); console.log(`${c ? "PASS" : "FAIL"}  ${l}${!c && x ? "  (" + x + ")" : ""}`); };
const OUT = process.argv[2] || "./out";
const SECRET_NAME = "جهة-اختبار-سرية-N01";
const b = await launch();
let page = null;
/* زر القفل في الرأس بأيقونته (موجود في c4182fe أيضاً، فيصل الضابط السلبي إلى N1 لا يتوقف قبله) */
const lockBtn = () => page.locator("button:has(svg.lucide-key-round)").first();
try {
  const np = await newPage(b); page = np.page; const ctx = np.ctx;
  await login(page, "user");
  const added = await page.evaluate(async ([api, name]) => {
    const t = JSON.parse(localStorage.getItem("kanaf.auth.v1"));
    const r = await fetch(`${api}/api/me/support-contacts`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${t.accessToken}` }, body: JSON.stringify({ name, phone: "0500000001", relationship: "صديق" }) });
    return r.status;
  }, [API, SECRET_NAME]);
  ok("F0 fixture: a saved support-circle contact exists for this account", added === 201 || added === 200, String(added));
  await page.reload(); await page.waitForTimeout(2500);
  /* تفعيل PIN ثم القفل */
  await page.getByRole("button", { name: "الملف الشخصي والإعدادات" }).click(); await page.waitForTimeout(800);
  await page.getByPlaceholder("4 أرقام").fill("1357");
  await page.getByRole("button", { name: "تفعيل", exact: true }).click();
  await lockBtn().waitFor({ timeout: 10000 });
  /* شاشة الملف طبقة تغطي الرأس؛ زر الرجوع فيها أول زر (أيقونة بلا اسم) */
  await page.locator("div.fixed.inset-0", { has: page.getByRole("heading", { name: "الملف الشخصي والإعدادات" }) }).locator("button").first().click();
  await page.getByRole("heading", { name: "الملف الشخصي والإعدادات" }).waitFor({ state: "detached", timeout: 10000 });
  ok("A1 the lock button has an accessible name", (await lockBtn().getAttribute("aria-label")) === "قفل الخصوصية");
  await lockBtn().click(); await page.waitForTimeout(500);
  ok("L0 the app is locked (PIN screen)", await page.getByText("أدخل رمز الخصوصية").isVisible());
  const entry = page.getByTestId("pin-crisis-open");
  ok("N1 the crisis entry is visible on the lock screen", await entry.isVisible());

  /* كل طلب بعد هذه اللحظة يُسجَّل */
  const reqs = [];
  page.on("request", (rq) => reqs.push({ url: rq.url(), method: rq.method(), auth: !!rq.headers()["authorization"] }));
  await entry.click(); await page.waitForTimeout(600);
  ok("N2 the crisis panel opens without entering the PIN", await page.getByText("خلّنا نفهم وضعك أكثر").isVisible());
  await page.getByRole("button", { name: "نعم، أحتاج مساعدة فورية" }).click(); await page.waitForTimeout(300);
  const imm = await page.locator("body").innerText();
  ok("N3 public emergency numbers are shown (920033360, 997, 999)", ["920033360", "997", "999"].every((n) => imm.includes(n)));
  ok("N3b each number is a tel: link", (await page.locator('a[href="tel:997"]').count()) === 1 && (await page.locator('a[href="tel:920033360"]').count()) === 1);
  await page.getByRole("button", { name: "رجوع" }).first().click(); await page.waitForTimeout(200);
  await page.getByRole("button", { name: /لا، بس حاب/ }).click(); await page.waitForTimeout(300);
  const later = await page.locator("body").innerText();
  ok("N4 the saved support-circle contact is NOT shown from the lock screen", !later.includes(SECRET_NAME) && !later.includes("دائرة دعمك"));
  ok("N6 no path to any other screen (no safety-plan or breathing buttons)", !later.includes("شوف خطة أمانك الشخصية") && !later.includes("روح لتمرين التنفس الآن"));
  const privateReqs = reqs.filter((r) => !/\/api\/crisis-signal$/.test(new URL(r.url).pathname) && !/fonts\.(googleapis|gstatic)\.com/.test(r.url));
  ok("N5 opening the panel made no request for private data (only the anonymous crisis signal)", privateReqs.length === 0, JSON.stringify(privateReqs.slice(0, 5)));
  const sig = reqs.filter((r) => /\/api\/crisis-signal$/.test(r.url));
  ok("N5b the crisis signal is anonymous (no Authorization header)", sig.length >= 1 && sig.every((r) => !r.auth), JSON.stringify(sig));
  await page.getByRole("button", { name: "إغلاق" }).last().click(); await page.waitForTimeout(300);
  ok("N7 closing returns to the lock screen", await page.getByText("أدخل رمز الخصوصية").isVisible() && !(await page.getByText("خلّنا نفهم وضعك أكثر").isVisible()));
  /* الرمز */
  await page.locator('input[type=password]').fill("0000"); await page.getByRole("button", { name: "فتح", exact: true }).click(); await page.waitForTimeout(300);
  ok("N8 a wrong PIN is still refused", await page.getByText("أدخل رمز الخصوصية").isVisible());
  await page.locator('input[type=password]').fill("1357"); await page.getByRole("button", { name: "فتح", exact: true }).click(); await page.waitForTimeout(800);
  ok("N9 the correct PIN still unlocks", !(await page.getByText("أدخل رمز الخصوصية").isVisible().catch(() => false)) && await lockBtn().isVisible());
  /* KANAF-ORD-0053: القفل لا يزول بإعادة تحميل الصفحة، والرمز لا يُحفظ نصًّا */
  { await page.reload(); await page.waitForTimeout(1500);
    ok("N9b the lock survives a page reload", await page.getByText("أدخل رمز الخصوصية").isVisible().catch(() => false));
    ok("N9c the PIN is not stored in clear text", !(await page.evaluate(() => JSON.stringify(localStorage))).includes("1357"));
    await page.locator("input[type=password]").fill("1357"); await page.getByRole("button", { name: "فتح", exact: true }).click(); await page.waitForTimeout(800); }
  /* ضابط إيجابي لـ N4: بعد الفتح، لوحة الأزمة العادية تعرض جهة الاتصال المحفوظة — فغيابها من شاشة القفل مقصود لا عطب */
  await page.getByRole("button", { name: "أحتاج مساعدة عاجلة" }).first().click(); await page.waitForTimeout(400);
  await page.getByRole("button", { name: /لا، بس حاب/ }).click(); await page.waitForTimeout(300);
  ok("N4c control: the unlocked crisis panel does show the saved contact", (await page.locator("body").innerText()).includes(SECRET_NAME));
  await page.getByRole("button", { name: "إغلاق" }).last().click(); await page.waitForTimeout(300);
  /* بلا شبكة + فشل الإشارة */
  await lockBtn().click(); await page.waitForTimeout(300);
  await ctx.setOffline(true);
  await page.getByTestId("pin-crisis-open").click(); await page.waitForTimeout(400);
  await page.getByRole("button", { name: "نعم، أحتاج مساعدة فورية" }).click(); await page.waitForTimeout(200);
  ok("N10 works with the network cut (panel and numbers shown offline)", (await page.locator("body").innerText()).includes("997"));
  await ctx.setOffline(false);
  await page.getByRole("button", { name: "رجوع" }).first().click(); await page.getByRole("button", { name: "إغلاق" }).first().click(); await page.waitForTimeout(200);
  await page.route("**/api/crisis-signal", (route) => route.fulfill({ status: 500, body: "{}" }));
  await page.getByTestId("pin-crisis-open").click(); await page.waitForTimeout(400);
  ok("N11 a failing crisis-signal request does not block opening the panel", await page.getByText("خلّنا نفهم وضعك أكثر").isVisible());
  await page.screenshot({ path: `${OUT}-n01-panel.png` });
  await ctx.close();
} catch (e) {
  if (page) await page.screenshot({ path: `${OUT}-n01-stopped.png`, fullPage: true }).catch(() => {});
  ok("!! stopped: " + e.message.split("\n").slice(0, 3).join(" / "), false); }
ok("Z nothing left the machine except blocked font requests", [...new Set(blocked)].every((h) => h === "fonts.googleapis.com" || h === "fonts.gstatic.com"), JSON.stringify([...new Set(blocked)]));
await b.close();
finish(R);
