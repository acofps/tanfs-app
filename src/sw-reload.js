/* KANAF-ORD-0026 B-4 — إعادة تحميل واحدة حين يتسلّم عامل خدمة جديد الصفحة.

   الإعداد: generateSW مع skipWaiting + clientsClaim. عند النشر يتفعّل العامل الجديد ويتسلّم
   الصفحة المفتوحة فوراً، لكن الصفحة تبقى تشغّل الحزمة القديمة المحمَّلة في الذاكرة (بعنوان
   الخادم المخبوز فيها). وفتح التطبيق بعد النشر يخدمه العامل القديم من التخزين المسبق، فيحتاج
   المستخدم إعادة تحميل ثانية ليرى النسخة الجديدة. هنا تُعاد الصفحة مرة واحدة عند controllerchange.

   فخّان محروسان:
   1) التثبيت الأول: clientsClaim يطلق controllerchange في أول زيارة أيضاً (من لا عامل إلى عامل).
      الصفحة إذن مخدومة من الشبكة وحزمتها هي الأحدث، فلا إعادة. الشرط: كان للصفحة عامل عند تحميلها.
   2) الحلقة: إعادة واحدة لكل صفحة (علَم في الذاكرة)، ولا إعادة ثانية إن كانت آخر إعادة لهذا
      السبب قبل أقل من 10 ثوانٍ (sessionStorage) — فلو تكرّر الحدث بعد الإعادة لا تدور الصفحة. */
const KEY = "tanfs.swReloadAt";
const WINDOW_MS = 10_000;

export function installSwReload(win = window) {
  const sw = win.navigator && win.navigator.serviceWorker;
  if (!sw) return false;
  const hadController = !!sw.controller;
  let reloaded = false;
  sw.addEventListener("controllerchange", () => {
    if (!hadController || reloaded) return;
    let last = 0;
    try { last = Number(win.sessionStorage.getItem(KEY)) || 0; } catch { /* تخزين محجوب */ }
    if (Date.now() - last < WINDOW_MS) return;
    reloaded = true;
    try { win.sessionStorage.setItem(KEY, String(Date.now())); } catch { /* تخزين محجوب */ }
    win.location.reload();
  });
  return true;
}
