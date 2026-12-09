/* KANAF-ORD-0026 B-4 — إعادة تحميل واحدة حين يتسلّم عامل خدمة جديد الصفحة.

   الإعداد: generateSW مع skipWaiting + clientsClaim. عند النشر يتفعّل العامل الجديد ويتسلّم
   الصفحة المفتوحة فوراً، لكن الصفحة تبقى تشغّل الحزمة القديمة المحمَّلة في الذاكرة (بعنوان
   الخادم المخبوز فيها). وفتح التطبيق بعد النشر يخدمه العامل القديم من التخزين المسبق، فيحتاج
   المستخدم إعادة تحميل ثانية ليرى النسخة الجديدة. هنا تُعاد الصفحة مرة واحدة عند controllerchange.

   فخّان محروسان:
   1) التثبيت الأول: clientsClaim يطلق controllerchange في أول زيارة أيضاً (من لا عامل إلى عامل).
      الصفحة إذن مخدومة من الشبكة وحزمتها هي الأحدث، فلا إعادة. الشرط: كان للصفحة عامل عند تحميلها.
   2) الحلقة: إعادة واحدة لكل صفحة (علَم في الذاكرة)، ولا إعادة ثانية إن كانت آخر إعادة لهذا
      السبب قبل أقل من 10 ثوانٍ (sessionStorage) — فلو تكرّر الحدث بعد الإعادة لا تدور الصفحة.
   3) سقف الجلسة — KANAF-ORD-0030 §4: نافذة الثواني العشر لا تمنع حلقة أبطأ منها (عامل يتبدّل كل
      15 ثانية مثلاً لنشر معطوب أو تخزين متقلّب). فوقها عدّاد في sessionStorage: ثلاث إعادات تلقائية
      على الأكثر في الجلسة (التبويب). عند السقف لا إعادة، وسطر واحد في console يقول السبب؛ الصفحة
      تبقى تعمل بالحزمة المحمّلة حتى يعيد المستخدم التحميل بيده. التخزين المحجوب يُحرس كما في (2):
      يُقرأ العدّاد صفراً ولا يُكتب، فيبقى علَم الذاكرة (إعادة واحدة لكل صفحة) هو الحدّ كما كان. */
const KEY = "tanfs.swReloadAt";
const WINDOW_MS = 10_000;
const COUNT_KEY = "tanfs.swReloadCount";
export const MAX_RELOADS_PER_SESSION = 3;

export function installSwReload(win = window) {
  const sw = win.navigator && win.navigator.serviceWorker;
  if (!sw) return false;
  const hadController = !!sw.controller;
  let reloaded = false;
  let capNoted = false;
  sw.addEventListener("controllerchange", () => {
    if (!hadController || reloaded) return;
    let last = 0;
    try { last = Number(win.sessionStorage.getItem(KEY)) || 0; } catch { /* تخزين محجوب */ }
    if (Date.now() - last < WINDOW_MS) return;
    let count = 0;
    try { count = Number(win.sessionStorage.getItem(COUNT_KEY)) || 0; } catch { /* تخزين محجوب */ }
    if (count >= MAX_RELOADS_PER_SESSION) {
      if (!capNoted) {
        capNoted = true;
        (win.console || console).warn(
          `[sw-reload] لا إعادة تحميل تلقائية: بلغت هذه الجلسة ${count} إعادات بسبب تبدّل عامل الخدمة (السقف ${MAX_RELOADS_PER_SESSION}). ` +
          "الصفحة تبقى على الحزمة المحمّلة؛ أعد التحميل يدوياً لتحميل الأحدث."
        );
      }
      return;
    }
    reloaded = true;
    try { win.sessionStorage.setItem(KEY, String(Date.now())); } catch { /* تخزين محجوب */ }
    try { win.sessionStorage.setItem(COUNT_KEY, String(count + 1)); } catch { /* تخزين محجوب */ }
    win.location.reload();
  });
  return true;
}
