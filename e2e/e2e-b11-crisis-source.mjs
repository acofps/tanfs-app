/* E2E — KANAF-ORD-0002 B-11 (F-EXTRA-SCREENING): إشارة الأزمة المجهولة تحمل مصدرها الصحيح.
   PHQ-9 بند 9 > 0 → phq9_item9، وكلمة خطر في سند → chat_keyword (كانت manual_button).
   مسار الأمان يُفتح فوراً كما كان؛ لا هوية في الإشارة؛ لا تخزين إضافي للإجابات. */
import { launch, newPage, login, blocked, finish } from "./lib.mjs";
const R = []; const ok = (l, c, x = "") => { R.push([l, !!c, x]); console.log(`${c ? "PASS" : "FAIL"}  ${l}${!c && x ? "  (" + x + ")" : ""}`); };
const b = await launch();
try {
  const { ctx, page } = await newPage(b);
  const signals = [];
  page.on("request", (r) => { if (r.url().endsWith("/api/crisis-signal")) signals.push({ body: r.postDataJSON?.() || JSON.parse(r.postData() || "{}"), auth: r.headers()["authorization"] || null }); });
  await login(page, "user");
  /* PHQ-9: أول ثمانية «أبداً» والتاسع «عدة أيام» */
  await page.getByRole("button", { name: "الأدوات", exact: true }).first().click(); await page.waitForTimeout(400);
  await page.getByRole("button", { name: /الاستبيانات/ }).first().click(); await page.waitForTimeout(600);
  await page.getByRole("button", { name: /PHQ-9|الاكتئاب/ }).first().click(); await page.waitForTimeout(500);
  const opts = page.getByRole("button", { name: /^(أبداً|إطلاقاً|لا أبداً)$/ });
  const n0 = await opts.count();
  for (let i = 0; i < Math.min(8, n0); i++) await opts.nth(i).click();
  await page.getByRole("button", { name: /^(عدة أيام|بعض الأيام)$/ }).nth(8).click().catch(async () => {
    await page.getByRole("button", { name: /^(عدة أيام|بعض الأيام)$/ }).last().click();
  });
  await page.waitForTimeout(1200);
  const crisisVisible = /نعم، أحتاج مساعدة فورية|997|937/.test(await page.locator("body").innerText());
  ok("P1 PHQ-9 item 9 > 0 opens the safety path immediately (unchanged)", crisisVisible);
  ok("P2 the anonymous signal says phq9_item9 (was manual_button)", signals.some((s) => s.body.source === "phq9_item9"), JSON.stringify(signals.map((s) => s.body)));
  ok("P3 the signal carries no identity and no answers", signals.every((s) => !s.auth && Object.keys(s.body).join() === "source"));
  await ctx.close();

  /* سند */
  const c2 = await newPage(b); const p2 = c2.page; const sig2 = [];
  p2.on("request", (r) => { if (r.url().endsWith("/api/crisis-signal")) sig2.push(JSON.parse(r.postData() || "{}")); });
  await login(p2, "user");
  await p2.getByRole("button", { name: "سند", exact: true }).first().click(); await p2.waitForTimeout(800);
  await p2.locator("textarea:visible, input:visible").last().fill("أفكر في الانتحار");
  await p2.keyboard.press("Enter"); await p2.waitForTimeout(1500);
  ok("C1 a crisis keyword in سند opens the safety path and signals chat_keyword", /نعم، أحتاج مساعدة فورية|997|937/.test(await p2.locator("body").innerText()) && sig2.some((s) => s.source === "chat_keyword"), JSON.stringify(sig2));
  await c2.ctx.close();
} catch (e) { ok("!! stopped: " + e.message.split("\n").slice(0, 3).join(" / "), false); }
ok("Z nothing left the machine except blocked font requests", [...new Set(blocked)].every((h) => h === "fonts.googleapis.com" || h === "fonts.gstatic.com"), JSON.stringify([...new Set(blocked)]));
await b.close();
finish(R);
