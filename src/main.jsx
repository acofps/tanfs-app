import React from "react";
import { createRoot } from "react-dom/client";
import App from "./wellness-companion.jsx";
import "./index.css";
import { installSwReload } from "./sw-reload.js";

// قبل الرسم: يلتقط هل كان للصفحة عامل خدمة عند تحميلها (KANAF-ORD-0026 B-4).
installSwReload();

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
