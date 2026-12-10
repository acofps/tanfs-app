/* ============================================================
   KANAF-ORD-0038-ب — بناء الاختبار بالمفتاح مفتوحاً.

   هو vite.config.js نفسه، وزيادته الوحيدة إضافة تقلب سطر المفتاح في src/checkoutMode.js
   من false إلى true أثناء البناء — أي ما يحدث حرفياً حين يقلبه أحد في المصدر.
   يفشل البناء إن لم يجد السطر مرة واحدة بالضبط، فلا يمرّ اختبار على نسخة لم تُقلب.
   لا يمسّ المصدر ولا البناء المنشور (npm run build لا يستعمل هذا الملف).
   ============================================================ */
import base from "../vite.config.js";

const CLOSED = "export const EMBEDDED_CHECKOUT = false;";
const OPEN = "export const EMBEDDED_CHECKOUT = true;";

let flipped = 0;
const flipSwitch = {
  name: "kanaf-test-open-embedded-checkout",
  enforce: "pre",
  transform(code, id) {
    if (!id.replace(/\\/g, "/").endsWith("/src/checkoutMode.js")) return null;
    const n = code.split(CLOSED).length - 1;
    if (n !== 1) this.error(`checkoutMode.js: «${CLOSED}» وُجد ${n} مرة، والمطلوب مرة واحدة`);
    flipped++;
    return { code: code.replace(CLOSED, OPEN), map: null };
  },
  buildEnd() {
    if (flipped !== 1) this.error(`مفتاح EMBEDDED_CHECKOUT لم يُقلب (${flipped})`);
  },
};

export default { ...base, plugins: [flipSwitch, ...(base.plugins || [])] };
