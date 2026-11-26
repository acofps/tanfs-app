/* R15-19 — الوقت الافتراضي للتذكير من اللوحة يصل فعلاً لمستخدم يفعّل التذكير من التطبيق
   (كان التطبيق يرسل "20:00" دائماً). قاعدة معزولة، حسابات اصطناعية. */
import { launch, newPage, login, seed, API, ADM, APP, blocked, finish } from "./lib.mjs";
const R = []; const ok = (l, c, x = "") => { R.push([l, !!c]); console.log(`${c ? "PASS" : "FAIL"}  ${l}${!c && x ? "  (" + x + ")" : ""}`); };
const b = await launch();
const { page: a } = await newPage(b, { width: 1366, height: 900 });
await a.goto(ADM + "/"); await a.waitForTimeout(800);
await a.fill("input[type=email]", seed.owner.email); await a.fill("input[type=password]", seed.owner.password);
await a.getByRole("button", { name: "دخول" }).click(); await a.waitForTimeout(1500);
const st = await a.evaluate(async () => (await fetch("/admin/app-settings/daily_reminder_time", { method: "PUT", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ value: "07:30", reason: "اختبار R15-19" }) })).status);
ok("R1 owner sets daily_reminder_time = 07:30 from the admin side", st === 200, String(st));
const { page: u } = await newPage(b);
await login(u, "user");
await u.getByRole("button", { name: "حسابي" }).click(); await u.waitForTimeout(400);
await u.getByRole("button", { name: "الملف الشخصي والإعدادات" }).click(); await u.waitForTimeout(1200);
const req = u.waitForRequest((r) => r.url().includes("/api/me/preferences") && r.method() === "PATCH", { timeout: 8000 }).catch(() => null);
await u.getByText("تذكير التسجيل اليومي").locator("xpath=ancestor::div[contains(@class,'justify-between')][1]//button").click();
const sent = await req; const body = sent ? JSON.parse(sent.postData() || "{}") : {};
ok("R2 the app no longer sends its own 20:00 when the user has no saved time", sent && body.remindersOn === true && !("reminderTime" in body), JSON.stringify(body));
await u.waitForTimeout(1500);
const prefs = await u.evaluate(async (api) => { const t = JSON.parse(localStorage.getItem("kanaf.auth.v1") || "{}"); const r = await fetch(`${api}/api/me/profile`, { headers: { Authorization: `Bearer ${t.accessToken}` } }); return r.ok ? r.json() : { status: r.status }; }, API);
ok("R3 server created the schedule with the owner's default (07:30)", JSON.stringify(prefs).includes("07:30"), JSON.stringify(prefs).slice(0, 200));
const shown = await u.locator("body").innerText();
ok("R3b the profile screen shows the owner's time (07:30), never a hard-coded 20:00", /الساعة 07:30/.test(shown) && !/20:00/.test(shown), (shown.match(/يوصلك تذكير[^\n]*/) || [""])[0]);
ok("R4 nothing left the machine except fonts", [...new Set(blocked)].every((h) => /fonts\.(googleapis|gstatic)\.com/.test(h)), JSON.stringify([...new Set(blocked)]));
await b.close(); finish(R);
