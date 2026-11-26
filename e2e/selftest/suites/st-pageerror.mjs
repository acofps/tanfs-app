/* اختبار المشغّل: خطأ صفحة غير متوقع يُفشل المجموعة رغم نجاح بقية الفحوص */
import { launch, newPage, finish } from "../../lib.mjs";
const R = []; const ok = (l, c) => { R.push([l, !!c]); console.log(`${c ? "PASS" : "FAIL"}  ${l}`); };
const b = await launch(); const { page } = await newPage(b);
await page.setContent(`<html><body><p id="x">hi</p><script>setTimeout(() => { throw new Error("SYNTHETIC_UNEXPECTED_PAGEERROR"); }, 10);</script></body></html>`);
await page.waitForTimeout(500);
ok("S1 page rendered", (await page.locator("#x").innerText()) === "hi");
ok("S2 another passing assertion", true);
await b.close();
finish(R);
