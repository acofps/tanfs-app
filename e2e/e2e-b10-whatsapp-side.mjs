/* E2E — KANAF-ORD-0002 B-10 (F-EXTRA-WHATSAPP-SIDE): أين يقع زر واتساب العائم فعلاً في RTL على الجوال؟
   يُفعَّل الزر من إعدادات اللوحة (حساب المالك الاصطناعي، رقم وهمي، قاعدة معزولة)، ثم يُقاس موضعه
   في Chromium بعرض جوال وسطح مكتب، ويُلتقط. الهدف تصحيح الوصف لا تغيير التصميم. */
import { launch, newPage, seed, ADM, APP, blocked, finish } from "./lib.mjs";
const R = []; const ok = (l, c, x = "") => { R.push([l, !!c, x]); console.log(`${c ? "PASS" : "FAIL"}  ${l}${!c && x ? "  (" + x + ")" : ""}`); };
const OUT = process.argv[2] || "./out";
const b = await launch();
try {
  const { ctx, page } = await newPage(b, { width: 1366, height: 900 });
  await page.goto(ADM + "/"); await page.waitForTimeout(800);
  await page.fill("input[type=email]", seed.owner.email); await page.fill("input[type=password]", seed.owner.password);
  await page.getByRole("button", { name: "دخول" }).click(); await page.waitForTimeout(1500);
  const put = (key, value) => page.evaluate(async ([k, v]) => (await fetch(`/admin/app-settings/${k}`, { method: "PUT", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ value: v, reason: "اختبار موضع زر واتساب (B-10)" }) })).status, [key, value]);
  const s1 = await put("whatsapp_number", "966500000000"), s2 = await put("whatsapp_enabled", true);
  ok("W0 WhatsApp enabled through the admin settings API (owner)", s1 === 200 && s2 === 200, `${s1} ${s2}`);
  await ctx.close();

  for (const [name, vp] of [["mobile 390", { width: 390, height: 844 }], ["desktop 1280", { width: 1280, height: 800 }]]) {
    const { ctx: c2, page: p } = await newPage(b, vp);
    await p.goto(APP); await p.waitForTimeout(2500);
    const a = p.getByRole("link", { name: "تواصل معنا على واتساب" });
    const box = await a.boundingBox();
    const dir = await p.evaluate(() => getComputedStyle(document.querySelector("[dir]") || document.body).direction);
    const centre = box ? box.x + box.width / 2 : -1;
    const container = await p.evaluate(() => { const el = document.querySelector('a[aria-label="تواصل معنا على واتساب"]').closest(".max-w-md"); const r = el.getBoundingClientRect(); return { left: r.left, right: r.right }; });
    const side = centre > (container.left + container.right) / 2 ? "right" : "left";
    console.log(`  ${name}: direction=${dir} button x=${Math.round(box?.x)}..${Math.round(box?.x + box?.width)} container=${Math.round(container.left)}..${Math.round(container.right)} → ${side}`);
    ok(`W1 ${name}: in RTL the button sits at the RIGHT edge of the app column (justify-start = start of an RTL line)`, dir === "rtl" && side === "right");
    await p.screenshot({ path: `${OUT}-b10-whatsapp-${vp.width}.png` });
    await c2.close();
  }
} catch (e) { ok("!! stopped: " + e.message.split("\n").slice(0, 3).join(" / "), false); }
ok("Z nothing left the machine except blocked font requests", [...new Set(blocked)].every((h) => h === "fonts.googleapis.com" || h === "fonts.gstatic.com"), JSON.stringify([...new Set(blocked)]));
await b.close();
finish(R);
