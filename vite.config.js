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
        globPatterns: ["**/*.{js,css,html}"],
        // push-sw.js ملف .js في public/ فيلتقطه النمط أعلاه.
        // تخزينه مؤقتاً يعني أن تحديثه لاحقاً لا يصل الجهاز، ويجعل
        // قائمة التخزين المسبق تختلف عن النسخة المنشورة. يُستثنى.
        globIgnores: ["push-sw.js"],
        clientsClaim: true,
        skipWaiting: true,
        cleanupOutdatedCaches: true,
      },
    }),
  ],
});
