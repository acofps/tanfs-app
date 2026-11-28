#!/usr/bin/env node
/* ============================================================
   لقطات التخطيط — KANAF-ORD-0021 §3 (بوابة الهاتف) و§8ج (قبل/بعد على الآيباد).

   يشغّل بناءً (dist/) في Chromium، والخادم مُحاكى بالكامل كما في
   store-mode.browser.mjs (لا طلب يغادر الجهاز إلا ملفات الخط من Google Fonts،
   تُخزَّن في الذاكرة بعد أول جلب)، ويلتقط الشاشات السبع في §1.2:
     login · register · home · tools · breathing · sanad · account · profile · crisis
   لكل عرض، ولكل وضع (فاتح/داكن)، ولكل حالة (ويب/متجر).

   الساعة ثابتة وMath.random مبذور، والحركات معطّلة في اللقطة، فلقطتان لبناءين
   متطابقين تتطابقان بكسلاً ببكسل.

   الاستعمال:
     node test/layout.browser.mjs capture <dist> <out> <set>    set: phone | tablet
     node test/layout.browser.mjs compare <before> <after> <out>
   ============================================================ */
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
let playwright;
try { playwright = require(require.resolve("playwright", { paths: [path.join(ROOT, "e2e")] })); }
catch { playwright = require("playwright"); }
const { chromium } = playwright;

const SETS = {
  // §3.1: ثلاثة عروض هاتف. الارتفاع من أجهزة حقيقية بتلك العروض.
  phone: [
    { id: "w375", width: 375, height: 812 },
    { id: "w390", width: 390, height: 844 },
    { id: "w430", width: 430, height: 932 },
  ],
  // الآيبادات بنقاطها المنطقية، رأسياً وأفقياً.
  tablet: [
    { id: "ipad-mini-744", width: 744, height: 1133 },
    { id: "ipad-820", width: 820, height: 1180 },
    { id: "ipad-pro11-834", width: 834, height: 1194 },
    { id: "ipad-pro13-1032", width: 1032, height: 1376 },
    { id: "ipad-820-landscape", width: 1180, height: 820 },
    { id: "ipad-pro13-1032-landscape", width: 1376, height: 1032 },
  ],
};
const THEMES = ["light", "dark"];
const MODES = {
  web: null,
  store: "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 tanaffus-store-shell/1 (platform=ios)",
};
const SCREENS = ["login", "register", "home", "tools", "breathing", "sanad", "account", "profile", "crisis"];

/* ---------- الخادم المُحاكى (مستخدم مسجّل في تجربته، بلا اشتراك) ---------- */
const T0 = Date.parse("2026-11-20T09:41:00+03:00");
const USER = { id: "u1", name: "سارة", email: "sara@example.test", emailVerified: true };
const PLANS = [
  { plan_key: "monthly", name: "شهري", price_sar: 29, duration_days: 30, features: ["سند بلا حدود"] },
  { plan_key: "annual", name: "سنوي", price_sar: 229, duration_days: 365, features: ["سند بلا حدود"] },
];
const SUPPORT = { whatsapp: { enabled: true, url: "https://wa.me/966500000000" }, supportEmail: "support@example.test" };
const fontCache = new Map();

async function newPage(browser, vp, mode, signedIn) {
  const ctx = await browser.newContext({
    viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1, serviceWorkers: "block", locale: "ar-SA",
    ...(MODES[mode] ? { userAgent: MODES[mode] } : {}),
  });
  await ctx.route("**/*", async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    if (u.hostname === "127.0.0.1") return route.continue();
    if (u.hostname === "fonts.googleapis.com" || u.hostname === "fonts.gstatic.com") {
      const key = req.url();
      if (!fontCache.has(key)) {
        const r = await route.fetch();
        fontCache.set(key, { status: r.status(), headers: r.headers(), body: await r.body() });
      }
      return route.fulfill(fontCache.get(key));
    }
    if (u.host !== "kanaf-server.onrender.com") return route.fulfill({ status: 204, body: "" });
    const json = (status, body) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    switch (u.pathname) {
      case "/api/auth/me": return signedIn ? json(200, { user: USER }) : json(401, { error: "unauthorized" });
      case "/api/content/catalog": return json(200, { types: {} });
      case "/api/support-info": return json(200, SUPPORT);
      case "/api/me/logs": return json(200, { logs: [] });
      case "/api/payments/plans": return json(200, { plans: PLANS });
      case "/api/payments/subscription": return json(200, { subscription: null, entitled: false });
      case "/api/payments/invoices": return json(200, { invoices: [] });
      default: return json(200, {});
    }
  });
  await ctx.addInitScript(({ signedIn }) => {
    if (signedIn) localStorage.setItem("kanaf.auth.v1", JSON.stringify({ accessToken: "a", refreshToken: "r" }));
    let s = 42; // Math.random مبذور: نفس التسلسل في كل تشغيل
    Math.random = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  }, { signedIn });
  const page = await ctx.newPage();
  await page.clock.setFixedTime(T0);
  return { ctx, page };
}

const settle = async (page, ms = 700) => {
  await page.waitForTimeout(ms);
  await page.evaluate(() => document.fonts.ready);
};
const tab = async (page, name) => { await page.getByRole("button", { name, exact: true }).last().click(); await settle(page, 500); };

async function reach(page, screen) {
  switch (screen) {
    case "login":
      await page.locator('button[aria-label="تسجيل الدخول"]').click(); break;
    case "register":
      await page.locator('button[aria-label="تسجيل الدخول"]').click(); await settle(page, 300);
      await page.getByRole("button", { name: "حساب جديد", exact: true }).click(); break;
    case "home": break;
    case "tools": await tab(page, "الأدوات"); break;
    case "breathing":
      await tab(page, "الأدوات");
      await page.getByText("تمرين التنفس", { exact: true }).first().click(); await settle(page, 400);
      await page.getByRole("button", { name: "ابدأ التمرين" }).click(); break;
    case "sanad": await tab(page, "سند"); break;
    case "account": await tab(page, "حسابي"); break;
    case "profile": await page.locator('button[aria-label="الملف الشخصي والإعدادات"]').click(); break;
    case "crisis": await page.getByRole("button", { name: "أحتاج مساعدة عاجلة" }).first().click(); break;
  }
  await settle(page, 600);
}

async function capture(dist, out, set) {
  dist = path.resolve(dist); out = path.resolve(out);
  fs.mkdirSync(out, { recursive: true });
  const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml" };
  const server = http.createServer((req, res) => {
    let f = path.join(dist, decodeURIComponent(new URL(req.url, "http://x").pathname));
    if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(dist, "index.html");
    res.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream", "Cache-Control": "no-store" });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const APP = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const errors = [];
  let n = 0;
  // مرشّحات اختيارية للمراجعة السريعة: LAYOUT_VIEWPORTS وLAYOUT_MODES وLAYOUT_THEMES وLAYOUT_SCREENS (مفصولة بفواصل).
  const only = (env, all) => (process.env[env] ? all.filter((x) => process.env[env].split(",").includes(x)) : all);
  const viewports = SETS[set].filter((v) => !process.env.LAYOUT_VIEWPORTS || process.env.LAYOUT_VIEWPORTS.split(",").includes(v.id));
  for (const vp of viewports) for (const mode of only("LAYOUT_MODES", Object.keys(MODES))) for (const theme of only("LAYOUT_THEMES", THEMES)) for (const screen of only("LAYOUT_SCREENS", SCREENS)) {
    const signedIn = !(screen === "login" || screen === "register");
    const { ctx, page } = await newPage(browser, vp, mode, signedIn);
    page.on("pageerror", (e) => errors.push(`${vp.id}/${mode}/${theme}/${screen}: ${e.message}`));
    try {
      await page.goto(APP); await settle(page, 1800);
      if (theme === "dark") { await page.locator("button:has(svg.lucide-moon)").first().click(); await settle(page, 300); }
      await reach(page, screen);
      const name = `${vp.id}--${mode}--${theme}--${screen}.png`;
      // LAYOUT_FULLPAGE=0: ما يظهر في الشاشة وحده (لقطات العرض)؛ والافتراضي الصفحة كاملة (للمقارنة).
      await page.screenshot({ path: path.join(out, name), fullPage: process.env.LAYOUT_FULLPAGE !== "0", animations: "disabled", caret: "hide" });
      n++;
    } catch (e) {
      errors.push(`${vp.id}/${mode}/${theme}/${screen}: ${e.message.split("\n")[0]}`);
    }
    await ctx.close();
  }
  await browser.close(); server.close();
  fs.writeFileSync(path.join(out, "errors.json"), JSON.stringify(errors, null, 1));
  console.log(`${n} لقطة في ${out}${errors.length ? `، و${errors.length} خطأ (errors.json)` : ""}`);
  if (errors.length) { console.log(errors.join("\n")); process.exit(1); }
}

/* ---------- المقارنة: بكسلاً ببكسل في Chromium (لا مكتبة صور) ---------- */
async function compare(before, after, out) {
  before = path.resolve(before); after = path.resolve(after); out = path.resolve(out);
  fs.mkdirSync(out, { recursive: true });
  const names = fs.readdirSync(before).filter((f) => f.endsWith(".png")).sort();
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const rows = [];
  for (const name of names) {
    const b = path.join(before, name), a = path.join(after, name);
    if (!fs.existsSync(a)) { rows.push({ name, missing: true }); continue; }
    const r = await page.evaluate(async ({ b, a }) => {
      const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
      const [ib, ia] = await Promise.all([load(b), load(a)]);
      const px = (img, w, h) => { const c = new OffscreenCanvas(w, h); const x = c.getContext("2d"); x.drawImage(img, 0, 0); return x.getImageData(0, 0, w, h).data; };
      const w = Math.max(ib.width, ia.width), h = Math.max(ib.height, ia.height);
      const db = px(ib, w, h), da = px(ia, w, h);
      let diff = 0, x0 = w, y0 = h, x1 = -1, y1 = -1;
      for (let i = 0; i < db.length; i += 4) {
        if (db[i] !== da[i] || db[i + 1] !== da[i + 1] || db[i + 2] !== da[i + 2] || db[i + 3] !== da[i + 3]) {
          diff++; const p = i / 4, x = p % w, y = (p - x) / w;
          if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y;
        }
      }
      return { before: [ib.width, ib.height], after: [ia.width, ia.height], pixels: w * h, diff, bbox: diff ? [x0, y0, x1, y1] : null };
    }, { b: "data:image/png;base64," + fs.readFileSync(b).toString("base64"), a: "data:image/png;base64," + fs.readFileSync(a).toString("base64") });
    rows.push({ name, ...r, percent: +(100 * r.diff / r.pixels).toFixed(4) });
  }
  await browser.close();
  fs.writeFileSync(path.join(out, "compare.json"), JSON.stringify(rows, null, 1));
  let changed = 0;
  for (const r of rows) {
    if (r.missing) { console.log(`MISSING  ${r.name}`); changed++; continue; }
    const same = r.diff === 0 && r.before.join() === r.after.join();
    if (!same) changed++;
    console.log(`${same ? "SAME   " : "DIFF   "} ${r.percent.toFixed(4).padStart(8)}%  ${String(r.diff).padStart(8)} px  ${r.before.join("x")} → ${r.after.join("x")}  ${r.name}${r.bbox ? "  bbox " + r.bbox.join(",") : ""}`);
  }
  console.log(`\n${rows.length - changed}/${rows.length} متطابقة بكسلاً ببكسل.`);
  process.exit(changed ? 1 : 0);
}

/* ============================================================
   بوابة الهاتف على طبقات — KANAF-ORD-0022 أ-6.
   الهيدر يتغيّر (الشعار 46 يرفع ارتفاعه)، فمقارنة الصفحة كاملة تصير بلا معنى:
     header  صف الهيدر وحده، وارتفاعه
     body    الصفحة تحت الهيدر، والعناصر الثابتة مخفية، وبداية الجسم مسجّلة لتعويض الإزاحة
     fixed-N كل عنصر ثابت (شريط التبويبات، زر واتساب) لقطة وحده
   والشاشات الطافية (الدخول، الحساب الجديد، الملف الشخصي) تُلتقط الطافية وحدها بارتفاع
   2400 لتظهر كلها، ولوحة الأزمة يُلتقط حوارها وحده: الهيدر تحتها لا فوقها.
   ============================================================ */
const TAB_SCREENS = ["home", "tools", "breathing", "sanad", "account"];
async function layers(dist, out, set = "phone", padFrom) {
  const padMeta = padFrom ? JSON.parse(fs.readFileSync(path.join(path.resolve(padFrom), "layers.json"))) : null;
  dist = path.resolve(dist); out = path.resolve(out);
  fs.mkdirSync(out, { recursive: true });
  const server = http.createServer((req, res) => {
    let f = path.join(dist, decodeURIComponent(new URL(req.url, "http://x").pathname));
    if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(dist, "index.html");
    res.writeHead(200, { "Cache-Control": "no-store", "Content-Type": f.endsWith(".js") ? "text/javascript" : f.endsWith(".css") ? "text/css" : f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const APP = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const meta = {};
  const errors = [];
  for (const vp0 of SETS[set]) for (const mode of Object.keys(MODES)) for (const theme of THEMES) for (const screen of SCREENS) {
    const overlay = ["login", "register", "profile"].includes(screen);
    const vp = overlay ? { ...vp0, height: 2400 } : vp0;
    const key = `${vp0.id}--${mode}--${theme}--${screen}`;
    if (process.env.LAYERS_ONLY && !new RegExp(process.env.LAYERS_ONLY).test(key)) continue;
    const { ctx, page } = await newPage(browser, vp, mode, !(screen === "login" || screen === "register"));
    try {
      await page.goto(APP); await settle(page, 1800);
      if (theme === "dark") { await page.locator("button:has(svg.lucide-moon)").first().click(); await settle(page, 300); }
      await reach(page, screen);
      const m = { kind: overlay ? "overlay" : screen === "crisis" ? "dialog" : "tab" };
      /* الضابط (padFrom): يُرسم البناء القديم بإزاحات البناء الجديد نفسها — صفّ الهيدر بارتفاعه الجديد،
         وفراغ 52px مكان صفّ المساعدة في الملف — فإن تطابق الجسم بكسلاً ببكسل ثبت أن ما بقي من فروق
         المقارنة الأولى تنعيم حواف سببه الإزاحة وحدها، لا تغيير في المحتوى. */
      const pad = padMeta ? padMeta[key] : null;
      /* ضابط بتعديل DOM (KANAF-ORD-0023): LAYERS_EVAL نصّ JS يُنفَّذ في الصفحة بعد الوصول إلى الشاشة —
         لرسم البناء القديم بتعديلات البناء الجديد نفسها، فيُقارَن به بكسلاً ببكسل. */
      if (process.env.LAYERS_EVAL) { await page.evaluate(process.env.LAYERS_EVAL); await settle(page, 200); }
      if (pad && screen === "profile") {
        await page.evaluate(() => {
          // قائمة بطاقات الملف: أعمق عنصر فيه أكثر من ثلاثة أبناء، أحدهم بطاقة الاسم والبريد، وفيه «تسجيل الخروج».
          // (في وضع المتجر لا بطاقة «الاشتراك» بعدها، فالمرساة بطاقة الاسم نفسها.)
          const lists = [...document.querySelectorAll(".fixed.inset-0 *")].filter((el) => el.children.length > 3 && el.textContent.includes("تسجيل الخروج") && [...el.children].some((c) => c.textContent.includes("sara@example.test")));
          const list = lists[lists.length - 1];
          const card = [...list.children].find((c) => c.textContent.includes("sara@example.test"));
          const sp = document.createElement("div"); sp.style.height = "52px"; sp.setAttribute("data-control-spacer", "1");
          list.insertBefore(sp, card.nextElementSibling);
        });
        await settle(page, 200);
      }
      if (m.kind === "tab") {
        const info = await page.evaluate((padH) => {
          const row = document.querySelector('button[aria-label="التنبيهات"]').closest(".justify-between");
          if (padH) { row.style.height = padH + "px"; row.style.minHeight = padH + "px"; }
          const r = row.getBoundingClientRect();
          const mb = parseFloat(getComputedStyle(row).marginBottom) || 0;
          row.setAttribute("data-layer", "header");
          const fixed = [...document.querySelectorAll("#root *")].filter((el) => getComputedStyle(el).position === "fixed" && el.getBoundingClientRect().height > 0);
          fixed.forEach((el, i) => el.setAttribute("data-layer", `fixed-${i}`));
          const r2 = row.getBoundingClientRect();
          return { headerTop: r.top + scrollY, headerHeight: r2.height, bodyTop: Math.round(r2.bottom + scrollY + mb), fixed: fixed.length };
        }, pad ? pad.headerHeight : 0);
        Object.assign(m, info);
        await page.locator('[data-layer="header"]').screenshot({ path: path.join(out, `${key}--header.png`), animations: "disabled", caret: "hide" });
        for (let i = 0; i < info.fixed; i++) await page.locator(`[data-layer="fixed-${i}"]`).screenshot({ path: path.join(out, `${key}--fixed-${i}.png`), animations: "disabled", caret: "hide" });
        await page.evaluate(() => document.querySelectorAll('[data-layer^="fixed-"]').forEach((el) => { el.style.visibility = "hidden"; }));
        await page.screenshot({ path: path.join(out, `${key}--body.png`), fullPage: true, animations: "disabled", caret: "hide" });
      } else if (m.kind === "overlay") {
        await page.screenshot({ path: path.join(out, `${key}--body.png`), animations: "disabled", caret: "hide" });
        m.bodyTop = 0;
      } else {
        await page.locator(".fixed.inset-0.z-50 > div").first().screenshot({ path: path.join(out, `${key}--body.png`), animations: "disabled", caret: "hide" });
        m.bodyTop = 0;
      }
      meta[key] = m;
    } catch (e) { errors.push(`${key}: ${e.message.split("\n")[0]}`); }
    await ctx.close();
  }
  await browser.close(); server.close();
  fs.writeFileSync(path.join(out, "layers.json"), JSON.stringify(meta, null, 1));
  console.log(`${Object.keys(meta).length} حالة في ${out}${errors.length ? "\n" + errors.join("\n") : ""}`);
  if (errors.length) process.exit(1);
}

/* المقارنة: الهيدر يوصف لا يُنفى؛ الجسم بعد تعويض الإزاحة يجب أن يتطابق، وكل بكسل مختلف
   يُصنَّف: «أبيض صار خلفية الوضع الداكن» (الشريط الأبيض)، أو «إدراج» (يُبحث عن إزاحة ثانية
   تُطابق ما بعد أول صف مختلف، وهو صف الملف الشخصي)، أو «غيره» وهو الإخفاق. */
async function layersCompare(before, after, out) {
  before = path.resolve(before); after = path.resolve(after); out = path.resolve(out);
  fs.mkdirSync(out, { recursive: true });
  const mb = JSON.parse(fs.readFileSync(path.join(before, "layers.json"))), ma = JSON.parse(fs.readFileSync(path.join(after, "layers.json")));
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const url = (f) => "data:image/png;base64," + fs.readFileSync(f).toString("base64");
  const rows = [];
  for (const key of Object.keys(mb).sort()) {
    const b = mb[key], a = ma[key];
    if (!a) { rows.push({ key, missing: true }); continue; }
    const r = { key, kind: b.kind };
    if (b.kind === "tab") r.headerHeight = [b.headerHeight, a.headerHeight];
    const res = await page.evaluate(async ({ ib, ia, yb, ya }) => {
      const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
      const [B, A] = await Promise.all([load(ib), load(ia)]);
      const px = (img) => { const c = new OffscreenCanvas(img.width, img.height); const x = c.getContext("2d"); x.drawImage(img, 0, 0); return x.getImageData(0, 0, img.width, img.height).data; };
      const db = px(B), da = px(A), w = Math.min(B.width, A.width);
      const hb = B.height - yb, ha = A.height - ya, h = Math.min(hb, ha);
      const at = (d, W, x, y) => { const i = (y * W + x) * 4; return [d[i], d[i + 1], d[i + 2]]; };
      const same = (p, q) => p[0] === q[0] && p[1] === q[1] && p[2] === q[2];
      const rowDiff = (yB, yA) => { let n = 0; for (let x = 0; x < w; x++) if (!same(at(db, B.width, x, yB), at(da, A.width, x, yA))) n++; return n; };
      let band = 0, other = 0, firstOther = -1;
      const DARK_BG = [26, 18, 35];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const p = at(db, B.width, x, yb + y), q = at(da, A.width, x, ya + y);
        if (same(p, q)) continue;
        if (p[0] === 255 && p[1] === 255 && p[2] === 255 && same(q, DARK_BG)) band++;
        else { other++; if (firstOther < 0) firstOther = y; }
      }
      // إدراج: من أول صف مختلف، ابحث عن إزاحة s تجعل ما بعده متطابقاً
      let insertion = null;
      if (other > 0) {
        const y0 = firstOther;
        for (let s = 1; s <= 200 && y0 + s < ha; s++) {
          let ok = true;
          for (let y = y0; y < Math.min(hb, ha - s); y += 7) if (rowDiff(yb + y, ya + y + s)) { ok = false; break; }
          if (!ok) continue;
          let rest = 0; for (let y = y0; y < Math.min(hb, ha - s); y++) rest += rowDiff(yb + y, ya + y + s);
          if (rest === 0) { insertion = { atRow: y0, height: s, restDiff: 0 }; break; }
        }
      }
      return { size: [[B.width, B.height], [A.width, A.height]], compared: [w, h], unmatchedRows: [hb - h, ha - h], band, other, firstOther, insertion, pixels: w * h };
    }, { ib: url(path.join(before, `${key}--body.png`)), ia: url(path.join(after, `${key}--body.png`)), yb: b.bodyTop, ya: a.bodyTop });
    Object.assign(r, res);
    r.percent = +(100 * (res.band + res.other) / res.pixels).toFixed(4);
    // العناصر الثابتة: كل واحد لقطة وحده، يجب أن يتطابق
    if (b.kind === "tab") {
      r.fixed = [];
      for (let i = 0; i < Math.max(b.fixed, a.fixed); i++) {
        const fb = path.join(before, `${key}--fixed-${i}.png`), fa = path.join(after, `${key}--fixed-${i}.png`);
        r.fixed.push(fs.existsSync(fb) && fs.existsSync(fa) && fs.readFileSync(fb).equals(fs.readFileSync(fa)) ? "same" : "DIFF");
      }
    }
    rows.push(r);
  }
  await browser.close();
  fs.writeFileSync(path.join(out, "layers-compare.json"), JSON.stringify(rows, null, 1));
  let fail = 0;
  for (const r of rows) {
    if (r.missing) { fail++; console.log(`MISSING ${r.key}`); continue; }
    const ok = r.other === 0 || (r.insertion && r.insertion.restDiff === 0 && r.key.endsWith("--profile"));
    const fixedOk = !r.fixed || r.fixed.every((f) => f === "same");
    if (!ok || !fixedOk) fail++;
    console.log(`${ok && fixedOk ? "OK  " : "FAIL"} ${r.key}  header ${r.headerHeight ? r.headerHeight.join("→") : "-"}  body ${r.compared.join("x")}  band ${r.band}  other ${r.other}${r.insertion ? ` (إدراج ${r.insertion.height}px عند ${r.insertion.atRow}، والباقي ${r.insertion.restDiff})` : ""}  ${r.percent}%  unmatched ${r.unmatchedRows.join("/")}${r.fixed ? "  fixed " + r.fixed.join(",") : ""}`);
  }
  console.log(`\n${rows.length - fail}/${rows.length} مقبولة.`);
  process.exit(fail ? 1 : 0);
}

/* ---------- §1.6: مساحة اللمس — كل عنصر يُضغط أصغر من 44×44 على الشاشة ---------- */
async function audit(dist, set) {
  dist = path.resolve(dist);
  const server = http.createServer((req, res) => {
    let f = path.join(dist, decodeURIComponent(new URL(req.url, "http://x").pathname));
    if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(dist, "index.html");
    res.writeHead(200, { "Cache-Control": "no-store", "Content-Type": f.endsWith(".js") ? "text/javascript" : f.endsWith(".css") ? "text/css" : f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const APP = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const viewports = SETS[set].filter((v) => !process.env.LAYOUT_VIEWPORTS || process.env.LAYOUT_VIEWPORTS.split(",").includes(v.id));
  const modes = process.env.LAYOUT_MODES ? process.env.LAYOUT_MODES.split(",") : Object.keys(MODES);
  let small = 0;
  for (const vp of viewports) for (const mode of modes) for (const screen of SCREENS) {
    const { ctx, page } = await newPage(browser, vp, mode, !(screen === "login" || screen === "register"));
    await page.goto(APP); await settle(page, 1800);
    await reach(page, screen);
    const found = await page.evaluate(() => {
      const out = [];
      const vw = innerWidth, vh = innerHeight;
      for (const el of document.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, [role=button]')) {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height || r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) continue;
        const cs = getComputedStyle(el);
        if (cs.visibility === "hidden" || cs.display === "none" || cs.pointerEvents === "none") continue;
        // ما يغطّيه عنصر آخر (تحت نافذة منبثقة) لا يُضغط
        const top = document.elementFromPoint(Math.min(vw - 1, Math.max(0, r.left + r.width / 2)), Math.min(vh - 1, Math.max(0, r.top + r.height / 2)));
        if (top && !(el === top || el.contains(top) || top.contains(el))) continue;
        // المساحة التي تستقبل اللمس فعلاً، لا مستطيل العنصر وحده: يُسأل المتصفح ماذا يقع
        // على بُعد 22 بكسل من المركز في كل اتجاه (فتُحسب حاشية لمس خفية تمدّ المساحة).
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const hits = (x, y) => { if (x < 0 || y < 0 || x >= vw || y >= vh) return false; const t = document.elementFromPoint(x, y); return !!t && (t === el || el.contains(t)); };
        const okH = r.height >= 44 || (hits(cx, cy - 21.5) && hits(cx, cy + 21.5));
        const okW = r.width >= 44 || (hits(cx - 21.5, cy) && hits(cx + 21.5, cy));
        if (!okH || !okW) {
          const label = (el.getAttribute("aria-label") || el.innerText || el.placeholder || el.type || el.tagName).trim().replace(/\s+/g, " ").slice(0, 40);
          out.push(`${el.tagName.toLowerCase()}${el.type && el.tagName === "INPUT" ? "[" + el.type + "]" : ""} «${label}» ${Math.round(r.width)}×${Math.round(r.height)}`);
        }
      }
      return out;
    });
    if (found.length) { small += found.length; console.log(`${vp.id} ${mode} ${screen}:\n  ` + found.join("\n  ")); }
    await ctx.close();
  }
  await browser.close(); server.close();
  console.log(`\n${small} عنصراً أصغر من 44×44.`);
  process.exit(small ? 1 : 0);
}

/* KANAF-ORD-0022 أ-2/أ-2-7/أ-6: الهيدر وحده — كل زرّ فيه مساحة لمسه 44×44 على الأقل بلا تداخل،
   والصفّ لا يفيض، والوصول إلى المساعدة العاجلة لمن لم يسجّل دخوله. هواتف وآيبادات، ويب ومتجر،
   داخل وخارج الحساب، فاتح وداكن. */
async function headerAudit(dist) {
  dist = path.resolve(dist);
  const server = http.createServer((req, res) => {
    let f = path.join(dist, decodeURIComponent(new URL(req.url, "http://x").pathname));
    if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(dist, "index.html");
    res.writeHead(200, { "Cache-Control": "no-store", "Content-Type": f.endsWith(".js") ? "text/javascript" : f.endsWith(".css") ? "text/css" : f.endsWith(".html") ? "text/html; charset=utf-8" : "application/octet-stream" });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const APP = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  let bad = 0, cases = 0;
  const rows = [];
  for (const vp of [...SETS.phone, ...SETS.tablet]) for (const mode of Object.keys(MODES)) for (const [signedIn, withPin] of [[true, false], [true, true], [false, false]]) for (const theme of THEMES) {
    const { ctx, page } = await newPage(browser, vp, mode, signedIn);
    await page.goto(APP); await settle(page, 1500);
    if (theme === "dark") { await page.locator("button:has(svg.lucide-moon)").first().click(); await settle(page, 300); }
    if (withPin) {
      // ملحق ORD-0022: قفل الـPIN مفعّل ← زرّ قفل خامس في الهيدر
      await page.locator('button[aria-label="الملف الشخصي والإعدادات"]').click(); await settle(page, 400);
      await page.getByPlaceholder("4 أرقام").fill("1234"); await page.getByRole("button", { name: "تفعيل" }).click(); await settle(page, 300);
      await page.locator(".fixed.inset-0.z-50 button").first().click(); await settle(page, 400);
    }
    const m = await page.evaluate(() => {
      const row = document.querySelector('button[aria-label="التنبيهات"]').closest(".justify-between");
      const vw = innerWidth;
      const btns = [...row.querySelectorAll("button")].map((el) => {
        const r = el.getBoundingClientRect();
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const hit = (x, y) => { const t = document.elementFromPoint(x, y); return !!t && (t === el || el.contains(t)); };
        return { label: el.getAttribute("aria-label") || el.textContent.trim().slice(0, 20), title: el.getAttribute("title") || "", x: +r.left.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1),
          hit: hit(cx, cy) && hit(r.left + 1, cy) && hit(r.right - 1, cy) && hit(cx, r.top + 1) && hit(cx, r.bottom - 1) };
      });
      const overlaps = [];
      for (let i = 0; i < btns.length; i++) for (let j = i + 1; j < btns.length; j++) {
        const a = btns[i], b = btns[j];
        if (a.x < b.x + b.w - 0.01 && b.x < a.x + a.w - 0.01) overlaps.push(`${a.label}×${b.label}`);
      }
      const brand = row.firstElementChild.getBoundingClientRect();
      const r = row.getBoundingClientRect();
      // محتوى الشعار والاسم نفسه (لا صندوقه المنكمش): أقصى يسار ما يُرسم منه، ومسافته عن أقرب زرّ
      const parts = [...row.firstElementChild.querySelectorAll("img, span")].map((el) => el.getBoundingClientRect()).filter((x) => x.width > 0);
      const contentLeft = Math.min(...parts.map((x) => x.left)), contentRight = Math.max(...parts.map((x) => x.right));
      const btnsRight = Math.max(...btns.map((b) => b.x + b.w));
      const nameEl = [...row.firstElementChild.querySelectorAll("span")].find((el) => !el.querySelector("span, img") && el.textContent.includes("تنفس"));
      return { btns, overlaps, rowW: +r.width.toFixed(1), scrollW: row.scrollWidth, docOverflow: document.documentElement.scrollWidth > vw, brandW: +brand.width.toFixed(1), rowH: +r.height.toFixed(1),
        brandContent: +(contentRight - contentLeft).toFixed(1), freeGap: +(contentLeft - btnsRight).toFixed(1), nameShown: !!nameEl && nameEl.getBoundingClientRect().width > 0, btnCount: btns.length };
    });
    const small = m.btns.filter((b) => b.w < 44 || b.h < 44 || !b.hit);
    const crisis = m.btns.find((b) => b.label === "أحتاج مساعدة عاجلة");
    let reached = null;
    if (!signedIn) {
      await page.getByRole("button", { name: "أحتاج مساعدة عاجلة" }).first().click(); await settle(page, 400);
      // الخطوة الأولى سؤال الخطر، ثم «نعم، أحتاج مساعدة فورية» تعرض الأرقام: يُتبع المسار حتى الأرقام.
      const step1 = await page.getByText("نعم، أحتاج مساعدة فورية", { exact: true }).count();
      if (step1) { await page.getByText("نعم، أحتاج مساعدة فورية", { exact: true }).first().click(); await settle(page, 400); }
      reached = step1 > 0 && await page.evaluate(() => { const d = document.querySelector(".fixed.inset-0.z-50"); return !!d && /(937|911|920033360|997)/.test(d.textContent); });
    }
    const ok = small.length === 0 && m.overlaps.length === 0 && m.scrollW <= Math.ceil(m.rowW) && !m.docOverflow && m.freeGap >= 0 && m.btnCount === (withPin ? 5 : 4)
      && m.nameShown === !(withPin && vp.width < 430) && crisis && crisis.title === "أحتاج مساعدة عاجلة" && (signedIn || reached);
    cases++; if (!ok) bad++;
    rows.push({ vp: vp.id, width: vp.width, mode, signedIn, withPin, theme, ...m, small: small.map((b) => b.label), reachedCrisisSignedOut: reached, ok });
    console.log(`${ok ? "OK  " : "FAIL"} ${vp.id.padEnd(26)} ${mode.padEnd(5)} ${signedIn ? "in " : "out"}${withPin ? "+pin" : "    "} ${theme.padEnd(5)} row ${m.rowW}/${m.scrollW} h${m.rowH} brand ${m.brandContent}${m.nameShown ? "" : "(logo only)"} gap ${m.freeGap}  buttons ${m.btns.map((b) => `${b.w}×${b.h}${b.hit ? "" : "!"}`).join(" ")}${small.length ? "  SMALL " + small.map((b) => b.label).join(",") : ""}${m.overlaps.length ? "  OVERLAP " + m.overlaps.join(",") : ""}${reached === null ? "" : reached ? "  crisis✓" : "  crisis✗"}`);
    await ctx.close();
  }
  await browser.close(); server.close();
  if (process.env.HEADER_OUT) fs.writeFileSync(process.env.HEADER_OUT, JSON.stringify(rows, null, 1));
  console.log(`\n${cases} حالة، ${bad} إخفاق.`);
  process.exit(bad ? 1 : 0);
}

const [cmd, ...args] = process.argv.slice(2);
if (cmd === "capture") await capture(args[0], args[1], args[2] || "phone");
else if (cmd === "compare") await compare(args[0], args[1], args[2]);
else if (cmd === "audit") await audit(args[0], args[1] || "tablet");
else if (cmd === "layers") await layers(args[0], args[1], args[2] || "phone", args[3]);
else if (cmd === "header") await headerAudit(args[0]);
else if (cmd === "layers-compare") await layersCompare(args[0], args[1], args[2]);
else { console.error("usage: capture <dist> <out> <phone|tablet> | compare <before> <after> <out>"); process.exit(2); }
