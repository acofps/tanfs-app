/* ============================================================
   كنف — عامل خدمة الإشعارات (Web Push)

   المكان: مجلد public/ في مشروع kanaf-app، فيُنسخ إلى جذر الموقع
   عند البناء ويصير متاحاً على https://app.tanfs.net/push-sw.js

   ------------------------------------------------------------
   لماذا ملف مستقل ولا نستخدم عامل الـPWA الموجود
   ------------------------------------------------------------
   vite-plugin-pwa يعمل هنا بنمط generateSW، فيولّد عامل Workbox
   للتخزين المؤقت لا يستمع لحدث push إطلاقاً. الاشتراك عليه ينجح،
   والخادم يرسل بنجاح، ولا يظهر إشعار واحد — وهو بالضبط نوع الفشل
   الصامت الذي تتجنّبه هذه المرحلة.

   تحويل الإعداد إلى injectManifest كان سيحل المشكلة أيضاً، لكنه
   يغيّر طريقة بناء التطبيق كلها من أجل ميزة واحدة. هذا الملف
   يُسجَّل بنطاق /push/ منفصل، فلا يتعارض مع عامل الـPWA ولا يلمس
   تخزينه المؤقت ولا إعداد البناء.

   ⚠️ لا تضع فيه أي منطق تخزين مؤقت. مهمته حدثان فقط.
   ============================================================ */

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { title: "تنفّس بحرية", body: event.data ? event.data.text() : "" };
  }

  const title = payload.title || "تنفّس بحرية";
  const options = {
    body: payload.body || "",
    // KANAF-ORD-0026 ب-1: المسار الصحيح هو /icons/ — "/icon-192.png" لم يوجد قط، وعلى Render
    // تعيد قاعدة إعادة الكتابة index.html مكانه، فيصل العامل صفحةً بدل صورة.
    icon: "/icons/icon-192.png",
    // الشارة يرسمها Android من قناة الشفافية وحدها (صورة ظلّية أحادية اللون). icon-192 خلفيته
    // شفافة (71% من بكسلاته)، فتخرج منه صورة الشعار. أما icon-512-maskable وapple-touch-icon
    // فمعتمان كلياً، فيخرج منهما مربع أبيض. و192 أصغر المتاح، والشارة تُعرض صغيرة.
    badge: "/icons/icon-192.png",
    dir: "rtl",
    lang: "ar",
    // tag يمنع تكدّس إشعارات متطابقة على شاشة القفل: الإشعار الجديد
    // يحل محل السابق من نفس الحملة بدل أن يُضاف تحته.
    tag: payload.tag || "kanaf-notification",
    data: { url: payload.url || "/" },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || "/";

  /* يركّز نافذة كنف المفتوحة إن وُجدت بدل فتح ثانية. المستخدم الذي
     يضغط إشعاراً وعنده التطبيق مفتوح يتوقع أن يرجع إليه، لا أن
     يجد نسخة ثانية بحالة فارغة. */
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if (client.url.includes(self.location.origin) && "focus" in client) return client.focus();
      }
      return self.clients.openWindow(target);
    })
  );
});
