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

const [cmd, ...args] = process.argv.slice(2);
if (cmd === "capture") await capture(args[0], args[1], args[2] || "phone");
else if (cmd === "compare") await compare(args[0], args[1], args[2]);
else if (cmd === "audit") await audit(args[0], args[1] || "tablet");
else { console.error("usage: capture <dist> <out> <phone|tablet> | compare <before> <after> <out>"); process.exit(2); }
