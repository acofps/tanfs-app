# شجرة مصدر تطبيق «تنفّس» — المعدَّلة

**الأساس:** لقطة مصدر `kanaf-app` عند `f27a2761323959c9388d7a502475d081dde3cb15`
من أرشيف التسليم **KANAF-DLV-0004** — وليست رأس المستودع.

⚠️ عند توفّر الوصول إلى مستودع `kanaf-app`: قد يكون فيه ما هو **أحدث** من
هذه اللقطة. فالواجب **دمج** هذه التغييرات هناك، لا استبدال الشجرة بها.

## ما عُدِّل هنا

- `src/wellness-companion.jsx` — 70 موضعاً للاسم العربي · صورتا الشعار
  (صارت العلامة صورة والاسم نصاً) · لوحة الألوان الفاتحة والداكنة ·
  سياسة الخصوصية · اسم ملف تصدير البيانات.
- `index.html` — العنوان والوصف و`theme-color` بوضعين.
- `public/` — `manifest.webmanifest` والأيقونات و`favicon.svg`
  و`apple-touch-icon.png` (أُضيفت هنا؛ لم تكن في اللقطة).
- `public/push-sw.js` — تعليق النطاق فقط.

## ما لم يُمسّ

`API_BASE = https://kanaf-server.onrender.com` · `kanaf.auth.v1` ·
`kanaf.catalog.v1` · `kanaf-notification` · مفاتيح المحتوى ·
مراجع `KANAF-ORD-xxxx` في التعليقات.
(وصف لحالة إعادة التسمية وقتها. ثم صار `API_BASE` هو
`https://api.tanfs.net` في KANAF-ORD-0024.)
وموضع واحد لكلمة «كنف» بقي عمداً: تعليق تاريخي يوثّق تسلسل التسمية.

## البناء

```
npm ci && npx vite build
vite v5.4.21 · 1511 modules · built in 11.16s
dist/assets/index-BJVRnADM.js  670.52 kB (gzip 208.57)
dist/assets/index-BAm5stYE.css  12.92 kB (gzip 3.48)
```

الناتج هو ما رُفع على `app.tanfs.net` في 2026-11-20 (KANAF-REL-0002).
(تاريخ: ذلك رفع يدوي متقادم. النشر اليوم آلي على Render من `main` —
انظر «البناء والنشر» في `README-البناء.md`.)
