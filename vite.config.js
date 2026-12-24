import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // manifest: false لأن manifest.webmanifest ملف ثابت في public/
      // وليس مولَّداً — هكذا هو في النسخة المنشورة حرفياً.
      manifest: false,
      registerType: "autoUpdate",
      injectRegister: "script",
      workbox: {
        globPatterns: ["**/*.{js,css,html}", "fonts/*.woff2"],
        // push-sw.js ملف .js في public/ فيلتقطه النمط أعلاه.
        // تخزينه مؤقتاً يعني أن تحديثه لاحقاً لا يصل الجهاز، ويجعل
        // قائمة التخزين المسبق تختلف عن النسخة المنشورة. يُستثنى.
        globIgnores: ["push-sw.js", "privacy.html", "terms.html", "ads.html", "ads.js"],
        // KANAF-ORD-0032 §2: الصفحتان القانونيتان (من tanfs-site) تُجلبان من الشبكة دائماً.
        // vite-plugin-pwa يسجّل NavigationRoute إلى index.html لكل تنقّل ما لم يُضبط غير ذلك،
        // ومسار التخزين المسبق كان وحده يسبقه إليهما. فبعد استثنائهما من التخزين المسبق
        // يلزم استثناؤهما من مسار التنقّل أيضاً، وإلا ردّ العامل بقشرة التطبيق بدلهما.
        // workbox يطابق pathname + search، فيُقبل ما بعد ".html" استعلامٌ أو لا شيء.
        navigateFallbackDenylist: [/^\/(?:privacy|terms|ads)\.html(?:\?|$)/],
        clientsClaim: true,
        skipWaiting: true,
        cleanupOutdatedCaches: true,
      },
    }),
  ],
});
