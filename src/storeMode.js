/* ============================================================
   وضع المتجر — KANAF-ORD-0017 §5 (المواصفة: WEB_STORE_MODE_SPEC، ORD-0016).

   تطبيقا المتجر (tanfs-ios-shell وtanfs-android-shell) يفتحان هذا الموقع نفسه،
   ويرسلان من ملفهما src/storeShell.ts ثلاث إشارات. فإن وُجدت إحداها **بصيغتها
   الكاملة** لا يُعرض شيء من الشراء.

   ⚠️ الخطر الأكبر هنا ليس أن يظهر الشراء في التطبيق، بل أن يختفي عن مشتري
   الويب: فالموقع هو مصدر البيع الوحيد، وخلل في الكشف يُخفي الاشتراك عن كل زائر
   بلا رسالة ولا سجل. ولذلك:
     • الافتراض المطلق وضع الويب. لا يُدخل وضع المتجر إلا بإشارة موجبة صريحة.
     • لا قرينة ظنية: لا «wv)» ولا غياب «Safari/» ولا أي استنتاج من شكل المتصفح.
       الوسم المسمّى وحده، بالصيغة التي يرسلها الغلافان حرفياً.
     • كل قراءة داخل try/catch، وفشلها يعني «لا إشارة».
     • يُحسب مرة واحدة عند تحميل هذه الوحدة، أي قبل أول رسم، ولا يتغير بعدها.
   ============================================================ */

// آخر User-Agent: applicationNameForUserAgent يضيفه الغلافان في آخره بعد مسافة.
const UA_TAG = /(?:^|\s)tanaffus-store-shell\/1 \(platform=(?:ios|android)\)$/;
// localStorage['tanaffus-store-shell'] بقيمته الحرفية.
const STORAGE_KEY = "tanaffus-store-shell";
const STORAGE_VALUE = /^1 \(platform=(?:ios|android)\)$/;
const PLATFORMS = ["ios", "android"];

/** إشارة الـUser-Agent بصيغتها الكاملة، وإلا false. */
export function hasUserAgentSignal(userAgent) {
  return typeof userAgent === "string" && UA_TAG.test(userAgent);
}

/** قيمة التخزين بصيغتها الكاملة، وإلا false. */
export function hasStorageSignal(value) {
  return typeof value === "string" && STORAGE_VALUE.test(value);
}

/** الكائن العام { version: 1, platform: "ios" | "android" }، وإلا false. */
export function hasGlobalSignal(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    value.version === 1 &&
    PLATFORMS.includes(value.platform)
  );
}

/**
 * يقرأ الإشارات الثلاث من نافذة (أو ما يشبهها في الاختبار). كل قراءة مستقلة:
 * فشل واحدة لا يُسقط غيرها، ولا يُدخل وضع المتجر.
 */
export function detectStoreMode(win) {
  let ua = false;
  let storage = false;
  let global = false;
  try { ua = hasUserAgentSignal(win.navigator.userAgent); } catch { ua = false; }
  try { storage = hasStorageSignal(win.localStorage.getItem(STORAGE_KEY)); } catch { storage = false; }
  try { global = hasGlobalSignal(win.__TANAFFUS_STORE_SHELL__); } catch { global = false; }
  return ua || storage || global;
}

/** يُحسب مرة واحدة قبل أول رسم. أي خطأ غير متوقع ← وضع الويب. */
export const STORE_MODE = (() => {
  try {
    return typeof window !== "undefined" && detectStoreMode(window) === true;
  } catch {
    return false;
  }
})();
