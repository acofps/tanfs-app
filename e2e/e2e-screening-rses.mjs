/* E2E — نتيجة مقياس Rosenberg تُحفظ في الخادم وتعود بعد إعادة التحميل.
   كان التطبيق يرسل kind "rses" والخادم يقبل "rosenberg" فقط → 400 invalid_kind وضياع صامت. */
import { launch, newPage, login, blocked, finish } from "./lib.mjs";
const R = []; const ok = (l, c, x = "") => { R.push([l, !!c, x]); console.log(`${c ? "PASS" : "FAIL"}  ${l}${!c && x ? "  (" + x + ")" : ""}`); };
const b = await launch();
try {
  const { ctx, page } = await newPage(b);
  await login(page, "user");
  const openScreening = async () => {
    await page.getByRole("button", { name: "الأدوات" }).first().click(); await page.waitForTimeout(500);
    await page.getByRole("button", { name: /الاستبيانات/ }).first().click(); await page.waitForTimeout(700);
  };
  await openScreening();
  await page.getByRole("button", { name: /مقياس تقدير الذات \(Rosenberg\)/ }).click(); await page.waitForTimeout(500);
  const q = page.getByText(/^\d+\. /);
  ok("S1 Rosenberg shows 10 statements", (await q.count()) === 10, String(await q.count()));
  for (let i = 0; i < 10; i++) await page.getByRole("button", { name: "موافق", exact: true }).nth(i).click();
  const postP = page.waitForResponse((r) => r.url().endsWith("/api/me/screenings") && r.request().method() === "POST", { timeout: 8000 });
  const submit = page.getByRole("button", { name: "عرض النتيجة", exact: true });
  await submit.click();
  const post = await postP;
  const sent = JSON.parse(post.request().postData() || "{}");
  ok("S2 the app sends the server's kind name (rosenberg)", sent.kind === "rosenberg", sent.kind);
  ok("S3 the server accepts and stores it (2xx, not 400 invalid_kind)", post.status() >= 200 && post.status() < 300, `${post.status()} ${await post.text().catch(() => "")}`);
  const getP = page.waitForResponse((r) => r.url().includes("/api/me/screenings") && r.request().method() === "GET", { timeout: 15000 });
  await page.reload();
  const got = await (await getP).json().catch(() => ({}));
  const row = (got.screenings || []).find((s) => s.kind === "rosenberg");
  ok("S4 after reload the server returns the Rosenberg result", Boolean(row) && row.total === sent.total, JSON.stringify(got).slice(0, 160));
  await page.waitForTimeout(1500);
  await openScreening();
  const txt = await page.locator("body").innerText();
  ok("S5 the reloaded app maps it back to its own instrument (no raw 'rosenberg' label)", !/\brosenberg\b/.test(txt));
  await ctx.close();
} catch (e) { ok("!! stopped: " + e.message.split("\n")[0], false); }
ok("S6 nothing left the machine except blocked font requests", [...new Set(blocked)].every((h) => h === "fonts.googleapis.com" || h === "fonts.gstatic.com"), JSON.stringify([...new Set(blocked)]));
await b.close();
finish(R);
