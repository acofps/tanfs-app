/* E2E — KANAF-ORD-0061: الموقع المبني يرسل نبضة الزيارة، واللوحة تعرضها، ووضع المتجر لا يرسل شيئاً. */
import { launch, newPage, finish, seed, APP, ADM } from "./lib.mjs";
const R = []; const ok = (l, c, x = "") => { R.push([l, !!c, x]); console.log(`${c ? "PASS" : "FAIL"}  ${l}${c ? "" : "  → " + x}`); };
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1";
const browser = await launch();
const visitor = async (ua, path = "/?utm_source=whatsapp") => {
  const { ctx, page } = await newPage(browser); const sent = [];
  // يُستبدل User-Agent في الطلب وفي الصفحة: متصفح الاختبار «Headless» يُعدّ زاحفاً، وهو المقصود.
  const cdp = await ctx.newCDPSession(page); await cdp.send("Network.setUserAgentOverride", { userAgent: ua });
  page.on("request", (r) => { if (r.url().includes("/api/public/visit") && r.method() === "POST") sent.push(JSON.parse(r.postData())); });
  await page.goto(APP + path); await page.waitForTimeout(2000);
  return { ctx, page, sent };
};

const v = await visitor(UA);
ok("V1 فتح الموقع يرسل نبضة واحدة بالقسم ووسم الرابط، بلا أي بيان شخصي", v.sent.length === 1 && v.sent[0].page === "home" && v.sent[0].utm === "whatsapp" && /^[a-f0-9]{32}$/.test(v.sent[0].id)
  && Object.keys(v.sent[0]).every((k) => ["id", "page", "touch", "tz", "installed", "utm", "click", "ref"].includes(k)), JSON.stringify(v.sent));
await v.page.getByRole("button", { name: "الأدوات", exact: true }).click(); await v.page.waitForTimeout(1200);
ok("V2 تغيير القسم يرسل القسم الجديد بالمعرّف نفسه", v.sent.length === 2 && v.sent[1].page === "tools" && v.sent[1].id === v.sent[0].id, JSON.stringify(v.sent));
await v.page.getByRole("button", { name: "أحتاج مساعدة عاجلة" }).first().click(); await v.page.waitForTimeout(1200);
ok("V3 🔴 فتح «أحتاج مساعدة عاجلة» لا يرسل شيئاً", v.sent.length === 2, JSON.stringify(v.sent));
const p2 = await v.ctx.newPage(); const s2 = [];
p2.on("request", (r) => { if (r.url().includes("/visit.js")) s2.push(r.url()); });
await p2.goto(`${APP}/privacy.html`); ok("V4 صفحة الخصوصية تحمّل الملف نفسه وتذكر الإحصاءات", s2.length === 1 && (await p2.innerText("body")).includes("إحصاءات زيارات الموقع"));

const st = await visitor(`${UA} tanaffus-store-shell/1 (platform=ios)`);
ok("V5 تطبيق المتجر لا يرسل شيئاً", st.sent.length === 0, JSON.stringify(st.sent));

const { page: a } = await newPage(browser, { width: 1280, height: 900 });
await a.goto(ADM); await a.waitForTimeout(1000);
await a.fill("input[type=email]", seed.owner.email); await a.fill("input[type=password]", seed.owner.password); await a.keyboard.press("Enter"); await a.waitForTimeout(2000);
ok("A1 «نظرة عامة»: عدد المتصفحين الآن أول ما في الصفحة", (await a.getByTestId("live-now").innerText()) === "1" && (await a.getByTestId("live-visitors").boundingBox()).y < 140);
const one = await visitor(UA, "/"); await one.page.waitForTimeout(500);
await a.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await a.waitForTimeout(900);
ok("A2 الرقم يتجدد بلا تحديث الصفحة", (await a.getByTestId("live-now").innerText()) === "2");
await a.getByTestId("live-visitors").click(); await a.waitForTimeout(1500);
const t = await a.innerText("body");
ok("A3 الضغط يفتح التحليل: الأجهزة والمصدر والأوقات", a.url().endsWith("/visitors") && ["زوار الموقع", "أوقات الذروة", "آيفون / آيباد", "واتساب", "داخل السعودية وخارجها"].every((x) => t.includes(x)), t.slice(0, 300));
await a.getByRole("button", { name: "الآن", exact: true }).click(); await a.waitForTimeout(1200);
ok("A4 «الآن»: القسم المفتوح لكل زائر", (await a.locator('[data-key="tools"]').count()) === 1 && (await a.locator('[data-key="home"]').count()) === 1);
await browser.close(); finish(R);
