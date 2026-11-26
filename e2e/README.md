# اختبارات E2E لتطبيق كنف (Chromium عبر Playwright)

تشغّل التطبيق مبنياً من رأس المستودع الحالي على خادم كنف محلي متصل بقاعدة **معزولة**
(test-support/ في مستودع الخادم)، بمزودات وهمية وحسابات اصطناعية. كل طلب يغادر الجهاز يُجهَض
داخل المتصفح (حاجز ثانٍ بعد حارس الخادم)، والنتيجة تُفحص في Z.

## مرة واحدة
    (cd kanaf-server && npm ci && SUPERUSER_URL=<عنوان superuser للعنقود المعزول>/postgres node test-support/setup-isolated-db.mjs)
    (cd kanaf-app && npm ci && cd e2e && npm ci)
لا تُبقِ `SUPERUSER_URL` مصدَّراً بعد الإعداد (الحارس يرفضه — test-support/README.md).

## التشغيل
    node e2e/run-all.mjs                 # كل المجموعات في e2e/suites.json
    node e2e/run-all.mjs e2e-b04-sync    # مجموعة بعينها

المشغّل يختار منفذين حرين، ويبني التطبيق من HEAD (شجرة متتبَّعة نظيفة وإلا يرفض)، ويُنشئ قاعدة جديدة
لكل مجموعة ويبذرها ويطبّق fixture اعتماد المحتوى عبر الحارس (`test-support/fixture-sql.mjs`)، ثم يشغّل
المجموعة بمهلة، ويحفظ في `e2e/results/<run-id>/`: سجلاً خاماً كاملاً لكل مجموعة (`raw/<suite>.log` بما فيه
PAGEERROR و stderr)، وسجلات التجهيز والخادم، وبصمة البناء، و`summary.json`/`summary.txt` (المتوقع، المنفَّذ،
الناجح، الفاشل، غير المنفَّذ، رمز كل مجموعة). **رمز الخروج الكلي غير صفري عند أي فشل.**
الإيقاف لا يمس إلا عمليات هذا التشغيل (مجموعات عمليات موسومة بـ`KANAF_E2E_RUN_ID`)، فتشغيلان متزامنان لا يتداخلان.

المتغيرات (اختيارية): `KANAF_SERVER_DIR` (افتراضي `../kanaf-server` بجانب التطبيق)، `KANAF_APP_DIR`،
`KANAF_E2E_RESULTS`، `KANAF_E2E_SUITE_TIMEOUT` (600ث)، `KANAF_E2E_READY_TIMEOUT` (60ث)، `KANAF_E2E_RUN_ID`،
`KANAF_E2E_CHROMIUM` (متصفح بعينه؛ وإلا متصفح Playwright المثبّت)، `KANAF_E2E_PDF_CHROME` (متصفح PDF للخادم).

## صدق النتيجة
- خطأ صفحة غير متوقع (`pageerror`) يُفشل المجموعة عبر `finish(R)` في `lib.mjs` (الفحص P0). الاستثناء
  محدود بـ`allowPageError(نمط، معرّف الفحص، السبب)` ولا يُستعمل حالياً في أي مجموعة.
- اختبارات المشغّل نفسه (مجموعات اصطناعية: نجاح، خروج 7، مهلة، pageerror، فشل تجهيز/بناء، مجموعة مفقودة،
  تشغيلان متزامنان): `node e2e/selftest/run-selftest.mjs`.

كل سجل يبدأ بسطر `REVISION kanaf-server=… kanaf-app=… dist-e2e=…`؛ المرجع يقرؤه (tools/record-e2e.mjs).
