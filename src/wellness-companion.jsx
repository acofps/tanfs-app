import React, { useState, useRef, useEffect, useLayoutEffect, useContext, createContext } from "react";
import { flushSync } from "react-dom";
import {
  MessageCircle, ClipboardList, Activity, Phone, AlertTriangle,
  Send, Moon, BatteryMedium, Smile, ShieldAlert, ChevronLeft, ChevronRight, Info, Loader2,
  User, Mail, Lock, LogOut, Sparkles, Target, Eye, EyeOff,
  Wind, BookOpen, Share2, Copy, Trash2, Bell, KeyRound,
  Tag, TrendingUp, Check, X, PenLine,
  Instagram, MessageSquare, Sun, Pencil, Save, History, Camera, Crown, Receipt, Flag,
  Users, Calendar, ListChecks, MapPin, Plus,
  Lightbulb, Zap, Puzzle, RotateCcw, Search,
  Compass, TrendingDown, ThumbsUp, Footprints, CloudOff,
  Map, Milestone, PauseCircle, BadgeCheck,
  NotebookPen,
} from "lucide-react";
// وضع المتجر — KANAF-ORD-0017 §5. يُحسب مرة واحدة قبل أول رسم (src/storeMode.js).
import { STORE_MODE } from "./storeMode.js";
import { adsConsent, saveAdsConsent, adsPlatforms, startAds, adsSignup, rememberPurchase, confirmPurchase } from "./ads.js";

/* Simple X (formerly Twitter) glyph — lucide has no X logo, and we avoid
   reproducing the official trademarked artwork, so this is a plain
   wordmark-style glyph sized to match the other lucide icons. */
function XLogo({ size = 22, color = "#000000" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <path
        d="M4 4 L20 20 M20 4 L4 20"
        stroke={color}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

/* Simple generic chat-bubble glyph used to represent WhatsApp sharing —
   not a reproduction of the official trademarked logo. */
function WhatsAppLogo({ size = 22, color = "#25D366" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <path
        d="M12 3a9 9 0 0 0-7.75 13.5L3 21l4.65-1.22A9 9 0 1 0 12 3Z"
        stroke={color}
        strokeWidth="1.8"
      />
      <path d="M8.5 8.7c.3-.7.8-.7 1.1-.7h.5c.2 0 .4.1.5.4l.7 1.7c.1.2 0 .5-.1.6l-.6.6c-.2.2-.2.4-.1.6.4.8 1.5 1.9 2.3 2.3.2.1.4.1.6-.1l.6-.6c.2-.2.4-.2.6-.1l1.7.7c.3.1.4.3.4.5v.5c0 .3 0 .8-.7 1.1-.7.3-1.9.5-3.5-.6-1.6-1.1-2.8-2.3-3.9-3.9-1.1-1.6-.9-2.8-.6-3.5Z" fill={color} />
    </svg>
  );
}

/* Simple lowercase-"f" glyph used to represent Facebook sharing — not a
   reproduction of the official trademarked logo mark. */
function FacebookLogo({ size = 22, color = "#1877F2" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="9" stroke={color} strokeWidth="1.8" />
      <path d="M13.5 8.5h1.2V6.3h-1.4c-1.6 0-2.6 1-2.6 2.6v1.3H9.3v2.2h1.4V18h2.2v-5.6h1.5l.3-2.2h-1.8V9.2c0-.5.2-.7.7-.7Z" fill={color} />
    </svg>
  );
}

/* ---------------------------------------------------------
   Design tokens (see thinking: calm sky/indigo, blended together,
   crisis red reserved ONLY for the emergency panel) — light + dark
--------------------------------------------------------- */
const LIGHT = {
  bg: "#FAF9FC",
  surface: "#FFFFFF",
  surfaceAlt: "#F3F1F7",
  ink: "#1C1626",
  muted: "#5B5168",
  primary: "#8D79A3",
  primaryDark: "#735890",
  accent: "#B48B25",
  accentSoft: "#F7F0DF",
  crisis: "#B23B32",
  crisisSoft: "#F6E0DD",
};

const DARK = {
  bg: "#1A1223",
  surface: "#241B2F",
  surfaceAlt: "#2E2440",
  ink: "#EDE7F3",
  muted: "#A79BB5",
  primary: "#A68EC0",
  primaryDark: "#C9B8DD",
  accent: "#EACD86",
  accentSoft: "#3D3324",
  crisis: "#FF9186",
  crisisSoft: "#3A2220",
};

const ThemeContext = createContext(LIGHT);
const useT = () => useContext(ThemeContext);

const FONT = "'IBM Plex Sans Arabic','Tajawal','Segoe UI',Tahoma,Arial,sans-serif";

// The real backend — email verification, payments, and سند chat all
// go through this. Update if the backend ever moves to a different host.
/* الافتراضي هو عنوان الإنتاج: api.tanfs.net (KANAF-ORD-0024،
   KANAF-MIG-0001 — الخادم في Render فرانكفورت). بناء الإنتاج بأمره
   المعتاد وبلا أي متغير بيئة ينادي هذا العنوان. VITE_API_BASE يُضبط
   فقط لبناء اختبار محلي (خادم على قاعدة معزولة) — KANAF-ORD-0001 G1. */
const API_BASE = (import.meta.env && import.meta.env.VITE_API_BASE) || "https://api.tanfs.net";

/* ============================================================
   طبقة المصادقة — تحل محل الدخول الوهمي

   ما كان قبلها:
     • تسجيل الدخول ما يمر بالخادم إطلاقاً. أي بريد وأي ٦ أحرف
       يدخّلك بهوية صاحب ذلك البريد، و verified: true مكتوبة يدوياً.
     • التسجيل ينادي /api/send-code و /api/verify-code، وكلاهما
       محذوف من الخادم منذ ٧ أغسطس — فيرد ٤٠٤، ويلتقطه catch واحد
       يعرض «تأكد من اتصالك بالإنترنت» لكل أنواع الفشل.

   الرمز في ترويسة Authorization لا في كوكي: التطبيق على
   app.tanfs.net والخادم على api.tanfs.net — أصلان مختلفان، فنداء
   الخادم نداء عبر الأصول (CORS) لا يحمل كوكي بلا credentials.
   (حين اتُّخذ هذا القرار كان التطبيق على app.kanaf.me والخادم على
   onrender.com، أي موقعين مختلفين أيضاً.)
   ============================================================ */
const TOKENS_KEY = "kanaf.auth.v1";

function loadTokens() {
  try { return JSON.parse(window.localStorage.getItem(TOKENS_KEY) || "null"); } catch { return null; }
}
function saveTokens(t) {
  try { window.localStorage.setItem(TOKENS_KEY, JSON.stringify(t)); } catch {}
}
function clearTokens() {
  try { window.localStorage.removeItem(TOKENS_KEY); } catch {}
}

/* مهلة كل طلب — KANAF-ORD-0002 B-04. بلا مهلة كان طلب على شبكة متقطعة
   يعلق بلا نهاية فلا يظهر نجاح ولا فشل. وانتهاء المهلة ليس فشلاً مؤكداً:
   قد تكون الكتابة وصلت الخادم وضاع الرد — فيُعلَّم timeout لا offline. */
const REQUEST_TIMEOUT_MS = 20000;

async function rawRequest(path, { method = "GET", body, token, timeoutMs = REQUEST_TIMEOUT_MS } = {}) {
  const ctl = typeof AbortController === "function" ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), timeoutMs) : null;
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      /* Content-Type مع الجسم وحده — KANAF-ORD-0030 §3. بلا جسم لا معنى له (الخادم يعطي req.body = {}
         بوجوده وغيابه)، ووجوده يجعل كل GET «غير بسيط» فيسبقه طلب تمهيدي OPTIONS. الشرط نفسه شرط body أدناه. */
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: ctl ? ctl.signal : undefined,
    });
  } catch {
    clearTimeout(timer);
    if (ctl && ctl.signal.aborted) return { ok: false, offline: false, timeout: true, status: 0, data: {} };
    // انقطاع شبكة حقيقي — وهذا وحده ما يستحق رسالة «تأكد من اتصالك».
    return { ok: false, offline: true, status: 0, data: {} };
  }
  let data = null;
  try { data = await res.json(); } catch {}
  clearTimeout(timer);
  return { ok: res.ok, offline: false, status: res.status, data: data || {} };
}

/* ============================================================
   أول تحميل بعد نوم الخادم — KANAF-ORD-0021 §2.

   الخادم على Render ينام بعد خمول، وأول طلب يوقظه فيتأخر رده أو
   يفشل اتصاله. فكان أول زائر بعد الخمول يرى «ما قدرنا نحمّل المحتوى»
   والخادم في طريقه إلى العمل.

   طلبا الإقلاع (الكتالوج واستعادة الجلسة) يُعادان بصمت حين يفشلان
   بانتهاء المهلة أو انقطاع الشبكة فقط: ثلاث إعادات على الأكثر بعد
   ٢ ثم ٤ ثم ٨ ثوانٍ، والشاشة على مؤشر التحميل. ردّ من الخادم نفسه
   (4xx أو 5xx) حالة حقيقية لا تُعاد، وتُعرض كما هي.
   ============================================================ */
const FIRST_LOAD_RETRY_DELAYS_MS = [2000, 4000, 8000];
const isColdStartFailure = (r) => !r.ok && r.status === 0 && Boolean(r.offline || r.timeout);
async function withFirstLoadRetry(call, delays = FIRST_LOAD_RETRY_DELAYS_MS) {
  let r = await call();
  for (const ms of delays) {
    if (!isColdStartFailure(r)) return r;
    await new Promise((done) => setTimeout(done, ms));
    r = await call();
  }
  return r;
}

/** يجدّد الجلسة بصمت. رمز التجديد يُدوَّر عند كل استخدام.

    طيران واحد فقط (KANAF-ORD-0001 X05): الخادم صار يقبل رمز التجديد
    مرة واحدة حتى تحت التزامن، وشاشة تطلق عدة نداءات معاً بعد انتهاء
    رمز الوصول كانت سترسل كلها نفس رمز التجديد — فيفوز واحد ويُطرد
    المستخدم بالبقية. الآن ينتظر الجميع نفس التجديد. */
let refreshInFlight = null;
function refreshSession() {
  if (!refreshInFlight) {
    refreshInFlight = refreshSessionOnce().finally(() => { refreshInFlight = null; });
  }
  return refreshInFlight;
}
async function refreshSessionOnce() {
  const t = loadTokens();
  if (!t || !t.refreshToken) return null;
  const r = await rawRequest("/api/auth/refresh", { method: "POST", body: { refreshToken: t.refreshToken } });
  if (!r.ok || !r.data.accessToken) { clearTokens(); return null; }
  const next = { accessToken: r.data.accessToken, refreshToken: r.data.refreshToken || t.refreshToken };
  saveTokens(next);
  return next;
}

/**
 * نداء الخادم. مع auth: true يرفق الرمز، وعند انتهائه يجدّد مرة
 * واحدة ويعيد المحاولة — فلا يُطرد المستخدم لشاشة الدخول كل ربع ساعة.
 */
async function api(path, { method = "GET", body, auth = false } = {}) {
  const t = auth ? loadTokens() : null;
  let r = await rawRequest(path, { method, body, token: t ? t.accessToken : undefined });
  if (auth && r.status === 401 && r.data.error === "token_expired") {
    const fresh = await refreshSession();
    if (fresh) r = await rawRequest(path, { method, body, token: fresh.accessToken });
  }
  return r;
}

/* ============================================================
   طلب موثَّق بجسم غير JSON.

   api() أعلاه يرسل ويستقبل JSON وحده. والصورة بايتات خام، فتحتاج
   هذا الطريق — وهو يكرّر منطق التجديد الصامت عند 401 بدل أن
   يفترض أن الرمز صالح.
   ============================================================ */
async function authedFetch(path, init = {}) {
  const t = loadTokens();
  if (!t) return null;
  const go = (token) =>
    fetch(`${API_BASE}${path}`, {
      ...init,
      headers: { ...(init.headers || {}), Authorization: `Bearer ${token}` },
    }).catch(() => null);

  let res = await go(t.accessToken);
  if (res && res.status === 401) {
    const fresh = await refreshSession();
    if (fresh) res = await go(fresh.accessToken);
  }
  return res;
}

/* ------------------------------------------------------------
   الصورة الشخصية.

   ------------------------------------------------------------
   لماذا تُصغَّر في المتصفح قبل الرفع
   ------------------------------------------------------------
   صورة الجوال اليوم تتجاوز ثلاثة ميغابايت. ورفعها كما هي يعني
   حمولة تُرفض (حدّ الخادم نصف ميغابايت)، وتخزيناً بلا داعٍ،
   وبطئاً في كل عرض.

   وللتصغير أثر أمني مجاني: الناتج بايتات **جديدة** رسمها المتصفح
   على canvas، فتذهب معها بيانات EXIF كاملةً — ومنها إحداثيات
   المكان الذي التُقطت فيه — وأي حمولة مدسوسة في ملف متعدد الصيغ.
   والخادم لا يبني على ذلك: يفحص البايتات الافتتاحية بنفسه.

   والقصّ مربّع من المنتصف لأن الصورة تُعرض دائرية.
   ------------------------------------------------------------ */
const AVATAR_SIDE = 256;

function downscaleImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const side = Math.min(img.width, img.height);
      const sx = (img.width - side) / 2;
      const sy = (img.height - side) / 2;
      const canvas = document.createElement("canvas");
      canvas.width = AVATAR_SIDE;
      canvas.height = AVATAR_SIDE;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, sx, sy, side, side, 0, 0, AVATAR_SIDE, AVATAR_SIDE);
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("encode_failed"))),
        "image/jpeg",
        0.82
      );
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("not_an_image")); };
    img.src = url;
  });
}

async function uploadAvatar(blob) {
  const res = await authedFetch("/api/me/avatar", {
    method: "PUT",
    headers: { "Content-Type": blob.type || "image/jpeg" },
    body: blob,
  });
  if (!res) return { ok: false, error: "offline" };
  const data = await res.json().catch(() => ({}));
  return res.ok ? { ok: true, data } : { ok: false, status: res.status, error: data.error };
}

/* حفظ إعداد الملف الأول — KANAF-ORD-0002 B-01. كانت الفئة العمرية والجنس
   والصورة تبقى في حالة React وتضيع مع أول تحديث صفحة. الآن عبر نفس مساري
   الملف الشخصي (PATCH /api/me/profile، PUT /api/me/avatar) وبنفس القيم
   المقبولة؛ والنتيجة صادقة: فشل الحفظ يظهر ولا يُكمل كأنه حُفظ. */
async function saveInitialProfile({ ageRange, gender, photoFile }) {
  const r = await api("/api/me/profile", { method: "PATCH", body: { ageRange, gender }, auth: true });
  if (!r.ok) {
    if (r.timeout) return { ok: false, message: "انقطع الرد قبل ما يتأكد الحفظ. أعد المحاولة." };
    if (r.offline) return { ok: false, message: "ما قدرنا نتصل بالخادم. تأكد من اتصالك وأعد المحاولة." };
    return { ok: false, message: "تعذّر حفظ بياناتك. أعد المحاولة." };
  }
  if (photoFile) {
    let blob;
    try { blob = await downscaleImage(photoFile); } catch {
      return { ok: false, partial: true, message: "انحفظت الفئة العمرية والجنس، لكن تعذّرت قراءة الصورة. تقدر تضيفها من ملفك الشخصي." };
    }
    const u = await uploadAvatar(blob);
    if (!u.ok) return { ok: false, partial: true, message: "انحفظت الفئة العمرية والجنس، لكن ما انرفعت الصورة. تقدر ترفعها من ملفك الشخصي." };
  }
  return { ok: true };
}

/* الصورة تُجلب بالرمز ثم تُعرض من الذاكرة.

   ولا يمكن وضع المسار في src مباشرة: وسم <img> لا يرسل ترويسة
   Authorization، وتطبيق المستخدم يصادق برمز Bearer لا بكوكي.
   (لوحة الإدارة تختلف: تُخدَم من نفس أصل الخادم وتصادق بكوكي،
   فوسم img يعمل فيها مباشرة.) نفس علّة فتح الفاتورة أعلاه. */
async function fetchAvatarObjectUrl() {
  const res = await authedFetch("/api/me/avatar");
  if (!res || !res.ok) return null;
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

/**
 * يفتح ملف الفاتورة الضريبية.
 *
 * لا يمكن استخدام رابط مباشر: المسار محمي بترويسة Authorization،
 * ووسم <a href> لا يرسل ترويسات. فنجلب الملف بالرمز ثم نفتحه من
 * الذاكرة.
 */
async function openInvoicePdf(invoiceId, filename) {
  if (STORE_MODE) return { ok: false, offline: false, status: 0, data: {} }; // A9
  const t = loadTokens();
  if (!t) return { ok: false, offline: false, status: 401, data: {} };
  let res = await fetch(`${API_BASE}/api/payments/invoices/${invoiceId}/pdf`, {
    headers: { Authorization: `Bearer ${t.accessToken}` },
  }).catch(() => null);

  if (res && res.status === 401) {
    const fresh = await refreshSession();
    if (fresh) {
      res = await fetch(`${API_BASE}/api/payments/invoices/${invoiceId}/pdf`, {
        headers: { Authorization: `Bearer ${fresh.accessToken}` },
      }).catch(() => null);
    }
  }
  if (!res || !res.ok) return { ok: false, offline: !res, status: res ? res.status : 0, data: {} };

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${filename || "invoice"}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // الإفراج بعد بدء التنزيل — الإلغاء الفوري يقطعه في بعض المتصفحات.
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return { ok: true };
}

/** رسالة عربية واضحة لكل خطأ يرده الخادم — لا «تأكد من اتصالك» للجميع. */
function authErrorMessage(r) {
  if (r.offline) return "ما قدرنا نتصل بالخادم. تأكد من اتصالك وحاول مرة ثانية.";
  const e = r.data && r.data.error;
  const map = {
    invalid_credentials: "البريد أو كلمة المرور غير صحيحة.",
    account_suspended: "هذا الحساب معلّق حالياً. تواصل معنا من صفحة «تواصل معنا».",
    email_not_verified: "لازم تأكد بريدك أول.",
    invalid_email: "تأكد من صيغة البريد.",
    password_too_short: "كلمة المرور لازم 8 خانات على الأقل.",
    password_too_long: "كلمة المرور طويلة زيادة. اختصرها شوي.",
    password_too_common: "كلمة المرور سهلة التخمين. اختر وحدة أقوى.",
    name_required: "اكتب اسمك (حرفين على الأقل).",
    must_confirm_adult: "لازم تؤكد أن عمرك 18 سنة فأكثر.",
    must_agree_policy: "لازم توافق على سياسة الخصوصية.",
    incorrect: "الكود غير صحيح. تأكد وحاول مرة ثانية.",
    expired: "الكود انتهت صلاحيته. اطلب كود جديد.",
    too_many_attempts: "حاولت مرات كثيرة. اطلب كود جديد.",
    no_active_code: "ما فيه كود فعّال. اطلب كود جديد.",
    // KANAF-ORD-0042 §1: الكود مربوط بكلمة المرور التي طُلب بها. لا يصل هذا الرد إلا من معه الكود.
    password_mismatch: "هذا الكود طُلب بكلمة مرور غير اللي كتبتها. اطلب كود جديد من «إعادة إرسال الكود» وأكّد بكلمة مرورك.",
    password_required: "اكتب كلمة المرور اللي سجّلت بها ثم أكّد.",
    cooldown: "انتظر شوي قبل ما تطلب كود جديد.",
    too_many_requests: "محاولات كثيرة. انتظر شوي وحاول مرة ثانية.",
    account_locked: "الحساب مقفل مؤقتاً بسبب محاولات كثيرة. جرّب بعد ربع ساعة.",
  };
  if (map[e]) return map[e];
  if (r.status >= 500) return "صار خلل عندنا. حاول بعد شوي.";
  return "ما قدرنا نكمل الطلب. حاول مرة ثانية.";
}


/* ============================================================
   كتالوج المحتوى — من الخادم، لا من هذا الملف.

   ------------------------------------------------------------
   ما كان قبل هذه الطبقة
   ------------------------------------------------------------
   ثلاثة ثوابت مكتوبة يدوياً هنا (JOURNEY_LAUNCH_CONFIG و
   OVERLAY_LAUNCH_CONFIG و NOTEBOOK_LAUNCH_CONFIG) كانت تقرّر ما
   يظهر للمستخدم، ومعها clinical_review_status محفور في تعريف كل
   عنصر بقيمة "review_required".

   نتيجتان:
     • إيقاف رحلة واحدة يحتاج تعديل كود وبناء ورفعاً يدوياً.
     • ودالتا canEnrollInJourney و canOpenNotebook ترفضان كل ما
       ليس "approved" — أي أن الرحلات والدفاتر كلها كانت معروضة
       وغير قابلة للفتح، والرفض صامت بلا رسالة.

   الآن القرار من /api/content/catalog. نصوص المحتوى تبقى هنا؛
   ما انتقل هو الظهور والطبقة وحالة المراجعة.

   ------------------------------------------------------------
   ماذا يحدث عند انقطاع الشبكة
   ------------------------------------------------------------
   يُستخدم آخر كتالوج ناجح المحفوظ في localStorage. ولو لم يوجد،
   لا يُعرض شيء ويظهر خيار إعادة المحاولة — لا يُفتح المحتوى
   افتراضياً. عرض محتوى أوقفه مسؤول لأن الشبكة تعثّرت هو بالضبط
   ما يجب ألا يحدث في تطبيق صحة نفسية.

   الكتالوج لا يحوي أي بيانات شخصية — مفاتيح محتوى وعناوين
   وطبقات فقط — فحفظه في المتصفح لا يسرّب شيئاً.
   ============================================================ */
const CATALOG_KEY = "kanaf.catalog.v1";
let SERVER_CATALOG = null;

try {
  const cached = window.localStorage.getItem(CATALOG_KEY);
  if (cached) SERVER_CATALOG = JSON.parse(cached);
} catch {}

async function fetchCatalog() {
  const r = await withFirstLoadRetry(() => api("/api/content/catalog"));
  if (r.ok && r.data && r.data.types) {
    SERVER_CATALOG = r.data;
    try { window.localStorage.setItem(CATALOG_KEY, JSON.stringify(r.data)); } catch {}
    return { ok: true, fresh: true };
  }
  return { ok: Boolean(SERVER_CATALOG), fresh: false, offline: r.offline };
}

function catalogLoaded() {
  return Boolean(SERVER_CATALOG && SERVER_CATALOG.types);
}

function contentGate(type, key) {
  if (!catalogLoaded()) return null;
  const byType = SERVER_CATALOG.types[type];
  return (byType && byType[key]) || null;
}

/* الرحلة أو التراكب السياقي — مفتاح واحد يبحث في النوعين، فلا
   يهم كيف مُثّل التراكب في هذا الملف. */
function journeyGate(key) {
  return contentGate("journey", key) || contentGate("overlay", key);
}
function journeyKeyOf(j) {
  return (j && (j.journey_key || j.overlay_key)) || null;
}
function isJourneyPublished(j) {
  return Boolean(journeyGate(typeof j === "string" ? j : journeyKeyOf(j)));
}
function journeyReviewStatus(j) {
  const g = journeyGate(journeyKeyOf(j));
  return g ? g.clinical_review_status : "review_required";
}
function journeyTier(j) {
  const g = journeyGate(journeyKeyOf(j));
  return g ? g.subscription_tier : (j && j.subscription_tier) || "free";
}

function isNotebookPublished(t) {
  return Boolean(contentGate("notebook", typeof t === "string" ? t : t && t.template_key));
}
function notebookReviewStatus(t) {
  const g = contentGate("notebook", t && t.template_key);
  return g ? g.clinical_review_status : "review_required";
}
function notebookTier(t) {
  const g = contentGate("notebook", t && t.template_key);
  return g ? g.subscription_tier : (t && t.subscription_tier) || "free";
}

/* أدوات تنفس: الطبقة من الخادم إن وُجدت، وإلا CBT_ENTITLEMENTS.
   الاحتياطي مهم لأن مفاتيح CBT_ENTITLEMENTS أدق من الكتالوج
   (check_thought_quick مقابل check_thought_deep داخل أداة واحدة). */
function cbtTier(toolId, fallback) {
  const g = contentGate("cbt_tool", toolId);
  return g ? g.subscription_tier : fallback;
}

/* ============================================================
   مزامنة البيانات التشغيلية مع الخادم.

   كل ما يفعله المستخدم كان يعيش في حالة React ويموت مع تحديث
   الصفحة: اليوميات، الفرز، تقدّم الرحلات، الدفاتر، جلسات الأدوات.

   الأثر الأوضح: شرط فتح «بوصلة تنفس» المدفوعة هو
   trackedDays >= 7، والعدّاد يصفّر مع كل تحديث — ميزة مدفوعة
   كان يستحيل الوصول إليها.

   دوال أدناه لا ترمي أبداً: فشل المزامنة لا يجوز أن يقطع على
   المستخدم تمريناً في منتصفه. تُسجَّل في الطرفية وتُعاد المحاولة
   في العملية التالية.
   ============================================================ */
/* مفتاح VAPID يصل كنص base64url، وpushManager.subscribe يطلب
   Uint8Array. تحويل قياسي مطلوب في كل تطبيق Web Push. */
function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/* اليوم التقويمي المحلي بصيغة YYYY-MM-DD.

   لا تُستخدم toISOString() لأنها تحوّل إلى UTC أولاً، فتعطي يوم
   أمس لكل تسجيل بين منتصف الليل والثالثة فجراً بتوقيت الرياض.
   وlocaleDateString("ar-SA") تعطي تاريخاً هجرياً بأرقام عربية. */
function localDateKey(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/* للقراءة عند الدخول فقط (تحميل البيانات). الكتابات تمر بـpersist داخل
   App — KANAF-ORD-0002 B-04: كانت الكتابات هنا تفشل بصمت في console
   بينما تعرض الواجهة «تم الحفظ». */
async function syncSafe(path, opts, label) {
  try {
    const r = await api(path, { ...opts, auth: true });
    if (!r.ok) console.warn(`[sync] ${label} — الخادم رد ${r.status}`, r.data);
    return r;
  } catch (e) {
    console.warn(`[sync] ${label} — تعذّرت المزامنة`, e);
    return { ok: false, offline: true, status: 0, data: {} };
  }
}

/* مفتاح منع التكرار لكتابة منطقية واحدة (الاستبيان، جلسة الأداة، إنشاء
   دفتر): يُولَّد مرة ويُعاد إرساله نفسه عند إعادة المحاولة، فإن كانت
   المحاولة الأولى وصلت الخادم رد بنفس السجل بدل إنشاء ثانٍ. */
function newClientRef() {
  const c = typeof window !== "undefined" ? window.crypto : null;
  if (c && typeof c.randomUUID === "function") return c.randomUUID();
  const b = c.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/* سبب الفشل بلغة المستخدم، وهل إعادة المحاولة آمنة. كل كتابة تمر بـpersist
   إما upsert بطبيعتها أو تحمل clientRef، فإعادتها لا تكرر شيئاً — لكنها
   لا تُعاد تلقائياً: المستخدم يضغط. الدفع والاسترداد والبريد لا تمر من هنا. */
function describeWriteFailure(r) {
  if (r.timeout) return { message: "انقطع الرد قبل ما يتأكد الحفظ — يمكن وصل ويمكن لا. إعادة المحاولة آمنة وما تكرره.", retryable: true };
  // انقطاع الاتصال قد يقع بعد وصول الكتابة (ضاع الرد وحده)، فلا نقول «ما وصل».
  if (r.offline) return { message: "انقطع الاتصال، فما تأكدنا إنه انحفظ. تأكد من اتصالك ثم أعد المحاولة — الإعادة ما تكرره.", retryable: true };
  if (r.status === 401) return { message: "انتهت جلستك. سجّل دخولك من جديد ثم أعد المحاولة.", retryable: true };
  if (r.status === 403 && r.data?.error === "email_not_verified") return { message: "فعّل بريدك أولاً، فالحفظ يحتاج حساباً مفعّلاً.", retryable: true };
  if (r.status === 402 || r.status === 403) return { message: "هذا غير متاح لحسابك الآن، فما انحفظ.", retryable: false };
  if (r.status === 410) return { message: "هذا العنصر انحذف من قبل، فما يمكن حفظه.", retryable: false };
  if (r.status === 409 && r.data?.error === "notebook_conflict") return { message: "الدفتر تغيّر من تبويب أو جهاز ثاني بعد ما فتحته، فما كتبنا فوق النسخة الأحدث. حدّث الصفحة لتحميلها — اللي كتبته هنا باقٍ في هذه الجلسة.", retryable: false };
  if (r.status === 409 && r.data?.error === "journey_stopped") return { message: "أنهيت هذه الرحلة سابقاً، والبدء فيها من جديد غير متاح حالياً.", retryable: false };
  if (r.status === 409 && r.data?.error === "invalid_transition") return { message: "حالة الرحلة في حسابك تغيّرت من مكان ثاني، فما انطبق التغيير. حدّث الصفحة.", retryable: false };
  if (r.status === 404) return { message: "ما لقينا هذا العنصر في حسابك — يمكن انحذف من جهاز ثاني.", retryable: false };
  if (r.status >= 400 && r.status < 500) return { message: "الخادم ما قبل البيانات بصيغتها الحالية، فما انحفظت.", retryable: false };
  return { message: "تعذّر الحفظ من جهة الخادم. حاول بعد شوي.", retryable: true };
}


/* ---------------------------------------------------------
   Crisis keyword detection — a lightweight client-side gate.
   Runs before ANY message reaches the model. If it fires, we
   short-circuit straight to the crisis resource panel.
--------------------------------------------------------- */
const CRISIS_PATTERNS = [
  "انتحار", "اقتل نفسي", "بقتل نفسي", "اذي نفسي", "أؤذي نفسي", "ابي اموت",
  "أبغى أموت", "مافي داعي أعيش", "أفضل أموت", "ماعاد أقدر أكمل", "خلاص تعبت من الحياة",
  "suicide", "kill myself", "end my life", "self harm", "self-harm", "hurt myself",
  "i want to die", "don't want to live", "no reason to live"
];

function containsCrisisSignal(text) {
  if (!text) return false;
  const norm = text.toLowerCase();
  return CRISIS_PATTERNS.some((p) => norm.includes(p.toLowerCase()));
}

/* ---------------------------------------------------------
   PHQ-9 / GAD-7 — validated screening instruments.
   Wording paraphrased in plain Arabic, own phrasing.
--------------------------------------------------------- */
const PHQ9_ITEMS = [
  "قلة الاهتمام أو المتعة بالأشياء اللي كانت تعجبك",
  "الشعور بالحزن أو الإحباط أو انعدام الأمل",
  "صعوبة في النوم، أو النوم أكثر من المعتاد",
  "الشعور بالتعب أو قلة الطاقة",
  "قلة الشهية أو الإفراط في الأكل",
  "الشعور بالسوء تجاه نفسك، أو إنك فاشل، أو أنك خذلت نفسك أو أهلك",
  "صعوبة التركيز في أشياء زي القراءة أو مشاهدة التلفاز",
  "بطء ملحوظ في الحركة أو الكلام، أو العكس — تشتت وقلق حركي زايد",
  "أفكار بإنك أفضل لو مت، أو أفكار بإيذاء نفسك بأي شكل",
];

const GAD7_ITEMS = [
  "الشعور بالعصبية أو القلق أو التوتر",
  "صعوبة في التوقف عن القلق أو التحكم فيه",
  "القلق الزايد حول أشياء مختلفة",
  "صعوبة في الاسترخاء",
  "تململ وصعوبة الجلوس بثبات",
  "سرعة الانزعاج أو العصبية",
  "الشعور بخوف وكأن شيء سيء بيصير",
];

const FREQ_OPTIONS = [
  { v: 0, l: "أبداً" },
  { v: 1, l: "عدة أيام" },
  { v: 2, l: "أكثر من نصف الأيام" },
  { v: 3, l: "كل يوم تقريباً" },
];

function bandFor(kind, score) {
  if (kind === "phq9") {
    if (score <= 4) return { label: "خفيف جداً", tone: "low" };
    if (score <= 9) return { label: "خفيف", tone: "low" };
    if (score <= 14) return { label: "متوسط", tone: "mid" };
    if (score <= 19) return { label: "متوسط إلى شديد", tone: "high" };
    return { label: "شديد", tone: "high" };
  }
  if (score <= 4) return { label: "خفيف جداً", tone: "low" };
  if (score <= 9) return { label: "خفيف", tone: "low" };
  if (score <= 14) return { label: "متوسط", tone: "mid" };
  return { label: "شديد", tone: "high" };
}

/* ---------------------------------------------------------
   PC-PTSD-5 — Primary Care PTSD Screen for DSM-5.
   Public domain (VA National Center for PTSD, not copyrighted).
   Starts with a trauma-exposure gate question; only asks the 5
   symptom items if the person answers yes.
--------------------------------------------------------- */
const PTSD5_GATE_Q = "بحياتك، هل مرّيت بحدث صادم أو مخيف؟ (مثل حادث خطير، اعتداء، كارثة طبيعية، أو موقف هددت فيه حياتك أو حياة شخص قريب منك)";

const PTSD5_ITEMS = [
  "خلال الشهر الماضي، جتك كوابيس عن الحدث أو فكرت فيه وأنت ما تبيه يجيك ببالك",
  "خلال الشهر الماضي، حاولت جاهد ما تفكر فيه أو تجنبت أي شي يذكّرك فيه",
  "خلال الشهر الماضي، كنت متيقظ زيادة، حذر، أو سهل الانزعاج والفزع",
  "خلال الشهر الماضي، حسيت بخدر أو انفصال عن الناس، الأنشطة، أو محيطك",
  "خلال الشهر الماضي، حسيت بالذنب أو لمت نفسك أو غيرك بخصوص الحدث أو نتائجه",
];

function ptsd5Band(score) {
  if (score >= 3) return { label: "الأعراض قد تستدعي تقييم إضافي", tone: "high" };
  return { label: "لم تظهر مؤشرات كافية حالياً", tone: "low" };
}

/* ---------------------------------------------------------
   Rosenberg Self-Esteem Scale — public domain (Rosenberg, 1965).
   10 items, 4-point agreement scale, 5 reverse-scored. Higher
   total = higher self-esteem (unlike the distress scales above).
--------------------------------------------------------- */
const RSES_ITEMS = [
  { text: "بشكل عام، أنا راضٍ عن نفسي", reversed: false },
  { text: "أحياناً أشعر إني ما أساوي شي", reversed: true },
  { text: "أشعر إن عندي عدد من الصفات الجيدة", reversed: false },
  { text: "أقدر أسوي أشياء بنفس جودة أغلب الناس", reversed: false },
  { text: "أشعر إنه ما عندي أشياء كثيرة أفتخر فيها", reversed: true },
  { text: "أحياناً أحس فعلاً إني عديم الفائدة", reversed: true },
  { text: "أشعر إني شخص له قيمة، على الأقل بمستوى مساوٍ للآخرين", reversed: false },
  { text: "أتمنى لو كان عندي احترام أكثر لنفسي", reversed: true },
  { text: "بشكل عام، أميل أحس إني فاشل", reversed: true },
  { text: "عندي نظرة إيجابية تجاه نفسي", reversed: false },
];

const RSES_OPTIONS = [
  { v: 3, l: "موافق بشدة" },
  { v: 2, l: "موافق" },
  { v: 1, l: "غير موافق" },
  { v: 0, l: "غير موافق بشدة" },
];

function rsesBand(score) {
  if (score <= 14) return { label: "منخفض نسبياً", tone: "esteem-low" };
  if (score <= 25) return { label: "ضمن المعدل الطبيعي", tone: "esteem-mid" };
  return { label: "مرتفع", tone: "esteem-high" };
}

/* ---------------------------------------------------------
   Weekly aggregation + quality-of-life plan generation.
   This is intentionally NOT a "treatment plan": it produces
   lifestyle/wellbeing suggestions only, and defers to a
   specialist whenever screening data is moderate/high.
--------------------------------------------------------- */
function computeWeeklyAverages(logs) {
  const week = logs.slice(-7);
  if (week.length === 0) return null;
  const avg = (k) => Math.round((week.reduce((s, l) => s + l[k], 0) / week.length) * 10) / 10;
  return { count: week.length, mood: avg("mood"), sleep: avg("sleep"), energy: avg("energy") };
}


/* ---------------------------------------------------------
   Crisis resources panel (Saudi Arabia)
--------------------------------------------------------- */
/* ---------------------------------------------------------
   Subscription plans + paywall.
   لا فترة تجريبية (قرار المالك 2026-12-22، KANAF-ORD-0050): تنفس+ لمن
   استحقاقه قائم على الخادم وحده.
   ⚠️ تعليق قديم صار كاذباً، صُحِّح في المرحلة 6: كان مكتوباً هنا
   أن «اشترك الآن» مفتاح تجريبي ولا بوّابة دفع موصولة. والواقع منذ
   المرحلة 4 أن الدفع حقيقي عبر ميسر (مدى وبطاقات)، تُنشأ له فاتورة
   ضريبية بترميز ZATCA، ويصل عبر webhook موقَّع. تعليق يصف نظاماً
   لم يعد قائماً أسوأ من لا تعليق: من يقرأه يظن أنه يعدّل عرضاً.
--------------------------------------------------------- */
/* ------------------------------------------------------------
   الباقات تأتي من الخادم — ولا نسخة منها في هذا الملف.

   ⚠️ كان هنا ثابت PLANS مكتوب باليد:

     monthly  29 ﷼ · sixmonth 132 ﷼ · annual 192 ﷼

   وقاعدة البيانات تقول شيئاً آخر:

     monthly  29 ﷼ · 6_months 139 ﷼ · annual 229 ﷼

   فأثران وقعا معاً:

   1. **باقة الستة أشهر لم تكن قابلة للشراء إطلاقاً.** المفتاح
      المرسَل "sixmonth" لا وجود له في subscription_plans، فيرفض
      المسار إنشاء الفاتورة ولا تُفتح صفحة دفع. باقة معروضة للبيع
      ولا يمكن شراؤها.

   2. **السعر المعروض أقل مما يُحصَّل** (192 مقابل 229). إعلان سعر
      أدنى من المبلغ المخصوم مسألة نظامية لا تجميلية.

   والمسار /api/payments/plans جاهز منذ المرحلة 3 ولم يكن أحد
   يناديه: setPlans لم تُستدعَ في الملف كله.

   والآن الأسعار والمدد والمزايا كلها من الخادم، فتغييرها من شاشة
   «الباقات» في اللوحة يسري فوراً بلا بناء ولا رفع. **وما لا يصل
   من الخادم لا يُعرض** — لا سعر افتراضي ولا باقة محفوظة.
   ------------------------------------------------------------ */

/* التواريخ المالية بالتقويم الميلادي — نفس الصيغة المستعملة في
   شاشتَي الاشتراك والفواتير. الوثيقة الضريبية تحمل تاريخها
   الميلادي في الـPDF وفي رمز QR، وعرض هجري بجانبها يجعلهما
   يقولان يومين. */
const fmtGregorian = (v) =>
  v ? new Date(v).toLocaleDateString("ar-SA-u-ca-gregory-nu-latn") : "";

/** يحوّل صفوف الخادم إلى شكل العرض، ويشتقّ ما كان مكتوباً بيد. */
function mapServerPlans(rows) {
  const plans = (rows || []).map((p) => {
    const total = Number(p.price_sar);
    const days = Number(p.duration_days) || 30;
    // الأشهر مشتقّة من المدة لا من الاسم — نفس منطق deriveBillingCycle
    // في الخادم، فلا يختلف العرض عن الفوترة.
    const months = Math.max(1, Math.round(days / 30));
    return {
      id: p.plan_key,
      label: p.name,
      chargeTotal: total,
      cycleDays: days,
      months,
      features: Array.isArray(p.features) ? p.features : [],
      perMonth: months > 1 ? Math.round(total / months) : total,
      note:
        months >= 12 ? `يُدفع ${total} ريال سنوياً`
        : months > 1 ? `يُدفع ${total} ريال كل ${months} أشهر`
        : null,
    };
  });

  /* الشارة تُحسب من الأرقام الواصلة لا تُكتب في الكود.

     وشارة «الأكثر اختياراً» حُذفت عمداً: هي ادعاء عن سلوك عملاء لا
     يملك التطبيق ما يثبته، وكانت مكتوبة ثابتة على باقة بعينها.
     الباقي — «الأفضل قيمة» — قابل للاشتقاق: أقل سعر شهري مكافئ.
     فلو غيّرتَ الأسعار من اللوحة انتقلت الشارة معها بلا تدخّل. */
  if (plans.length > 1) {
    const cheapest = plans.reduce((a, b) => (b.perMonth < a.perMonth ? b : a));
    const dearest = plans.reduce((a, b) => (b.perMonth > a.perMonth ? b : a));
    if (cheapest.perMonth < dearest.perMonth) cheapest.badge = "الأفضل قيمة";
  }
  return plans;
}

/* ---------------------------------------------------------
   شاشة الباقات.

   ⚠️ كان عنوانها **مكتوباً ثابتاً**: «انتهت فترتك التجريبية» —
   وتُستعمل نفسها في ثلاثة مواضع، منها شاشة «تغيير الباقة» التي
   يفتحها مشترك دافع. فكان أعلى الشاشة يعلن انتهاء تجربة لمن دفع
   فعلاً، وهو العطب الموصوف في المرحلة 6.

   والعنوان الآن يتبع الحالة الحقيقية القادمة من
   /api/payments/subscription، والباقة الحالية مميّزة بوضوح.

   وحُذف من أسفلها نصّ: «🧪 هذا زر تجريبي يفعّل الاشتراك مباشرة —
   الدفع الفعلي يحتاج ربط بوابة دفع». لم يعد صحيحاً منذ المرحلة 3
   (ميسر مربوط وفاتورة ضريبية تصدر)، وكان يقرؤه عميل على وشك الدفع.
--------------------------------------------------------- */
function PaywallScreen({ onSubscribe, plans = [], subscription, entitled, busy, onRetryPlans }) {
  // وضع المتجر (B1): بطاقة محايدة مكان الباقات والأسعار وأزرار الاشتراك وعناوينها (A1، A3، A4).
  // بلا زر ولا ذكر لشراء أو لمكان شراء.
  if (STORE_MODE) return <StoreUnavailableCard />;
  return <PaywallPlans onSubscribe={onSubscribe} plans={plans} subscription={subscription} entitled={entitled} busy={busy} onRetryPlans={onRetryPlans} />;
}

/* B1 — KANAF-ORD-0017 §5. «هذا القسم غير متاح لحسابك حالياً» ولا شيء غيره. */
function StoreUnavailableCard() {
  const T = useT();
  return (
    <div data-testid="store-unavailable" className="rounded-2xl p-6 text-center" style={{ background: T.surface }}>
      <h2 className="font-bold text-base" style={{ color: T.ink }}>غير متاح لحسابك</h2>
      <p className="text-xs mt-2 leading-6" style={{ color: T.muted }}>هذا القسم غير متاح لحسابك حالياً.</p>
    </div>
  );
}

function PaywallPlans({ onSubscribe, plans = [], subscription, entitled, busy, onRetryPlans }) {
  const T = useT();
  const currentId = entitled && subscription ? subscription.planId : null;
  const [selected, setSelected] = useState(null);

  // الاختيار الافتراضي: الباقة الحالية لمن له باقة، وإلا الأفضل قيمة.
  const effectiveSelected =
    selected || currentId || plans.find((p) => p.badge)?.id || plans[0]?.id || null;

  const header = entitled && subscription
    ? {
        title: "باقتك الحالية",
        body: subscription.renewalDate
          ? `أنت مشترك في ${subscription.label || subscription.planId}. تنتهي المدة الحالية في ${fmtGregorian(subscription.renewalDate)}.`
          : `أنت مشترك في ${subscription.label || subscription.planId}.`,
      }
    : subscription
    ? { title: "انتهى اشتراكك", body: "جدّد اشتراكك عشان تكمل مع سند والخطط الأسبوعية وبوصلة تنفس." }
    : { title: "تنفس+", body: "اشترك عشان تفتح سند يومياً، والخطط الأسبوعية، وبوصلة تنفس، وكل الرحلات والدفاتر." };

  return (
    <div className="space-y-4" data-testid="paywall-plans">
      <div className="rounded-2xl p-6 text-center" style={{ background: T.primaryDark }}>
        <Crown size={26} color="#FFD700" className="mx-auto mb-2" />
        <h2 className="text-white font-bold text-base">{header.title}</h2>
        <p className="text-xs mt-1 leading-6" style={{ color: "#D9E7E3" }}>{header.body}</p>
      </div>

      {plans.length === 0 ? (
        /* لا سعر مخترَع ولا باقة محفوظة: إن لم تصل الباقات من الخادم
           تُعرض حالة صريحة. عرض سعر قديم أسوأ من عدم عرض شيء. */
        <div className="rounded-2xl p-5 text-center space-y-3" style={{ background: T.surface }}>
          <p className="text-xs leading-6" style={{ color: T.muted }}>
            ما قدرنا نجيب الباقات الحين. تأكد من اتصالك وحاول مرة ثانية.
          </p>
          {onRetryPlans && (
            <button onClick={onRetryPlans} className="px-4 py-2 rounded-xl text-xs font-bold"
              style={{ background: T.surfaceAlt, color: T.ink }}>
              إعادة المحاولة
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="space-y-3">
            {plans.map((p) => {
              const isCurrent = p.id === currentId;
              const isSelected = effectiveSelected === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => setSelected(p.id)}
                  className="w-full text-right p-4 rounded-2xl relative"
                  style={{
                    background: T.surface,
                    border: isSelected ? `2px solid ${T.primary}` : `2px solid transparent`,
                  }}
                >
                  {(isCurrent || p.badge) && (
                    <span className="absolute -top-2 right-4 text-[10px] font-bold px-2 py-0.5 rounded-full"
                      style={{ background: isCurrent ? T.primary : T.accent, color: "#fff" }}>
                      {isCurrent ? "باقتك الحالية" : p.badge}
                    </span>
                  )}
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm font-bold" style={{ color: T.ink }}>{p.label}</div>
                      {p.note && <div className="text-[11px] mt-0.5" style={{ color: T.muted }}>{p.note}</div>}
                    </div>
                    <div className="text-left">
                      <span className="text-lg font-extrabold" style={{ color: T.primary }}>{p.perMonth}</span>
                      <span className="text-xs" style={{ color: T.muted }}> ريال/شهرياً</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* المزايا من الباقة المختارة نفسها — كانت أربعة أسطر مكتوبة
              في الكود لا علاقة لها بما يحرّره المالك في اللوحة. */}
          {(() => {
            const sel = plans.find((p) => p.id === effectiveSelected);
            const feats = sel?.features?.length ? sel.features : null;
            if (!feats) return null;
            return (
              <div className="rounded-2xl p-4 space-y-1.5" style={{ background: T.surfaceAlt }}>
                {feats.map((f, i) => (
                  <div key={i} className="flex items-center gap-2 text-xs" style={{ color: T.ink }}>
                    <Check size={13} color={T.primary} /> {f}
                  </div>
                ))}
              </div>
            );
          })()}

          <button
            onClick={() => effectiveSelected && onSubscribe(effectiveSelected)}
            disabled={busy || !effectiveSelected}
            className="w-full py-3 rounded-xl text-sm font-bold disabled:opacity-60"
            style={{ background: T.accent, color: "#fff" }}
          >
            {busy ? "جارٍ تجهيز الدفع…"
              : effectiveSelected === currentId ? "تجديد الباقة"
              : currentId ? "التحويل إلى هذه الباقة"
              : "الاشتراك"}
          </button>

          <p className="text-[11px] text-center leading-5" style={{ color: T.muted }}>
            الدفع عبر بوابة ميسر، وتصلك فاتورة ضريبية بعد إتمام العملية.
            {currentId ? " تغيير الباقة يبدأ من تاريخ الدفع ويضيف مدة الباقة الجديدة على ما تبقّى لك." : ""}
          </p>
        </>
      )}
    </div>
  );
}

/* ============================================================
   الدفع بالنموذج المضمَّن — KANAF-ORD-0038 §1 و§5-1

   🔴 بيانات البطاقة تذهب من هذا المتصفح إلى ميسر مباشرة (POST /v1/payments بالمفتاح العلني pk_)،
      ولا تمرّ بخادمنا ولا تُحفظ ولا تُسجَّل هنا: لا console، ولا localStorage، ولا نصّ خطأ يحملها.
      الخادم يعطي ما يُبنى منه الطلب (المبلغ، الوصف، callback_url، البيانات الوصفية، save_card، المفتاح العلني)
      ونصّ الموافقة الذي يُعرض هنا حرفاً قبل الضغط — وهو نفسه ما يُخزَّن موافقةً بعد الدفع.
   بعد 3-D Secure يعيد ميسر المتصفح إلى callback_url: جذر التطبيق مع ?invoice= (ويضيف ميسر id وstatus)،
   فيعيد التطبيق سؤال الاشتراك بعد ثوانٍ كما بعد الصفحة المستضافة (ORD-0033). التفعيل من الإشعار وحده.
   KANAF-ORD-0060: يعمل متى حُفظ مفتاح ميسر العام في اللوحة. بلاه يجيب الخادم embedded_unavailable فتُفتح
   HostedCheckoutSheet (صفحة ميسر المستضافة، بلا حفظ بطاقة ولا تجديد تلقائي).
   ============================================================ */
const MOYASAR_PAYMENTS_URL = "https://api.moyasar.com/v1/payments";

const sar = (n) => `${Number(n).toFixed(2)} ريال`;

/** يرسل البطاقة إلى ميسر مباشرة. يعيد { ok, status, data } أو { offline: true }. لا يسجّل شيئاً. */
async function submitCardPayment(payment, card) {
  const body = {
    amount: payment.amountHalalas,
    currency: payment.currency,
    description: payment.description,
    callback_url: payment.callbackUrl,
    metadata: payment.metadata,
    source: {
      type: "creditcard",
      name: card.name,
      number: card.number,
      month: card.month,
      year: card.year,
      cvc: card.cvc,
      save_card: payment.saveCard === true,
    },
  };
  let res;
  try {
    res = await fetch(MOYASAR_PAYMENTS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Basic " + btoa(`${payment.publishableKey}:`) },
      body: JSON.stringify(body),
    });
  } catch { return { offline: true }; }
  let data = null;
  try { data = await res.json(); } catch {}
  return { ok: res.ok, status: res.status, data };
}

function withQuery(url, params) {
  const u = new URL(url, window.location.origin);
  for (const [k, v] of Object.entries(params)) if (v) u.searchParams.set(k, v);
  return u.toString();
}

function CheckoutSheet({ checkout, hostedBusy, onHosted, onClose }) {
  const T = useT();
  const [name, setName] = useState("");
  const [number, setNumber] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvc, setCvc] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const { payment, amounts, autorenew } = checkout;
  /* ORD-0038-أ: مع التجديد التلقائي، نصوص الورقة (العنوان، «تدفع اليوم»، «يتجدد بـ»، الزرّ) من الخادم حرفاً —
     ومنها يُبنى ما يُخزَّن في سجلّ الموافقة، فالمخزَّن هو المعروض. بلا تجديد تلقائي: كما كانت. */
  const screen = autorenew && autorenew.screen;

  const pay = async () => {
    setErr("");
    const digits = number.replace(/\D/g, "");
    const m = expiry.replace(/\s/g, "").match(/^(\d{1,2})\s*\/?\s*(\d{2}|\d{4})$/);
    if (!name.trim()) return setErr("اكتب الاسم كما هو على البطاقة.");
    if (digits.length < 12 || digits.length > 19) return setErr("رقم البطاقة غير مكتمل.");
    if (!m || Number(m[1]) < 1 || Number(m[1]) > 12) return setErr("تاريخ الانتهاء بصيغة شهر/سنة، مثل 08/28.");
    if (!/^\d{3,4}$/.test(cvc)) return setErr("رمز الأمان ثلاثة أرقام أو أربعة.");
    const year = m[2].length === 2 ? 2000 + Number(m[2]) : Number(m[2]);
    setBusy(true);
    const r = await submitCardPayment(payment, { name: name.trim(), number: digits, month: Number(m[1]), year, cvc });
    if (r.offline) { setBusy(false); return setErr("ما قدرنا نتصل بمزوّد الدفع. تأكد من اتصالك وحاول مرة ثانية — ما خُصم منك شي."); }
    const p = r.data || {};
    if (r.ok && p.status === "initiated" && p.source && p.source.transaction_url) {
      // 3-D Secure لدى البنك، ثم يعيد ميسر المتصفح إلى callback_url.
      window.location.assign(p.source.transaction_url);
      return;
    }
    if (r.ok && p.status === "paid") {
      window.location.assign(withQuery(payment.callbackUrl, { id: p.id, status: "paid" }));
      return;
    }
    setBusy(false);
    setCvc("");
    if (r.ok && p.status === "failed") return setErr("البنك ما قبل العملية، وما خُصم منك شي. تأكد من البطاقة أو جرّب بطاقة ثانية.");
    return setErr(r.status >= 400 && r.status < 500 ? "تأكد من بيانات البطاقة وحاول مرة ثانية — ما خُصم منك شي." : "صار خلل عند مزوّد الدفع، وما خُصم منك شي. حاول بعد دقائق.");
  };

  const field = "w-full py-2.5 px-3 rounded-lg text-sm";
  const fieldStyle = { background: T.surfaceAlt, color: T.ink, border: `1px solid ${T.surfaceAlt}`, fontSize: 16 };
  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-4" style={{ background: "rgba(18,51,47,0.55)" }}>
      <div data-testid="checkout-sheet" className="w-full sm:max-w-md rounded-2xl p-5 max-h-[92vh] overflow-y-auto" style={{ background: T.surface }}>
        <div className="flex items-center justify-between mb-3">
          <h2 data-testid="checkout-title" className="font-bold text-base" style={{ color: T.ink }}>{screen ? screen.title : `الدفع — ${checkout.planLabel}`}</h2>
          <button onClick={onClose} disabled={busy} className="p-1.5 rounded-full" style={{ background: T.surfaceAlt }} aria-label="إغلاق"><X size={16} color={T.muted} /></button>
        </div>

        <div className="rounded-xl p-3 mb-3 space-y-1.5" style={{ background: T.surfaceAlt }}>
          <div data-testid="checkout-due-today" className="flex items-center justify-between text-sm">
            <span style={{ color: T.muted }}>{screen ? screen.dueToday.label : "تدفع اليوم"}</span>
            <span className="font-extrabold" style={{ color: T.ink }}>{screen ? screen.dueToday.value : sar(amounts.dueTodaySar)}</span>
          </div>
          {screen ? (
            <div data-testid="checkout-renews-at" className="flex items-center justify-between text-sm">
              <span style={{ color: T.muted }}>{screen.renews.label}</span>
              <span className="font-bold" style={{ color: T.ink }}>{screen.renews.value}</span>
            </div>
          ) : (
            <div data-testid="checkout-no-autorenew" className="text-[11px]" style={{ color: T.muted }}>لا تجديد تلقائي مع هذه الدفعة.</div>
          )}
        </div>

        <div className="space-y-2" dir="ltr">
          <input aria-label="الاسم على البطاقة" autoComplete="cc-name" placeholder="Name on card" value={name} onChange={(e) => setName(e.target.value)} className={field} style={fieldStyle} />
          <input aria-label="رقم البطاقة" autoComplete="cc-number" inputMode="numeric" placeholder="Card number" value={number} onChange={(e) => setNumber(e.target.value.replace(/[^\d ]/g, "").slice(0, 23))} className={field} style={fieldStyle} />
          <div className="flex gap-2">
            <input aria-label="تاريخ الانتهاء" autoComplete="cc-exp" inputMode="numeric" placeholder="MM/YY" value={expiry} onChange={(e) => setExpiry(e.target.value.replace(/[^\d/ ]/g, "").slice(0, 7))} className={field} style={fieldStyle} />
            <input aria-label="رمز الأمان" autoComplete="cc-csc" inputMode="numeric" placeholder="CVC" value={cvc} onChange={(e) => setCvc(e.target.value.replace(/\D/g, "").slice(0, 4))} className={field} style={fieldStyle} />
          </div>
        </div>

        {err && <p data-testid="checkout-error" className="text-[11px] mt-2" style={{ color: T.crisis }}>{err}</p>}

        <button data-testid="checkout-pay" onClick={pay} disabled={busy} className="w-full py-3 mt-3 rounded-xl text-sm font-bold disabled:opacity-60" style={{ background: T.accent, color: "#fff" }}>
          {busy ? "جارٍ الدفع…" : screen ? screen.payButton : `ادفع ${sar(amounts.dueTodaySar)}`}
        </button>
        {/* Apple Pay يُدفع في صفحة ميسر، وهي لا تحفظ البطاقة: لا تجديد تلقائي معه، والزرّ يقول ذلك. يظهر حيث يعمل Apple Pay. */}
        {typeof window.ApplePaySession !== "undefined" && (
          <button data-testid="checkout-apple-pay" onClick={onHosted} disabled={busy || hostedBusy} className="w-full py-3 mt-2 rounded-xl text-sm font-bold disabled:opacity-60" style={{ background: T.surfaceAlt, color: T.ink }}>
            {hostedBusy ? "جارٍ التحويل لصفحة الدفع…" : screen ? "الدفع بـ Apple Pay بدون تجديد تلقائي" : "الدفع بـ Apple Pay"}
          </button>
        )}
        <p data-testid="checkout-footnote" className="text-[10px] text-center leading-5 mt-2" style={{ color: T.muted }}>
          بيانات البطاقة تذهب مباشرة إلى بوابة ميسر، وما نحفظها عندنا. تصلك فاتورة ضريبية بعد إتمام العملية.
        </p>
      </div>
    </div>
  );
}

/* KANAF-ORD-0038-ب — ورقة الدفع حين لا مفتاح عام على الخادم: لا حقول بطاقة ولا ذكر للتجديد.
   «تدفع اليوم» سعر الباقة نفسه الذي تُنشأ به الفاتورة على الخادم (plan.price_sar). الزرّ يشغّل مسار main
   (onGo): ينشئ الفاتورة وينقل إلى صفحة ميسر المستضافة. التذييل نصّ main للمسار المستضاف حرفاً. */
function HostedCheckoutSheet({ checkout, busy, onGo, onClose }) {
  const T = useT();
  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-4" style={{ background: "rgba(18,51,47,0.55)" }}>
      <div data-testid="checkout-sheet" data-checkout-mode="hosted" className="w-full sm:max-w-md rounded-2xl p-5 max-h-[92vh] overflow-y-auto" style={{ background: T.surface }}>
        <div className="flex items-center justify-between mb-3">
          <h2 data-testid="checkout-title" className="font-bold text-base" style={{ color: T.ink }}>{`الدفع — ${checkout.planLabel}`}</h2>
          <button onClick={onClose} disabled={busy} className="p-1.5 rounded-full" style={{ background: T.surfaceAlt }} aria-label="إغلاق"><X size={16} color={T.muted} /></button>
        </div>
        <div className="rounded-xl p-3 mb-3" style={{ background: T.surfaceAlt }}>
          <div data-testid="checkout-due-today" className="flex items-center justify-between text-sm">
            <span style={{ color: T.muted }}>تدفع اليوم</span>
            <span className="font-extrabold" style={{ color: T.ink }}>{sar(checkout.amounts.dueTodaySar)}</span>
          </div>
        </div>
        <button data-testid="checkout-pay" onClick={onGo} disabled={busy} className="w-full py-3 rounded-xl text-sm font-bold disabled:opacity-60" style={{ background: T.accent, color: "#fff" }}>
          {busy ? "جارٍ التحويل لصفحة الدفع…" : "انتقل إلى صفحة الدفع"}
        </button>
        <p data-testid="checkout-footnote" className="text-[10px] text-center leading-5 mt-2" style={{ color: T.muted }}>
          الدفع عبر بوابة ميسر، وتصلك فاتورة ضريبية بعد إتمام العملية.
        </p>
      </div>
    </div>
  );
}

/* KANAF-ORD-0062 — سؤال قياس الإعلانات: زرّان متساويان، ولا يحجب الصفحة ولا زر المساعدة العاجلة. */
function AdsConsent({ platforms, onAnswer }) {
  const T = useT();
  return (
    <section aria-label="قياس الإعلانات" data-testid="ads-consent" className="fixed left-3 right-3 max-w-md mx-auto rounded-2xl p-4 z-30" style={{ bottom: 84, background: T.surface, border: `1px solid ${T.primary}`, boxShadow: "0 12px 32px rgba(28,22,38,.22)" }}>
      <p className="text-sm font-bold" style={{ color: T.ink }}>تسمح لنا بقياس إعلاناتنا؟</p>
      <p className="text-xs leading-6 mt-1" style={{ color: T.muted }}>
        إن وافقت، تعلم {platforms.join(" و")} أن متصفحك زار الموقع أو سجّل أو اشترك. لا نرسل اسمك ولا بريدك ولا ما تكتبه أو تفتحه هنا. <a href="/privacy.html" className="font-bold underline" style={{ color: T.primary }}>التفاصيل</a>
      </p>
      <div className="flex gap-2 mt-3">
        {[[true, "أوافق"], [false, "لا أوافق"]].map(([v, l]) => <button key={l} onClick={() => onAnswer(v)} className="flex-1 py-3 rounded-xl text-sm font-bold" style={{ background: T.surfaceAlt, color: T.primary, border: `1px solid ${T.primary}` }}>{l}</button>)}
      </div>
    </section>
  );
}

/* KANAF-ORD-0038 §5-2 — التجديد التلقائي في «حسابي ← الاشتراك». */
function AutorenewPanel({ autorenew, subscription, busy, confirming, setConfirming, onStop, onStart }) {
  const T = useT();
  const card = autorenew.card;
  const endDate = subscription && subscription.renewalDate ? new Date(subscription.renewalDate).toLocaleDateString("ar-SA-u-ca-gregory-nu-latn") : null;
  return (
    <div data-testid="autorenew-panel" className="p-3 rounded-xl mb-2" style={{ background: T.surfaceAlt }}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold" style={{ color: T.ink }}>التجديد التلقائي</span>
        <span data-testid="autorenew-state" className="text-[10px] font-bold px-2 py-1 rounded-full"
          style={{ background: autorenew.active ? T.accentSoft : T.surface, color: autorenew.active ? T.primaryDark : T.muted }}>
          {autorenew.active ? "مفعّل" : "متوقف"}
        </span>
      </div>
      {autorenew.active && autorenew.consent && (
        <p data-testid="autorenew-amount" className="text-[11px] mt-1.5" style={{ color: T.muted }}>
          يُخصم {sar(autorenew.consent.amountSar)} في كل تجديد{card && card.last4 ? ` من البطاقة •••• ${card.last4}` : ""}، ويصلك إشعار قبله.
        </p>
      )}
      {!autorenew.active && card && card.last4 && (
        <p data-testid="autorenew-card" className="text-[11px] mt-1.5" style={{ color: T.muted }}>البطاقة المحفوظة: •••• {card.last4}</p>
      )}
      {autorenew.active && !confirming && (
        <button data-testid="autorenew-stop" onClick={() => setConfirming(true)} disabled={busy} className="w-full py-2 mt-2 rounded-lg text-[11px] font-bold" style={{ background: T.surface, color: T.crisis }}>
          إيقاف التجديد التلقائي
        </button>
      )}
      {autorenew.active && confirming && (
        <div className="mt-2">
          <p className="text-[11px] leading-6 mb-2" style={{ color: T.ink }}>
            الإيقاف يلغي الخصم التلقائي فقط: اشتراكك يكمل{endDate ? ` لين ${endDate}` : ""} وما يُخصم شي تلقائياً بعده. تقدر ترجع تفعّله قبل نهاية المدة.
          </p>
          <div className="flex gap-2">
            <button data-testid="autorenew-stop-confirm" disabled={busy} onClick={onStop} className="flex-1 py-2 rounded-lg text-[11px] font-bold" style={{ background: T.crisisSoft, color: T.crisis }}>
              {busy ? "جارٍ..." : "تأكيد الإيقاف"}
            </button>
            <button onClick={() => setConfirming(false)} className="px-3 py-2 rounded-lg text-[11px] font-bold" style={{ background: T.surface, color: T.muted }}>تراجع</button>
          </div>
        </div>
      )}
      {!autorenew.active && autorenew.offer && (
        <div className="mt-2">
          {/* §3-6: النصّ من الخادم حرفاً، وهو ما يُخزَّن عند التأكيد. */}
          <p data-testid="autorenew-offer-text" className="text-[11px] leading-6 p-2 rounded-lg" style={{ background: T.surface, color: T.ink }}>{autorenew.offer.text}</p>
          <button data-testid="autorenew-start" disabled={busy} onClick={onStart} className="w-full py-2 mt-2 rounded-lg text-[11px] font-bold" style={{ background: T.accentSoft, color: T.primaryDark }}>
            {busy ? "جارٍ..." : "تفعيل التجديد التلقائي"}
          </button>
        </div>
      )}
      {/* لا وعد غير صادق: checkoutSavesCard من الخادم — هل تحفظ الدفعة القادمة البطاقة فعلاً؟ */}
      {!autorenew.active && !autorenew.offer && (card || autorenew.checkoutSavesCard) && (
        <p data-testid="autorenew-no-offer" className="text-[11px] mt-1.5" style={{ color: T.muted }}>
          {autorenew.checkoutSavesCard ? "يتفعّل حين تجدّد اشتراكك وتدفع بالبطاقة." : "ما نقدر نفعّله لاشتراكك الحالي."}
        </p>
      )}
    </div>
  );
}

function CrisisPanel({ onClose, onOpenBreathing, safetyPlan, supportCircle, onOpenSafetyPlan }) {
  const T = useT();
  const [stage, setStage] = useState("ask"); // 'ask' | 'immediate' | 'later'

  const EMERGENCY_CONTACTS = [
    { label: "المركز الوطني لتعزيز الصحة النفسية — دعم ومنع الانتحار", num: "920033360" },
    { label: "الإسعاف", num: "997" },
    { label: "الطوارئ الأمنية", num: "999" },
  ];
  const HEALTH_CONSULT_CONTACT = { label: "استشارات وزارة الصحة العامة (24 ساعة)", num: "937" };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4"
      style={{ background: "rgba(18,51,47,0.55)" }}
    >
      <div
        className="w-full sm:max-w-md rounded-2xl overflow-hidden max-h-[90vh] overflow-y-auto md:max-w-lg"
        style={{ background: T.surface, border: `1px solid ${T.crisis}` }}
      >
        {stage === "ask" && (
          <>
            <div className="p-5" style={{ background: T.crisisSoft }}>
              <div className="flex items-center gap-2">
                <ShieldAlert size={22} color={T.crisis} />
                <h3 className="font-bold text-lg" style={{ color: T.crisis }}>خلّنا نفهم وضعك أكثر</h3>
              </div>
              <p className="mt-2 text-sm leading-7" style={{ color: T.ink }}>
                اللي وصفته يستاهل انتباه، وقبل أي شي ودّي أسألك سؤال مباشر
                عشان نعرف الخطوة الصح لك الآن.
              </p>
            </div>
            <div className="p-5 space-y-3">
              <p className="text-sm font-bold" style={{ color: T.ink }}>
                هل أنت الآن بخطر مباشر، أو تحس إنه يصعب عليك تحافظ على سلامتك؟
              </p>
              <button
                onClick={() => setStage("immediate")}
                className="w-full py-3 rounded-xl text-sm font-bold"
                style={{ background: T.crisis, color: "#fff" }}
              >
                نعم، أحتاج مساعدة فورية
              </button>
              <button
                onClick={() => setStage("later")}
                className="w-full py-3 rounded-xl text-sm font-bold"
                style={{ background: T.surfaceAlt, color: T.ink }}
              >
                لا، بس حاب أفهم أكثر أو أحتاج دعم قريب
              </button>
              <p className="text-[11px] leading-6 text-center" style={{ color: T.muted }}>
                ملاحظة: ما فيه مراقبة بشرية لحظية لما تكتبه هنا، وتنفس مو
                خدمة طوارئ.
              </p>
              <button onClick={onClose} className="w-full text-xs py-1 md:py-3 md:text-sm" style={{ color: T.muted }}>إغلاق</button>
            </div>
          </>
        )}

        {stage === "immediate" && (
          <>
            <div className="p-5" style={{ background: T.crisisSoft }}>
              <div className="flex items-center gap-2">
                <ShieldAlert size={22} color={T.crisis} />
                <h3 className="font-bold text-lg" style={{ color: T.crisis }}>وقتك مهم الآن</h3>
              </div>
              <p className="mt-2 text-sm leading-7" style={{ color: T.ink }}>
                هذا يستدعي تدخل فوري من شخص مؤهل، وهذا خارج نطاق ما يقدر
                التطبيق يساعدك فيه. تواصل مع أحد الأرقام التالية الآن، أو
                تكلم شخص تثق فيه يكون معك حالاً.
              </p>
            </div>
            <div className="p-5 space-y-3">
              {EMERGENCY_CONTACTS.map((r) => (
                <a
                  key={r.num}
                  href={`tel:${r.num}`}
                  className="flex items-center justify-between p-3 rounded-xl transition"
                  style={{ background: T.surfaceAlt }}
                >
                  <span className="text-sm" style={{ color: T.ink }}>{r.label}</span>
                  <span className="flex items-center gap-1 font-bold px-3 py-1 rounded-lg" style={{ background: T.crisis, color: "#fff" }}>
                    <Phone size={14} /> {r.num}
                  </span>
                </a>
              ))}
              {/* KANAF-ORD-0026 B-5: سطر عام لمن هو خارج السعودية — بلا أرقام دول أخرى ولا قائمة دول.
                  النص مقترح بانتظار اعتماد المالك. */}
              <p data-testid="crisis-outside-sa" className="text-sm leading-7 font-semibold" style={{ color: T.ink }}>
                الأرقام أعلاه داخل السعودية. إذا كنت خارجها، اتصل الآن برقم الطوارئ في بلدك.
              </p>
              <div className="pt-2 mt-1" style={{ borderTop: `1px solid ${T.surfaceAlt}` }}>
                <p className="text-[11px] mb-2" style={{ color: T.muted }}>خط استشارة صحية عامة، مو خدمة طوارئ مباشرة:</p>
                <a
                  href={`tel:${HEALTH_CONSULT_CONTACT.num}`}
                  className="flex items-center justify-between p-3 rounded-xl transition"
                  style={{ background: T.surfaceAlt }}
                >
                  <span className="text-sm" style={{ color: T.ink }}>{HEALTH_CONSULT_CONTACT.label}</span>
                  <span className="flex items-center gap-1 font-bold px-3 py-1 rounded-lg" style={{ background: T.primary, color: "#fff" }}>
                    <Phone size={14} /> {HEALTH_CONSULT_CONTACT.num}
                  </span>
                </a>
              </div>
              <button onClick={() => setStage("ask")} className="w-full mt-2 text-sm py-2 rounded-lg md:min-h-[44px]" style={{ color: T.muted }}>رجوع</button>
            </div>
          </>
        )}

        {stage === "later" && (
          <>
            <div className="p-5" style={{ background: T.accentSoft }}>
              <div className="flex items-center gap-2">
                <ShieldAlert size={22} color={T.primary} />
                <h3 className="font-bold text-lg" style={{ color: T.primaryDark }}>تمام، هذا مو مستعجل — بس يستاهل متابعة</h3>
              </div>
              <p className="mt-2 text-sm leading-7" style={{ color: T.ink }}>
                تقدر تتواصل مع استشارات وزارة الصحة (937) المتاحة 24 ساعة
                للاستشارة، ونشجعك تحجز موعد قريب مع أخصائي نفسي.
              </p>
            </div>
            <div className="p-5 space-y-3">
              <a
                href="tel:937"
                className="flex items-center justify-between p-3 rounded-xl"
                style={{ background: T.surfaceAlt }}
              >
                <span className="text-sm" style={{ color: T.ink }}>استشارات وزارة الصحة (24 ساعة)</span>
                <span className="flex items-center gap-1 font-bold px-3 py-1 rounded-lg" style={{ background: T.primary, color: "#fff" }}>
                  <Phone size={14} /> 937
                </span>
              </a>
              <p className="text-xs leading-6" style={{ color: T.muted }}>
                أدوات التهدئة والدعم بالتطبيق تبقى متاحة لك — ما نغلق شي.
              </p>
              {supportCircle && supportCircle.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold" style={{ color: T.ink }}>تواصل مع شخص من دائرة دعمك:</p>
                  {supportCircle.map((c) => (
                    <a key={c.id} href={`tel:${c.phone}`} className="flex items-center justify-between p-2.5 rounded-xl" style={{ background: T.surfaceAlt }}>
                      <span className="text-xs" style={{ color: T.ink }}>{c.name}</span>
                      <span className="flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-lg" style={{ background: T.primary, color: "#fff" }}>
                        <Phone size={12} /> اتصال
                      </span>
                    </a>
                  ))}
                </div>
              )}
              {safetyPlan && onOpenSafetyPlan && (
                <button onClick={onOpenSafetyPlan} className="w-full py-2.5 rounded-xl text-xs font-bold" style={{ background: T.surfaceAlt, color: T.primary }}>
                  شوف خطة أمانك الشخصية
                </button>
              )}
              {onOpenBreathing && (
                <button onClick={onOpenBreathing} className="w-full py-2.5 rounded-xl text-xs font-bold" style={{ background: T.surfaceAlt, color: T.primary }}>
                  روح لتمرين التنفس الآن
                </button>
              )}
              <button onClick={() => setStage("ask")} className="w-full mt-1 text-sm py-2 rounded-lg md:min-h-[44px]" style={{ color: T.muted }}>رجوع</button>
              <button onClick={onClose} className="w-full text-xs py-1 md:py-3 md:text-sm" style={{ color: T.muted }}>إغلاق</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------
   Small shared UI atoms
--------------------------------------------------------- */
function Disclaimer() {
  const T = useT();
  return (
    <div
      className="flex items-start gap-2 p-3 rounded-xl text-xs leading-6"
      style={{ background: T.accentSoft, color: T.primaryDark }}
    >
      <Info size={16} className="mt-0.5 shrink-0" />
      <span>
        هذا التطبيق أداة دعم وتوعية للصحة النفسية، ولا يقدّم تشخيصاً طبياً
        ولا يغني عن استشارة أخصائي نفسي مرخّص.
      </span>
    </div>
  );
}

function Slider({ label, icon: Icon, value, onChange, lowLabel, highLabel }) {
  const T = useT();
  return (
    <div className="mb-5">
      <div className="flex items-center gap-2 mb-2">
        <Icon size={16} color={T.primary} />
        <span className="text-sm font-semibold" style={{ color: T.ink }}>{label}</span>
      </div>
      <input
        type="range"
        min={0}
        max={10}
        value={value}
        aria-label={`${label}: 0 ${lowLabel}، 10 ${highLabel}`}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-current md:h-11"
        style={{ accentColor: T.primary }}
      />
      <div className="flex justify-between text-[11px] mt-1" style={{ color: T.muted }}>
        {/* الصفحة من اليمين إلى اليسار: صفر المقياس يميناً و10 يساراً، فالطرف الأدنى يُكتب أولاً (KANAF-ORD-0053) */}
        <span>{lowLabel}</span>
        <span className="font-bold" style={{ color: T.primary }}>{value}</span>
        <span>{highLabel}</span>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------
   Home / daily tracking screen
--------------------------------------------------------- */
function HomeScreen({ logs, onLog, logSyncFailed, onGoToScreening, requireAuth, activePlan, stepDoneToday, onMarkStepDone, onOpenCbtHub, onStartCbtTool, onOpenCompass, onOpenJourneys, activeJourneyEnrollment }) {
  const T = useT();
  const [mood, setMood] = useState(5);
  const [sleep, setSleep] = useState(5);
  const [energy, setEnergy] = useState(5);
  const [note, setNote] = useState("");
  const [tags, setTags] = useState([]);
  // idle | saving | saved — «تم الحفظ» بعد رد الخادم فقط (B-04)؛ الفشل من logSyncFailed
  const [saveState, setSaveState] = useState("idle");
  const [nudge, setNudge] = useState(null);
  const [cbtSuggestion, setCbtSuggestion] = useState(null); // one optional suggestion, per spec section 10

  const TAG_OPTIONS = ["العمل/الدراسة", "النوم", "علاقات", "الصحة الجسدية", "مادي", "أخرى"];
  const toggleTag = (t) => setTags((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]));

  // "Today's Step" — one single recommendation, rotated daily from the
  // active plan's focus areas, instead of showing all of them at once.
  const todayStep = activePlan?.focus_areas?.length
    ? activePlan.focus_areas[new Date().getDate() % activePlan.focus_areas.length]
    : null;

  const submit = () => {
    if (saveState === "saving" || saveState === "saved") return; // guards against double-click/double-tap creating duplicate entries
    if (requireAuth && !requireAuth('tracking')) return;
    const newEntry = { date: new Date().toLocaleDateString("ar-SA-u-nu-latn"), ts: Date.now(), mood, sleep, energy, note, tags };
    setSaveState("saving");
    Promise.resolve(onLog(newEntry)).then((r) => {
      if (r && r.stale) return;
      // الفشل يظهر من logSyncFailed (قائمة الفشل في App) فيختفي حين تنجح إعادة المحاولة من التنبيه
      setSaveState(r && r.ok ? "saved" : "idle");
      setTimeout(() => setSaveState((st) => (st === "saved" ? "idle" : st)), 2200);
    });

    // Each metric is analyzed independently instead of averaged — a low
    // mood with fine sleep/energy shouldn't get masked by a decent average.
    const recent = [...logs, newEntry].slice(-3);
    const lowCount = (key) => recent.filter((l) => l[key] < 5).length;
    let signal = null;
    if (mood <= 3) signal = "مزاجك اليوم منخفض بشكل واضح";
    else if (sleep <= 3) signal = "نومك اليوم منخفض بشكل واضح";
    else if (energy <= 3) signal = "طاقتك اليوم منخفضة بشكل واضح";
    else if (lowCount("mood") >= 2) signal = "مزاجك منخفض بشكل متكرر آخر أيامك";
    else if (lowCount("sleep") >= 2) signal = "نومك منخفض بشكل متكرر آخر أيامك";
    else if (lowCount("energy") >= 2) signal = "طاقتك منخفضة بشكل متكرر آخر أيامك";

    setNudge(signal);
    // Only offer a CBT tool suggestion when the pattern-based screening
    // nudge did NOT fire — the spec calls for exactly one suggestion,
    // never a stack of recommendations.
    setCbtSuggestion(!signal ? suggestCbtToolFromCheckin({ mood, energy, tags }) : null);
    setNote("");
    setTags([]);
  };

  return (
    <div className="space-y-5 md:space-y-0 md:grid md:grid-cols-5 md:gap-5 md:items-start">
      <div className="space-y-5 md:col-span-3">
      <div
        className="rounded-2xl p-6 relative overflow-hidden"
        style={{ background: `linear-gradient(135deg, ${T.primary}, ${T.accent})` }}
      >
        <div
          className="absolute -left-8 -top-8 w-32 h-32 rounded-full opacity-30"
          style={{
            background: `radial-gradient(circle, ${T.accent}, transparent 70%)`,
            animation: "breathe 6s ease-in-out infinite",
          }}
        />
        <h2 className="text-white text-xl font-bold relative">كيف حالك اليوم؟</h2>
        <p className="text-sm relative mt-1" style={{ color: "#D9E7E3" }}>
          خذ دقيقة تسجّل فيها حالتك — التتبع اليومي يساعدك تلاحظ الأنماط بوضوح
          أكثر من ذاكرتك وحدها.
        </p>
      </div>

      {todayStep && (
        <div className="rounded-2xl p-4" style={{ background: T.accentSoft }}>
          <div className="flex items-center gap-2 mb-1">
            <Target size={15} color={T.accent} />
            <span className="text-xs font-bold" style={{ color: T.primaryDark }}>خطوتك اليوم</span>
          </div>
          <p className="text-sm font-bold" style={{ color: T.ink }}>{todayStep.title}</p>
          <p className="text-xs mt-1 leading-6" style={{ color: T.muted }}>{todayStep.small_step}</p>
          <button
            onClick={() => onMarkStepDone && onMarkStepDone()}
            className="mt-2 flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg"
            style={{ background: stepDoneToday ? T.primary : T.surfaceAlt, color: stepDoneToday ? "#fff" : T.primary }}
          >
            <Check size={13} /> {stepDoneToday ? "أنجزتها اليوم ✓" : "أنجزتها"}
          </button>
        </div>
      )}

      <Disclaimer />

      <div className="rounded-2xl p-5" style={{ background: T.surface }}>
        <Slider label="المزاج العام" icon={Smile} value={mood} onChange={setMood} lowLabel="متعب جداً" highLabel="مرتاح جداً" />
        <Slider label="جودة النوم" icon={Moon} value={sleep} onChange={setSleep} lowLabel="سيئة" highLabel="ممتازة" />
        <Slider label="مستوى الطاقة" icon={BatteryMedium} value={energy} onChange={setEnergy} lowLabel="منهك" highLabel="نشيط" />

        <div className="mb-3">
          <div className="flex items-center gap-2 mb-2">
            <Tag size={15} color={T.primary} />
            <span className="text-sm font-semibold" style={{ color: T.ink }}>وش أثّر عليك اليوم؟ (اختياري)</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {TAG_OPTIONS.map((t) => (
              <button
                key={t}
                onClick={() => toggleTag(t)}
                className="text-xs px-3 py-1.5 rounded-full font-medium transition md:text-sm md:px-4 md:min-h-[44px]"
                style={{
                  background: tags.includes(t) ? T.primary : T.surfaceAlt,
                  color: tags.includes(t) ? "#fff" : T.muted,
                }}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="أي ملاحظة عن يومك؟ (اختياري)"
          rows={2}
          className="w-full text-sm p-3 rounded-xl outline-none resize-none"
          style={{ background: T.surfaceAlt, color: T.ink }}
        />
        <button
          onClick={submit}
          disabled={saveState === "saving"}
          className="mt-3 w-full py-3 rounded-xl font-bold text-sm transition"
          style={{ background: T.accent, color: "#fff", opacity: saveState === "saving" ? 0.7 : 1 }}
        >
          {saveState === "saving" ? "جارٍ الحفظ…" : saveState === "saved" ? "تم الحفظ ✓" : "حفظ اليوم"}
        </button>
        {logSyncFailed && saveState !== "saving" && (
          <p data-testid="log-save-failed" className="text-[11px] mt-2 text-center" style={{ color: T.accent }}>
            ما انحفظ تسجيل اليوم — السبب وإعادة المحاولة في التنبيه أعلى الصفحة.
          </p>
        )}
      </div>

      {nudge && (
        <div className="rounded-2xl p-4 flex items-start gap-3" style={{ background: T.accentSoft }}>
          <ClipboardList size={18} color={T.primary} className="mt-0.5 shrink-0" />
          <div className="flex-1">
            <p className="text-xs leading-6" style={{ color: T.primaryDark }}>
              لاحظنا إن {nudge}. هذا نمط يستاهل انتباه، مو نتيجة سريرية. ممكن
              يفيدك تاخذ استبيان فرز سريع عشان تاخذ صورة أوضح — يأخذ دقيقتين بس.
            </p>
            <button
              onClick={() => { setNudge(null); onGoToScreening && onGoToScreening(); }}
              className="mt-2 text-xs font-bold px-3 py-1.5 rounded-lg"
              style={{ background: T.primary, color: "#fff" }}
            >
              روح للاستبيان الآن
            </button>
          </div>
        </div>
      )}

      {cbtSuggestion && CBT_TOOL_MAP[cbtSuggestion]?.implemented && (
        <div className="rounded-2xl p-4 flex items-start gap-3" style={{ background: T.accentSoft }}>
          {React.createElement(CBT_TOOL_MAP[cbtSuggestion].icon, { size: 18, color: T.primary, className: "mt-0.5 shrink-0" })}
          <div className="flex-1">
            <p className="text-xs leading-6" style={{ color: T.primaryDark }}>هل ترغب في تجربة أداة قد تساعدك الآن؟</p>
            <p className="text-sm font-bold mt-1" style={{ color: T.ink }}>{CBT_TOOL_MAP[cbtSuggestion].title}</p>
            <div className="flex gap-2 mt-2">
              <button
                onClick={() => { setCbtSuggestion(null); onStartCbtTool && onStartCbtTool(cbtSuggestion); }}
                className="text-xs font-bold px-3 py-1.5 rounded-lg"
                style={{ background: T.primary, color: "#fff" }}
              >
                ابدأ
              </button>
              <button onClick={() => setCbtSuggestion(null)} className="text-xs font-bold px-3 py-1.5 rounded-lg" style={{ background: T.surface, color: T.muted }}>
                ليس الآن
              </button>
            </div>
          </div>
        </div>
      )}

      </div>

      <div className="space-y-5 md:col-span-2">
      <button onClick={onOpenCbtHub} className="w-full rounded-2xl p-4 flex items-center justify-between" style={{ background: T.surface, border: `1.5px solid ${T.primary}` }}>
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl" style={{ background: T.accentSoft }}><RotateCcw size={17} color={T.primary} /></div>
          <div className="text-right">
            <div className="text-sm font-bold" style={{ color: T.ink }}>أدوات تنفس</div>
            <div className="text-[11px]" style={{ color: T.muted }}>تمارين عملية تساعدك تفهم وتتصرف</div>
          </div>
        </div>
        <ChevronLeft size={16} color={T.muted} />
      </button>

      {onOpenCompass && (() => {
        const compassPeriod = getCompassPeriod(activePlan);
        const compassCount = getEligibleLogs(logs, compassPeriod).length;
        const compassReady = compassCount > COMPASS_CONFIG.MIN_CHECKINS_INSUFFICIENT;
        const needed = COMPASS_CONFIG.MIN_CHECKINS_INSUFFICIENT + 1;
        if (compassReady) {
          return (
            <div className="w-full rounded-2xl p-4" style={{ background: T.surface, border: `1.5px solid ${T.primary}` }}>
              <div className="flex items-center gap-3 mb-3">
                <div className="p-2 rounded-xl" style={{ background: T.accentSoft }}><Compass size={17} color={T.primary} /></div>
                <div className="text-sm font-bold" style={{ color: T.ink }}>بوصلة أسبوعك جاهزة</div>
              </div>
              <button onClick={onOpenCompass} className="w-full py-2.5 rounded-xl text-sm font-bold" style={{ background: T.accent, color: "#fff" }}>
                استكشف أسبوعك
              </button>
            </div>
          );
        }
        return (
          <button onClick={onOpenCompass} className="w-full rounded-2xl p-4 flex items-center justify-between" style={{ background: T.surface, border: `1.5px solid ${T.primary}` }}>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl" style={{ background: T.accentSoft }}><Compass size={17} color={T.primary} /></div>
              <div className="text-right">
                <div className="text-sm font-bold" style={{ color: T.ink }}>بوصلة تنفس</div>
                <div className="text-[11px]" style={{ color: T.muted }}>سجلت {compassCount} من {needed} أيام اللازمة لبوصلة هذا الأسبوع</div>
              </div>
            </div>
            <ChevronLeft size={16} color={T.muted} />
          </button>
        );
      })()}

      {onOpenJourneys && (
        <button onClick={onOpenJourneys} className="w-full rounded-2xl p-4 flex items-center justify-between" style={{ background: T.surface, border: `1.5px solid ${T.primary}` }}>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl" style={{ background: T.accentSoft }}><Map size={17} color={T.primary} /></div>
            <div className="text-right">
              <div className="text-sm font-bold" style={{ color: T.ink }}>رحلات تنفس</div>
              <div className="text-[11px]" style={{ color: T.muted }}>
                {activeJourneyEnrollment
                  ? `متابع رحلتك — ${activeJourneyEnrollment.dayStates.filter((d) => d.status === "completed").length} من ${activeJourneyEnrollment.totalDays} أيام`
                  : "مسارات قصيرة، خطوة واحدة كل يوم"}
              </div>
            </div>
          </div>
          <ChevronLeft size={16} color={T.muted} />
        </button>
      )}

      {logs.length > 0 && (
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <h3 className="text-sm font-bold mb-3" style={{ color: T.ink }}>آخر التسجيلات</h3>
          <div className="space-y-2">
            {logs.slice(-5).reverse().map((l, i) => (
              <div
                key={i}
                className="flex items-center justify-between text-xs p-2.5 rounded-lg"
                style={{ background: T.surfaceAlt, color: T.muted }}
              >
                <span>{l.date}</span>
                <span>مزاج {l.mood}/10 · نوم {l.sleep}/10 · طاقة {l.energy}/10</span>
              </div>
            ))}
          </div>
        </div>
      )}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------
   Screening screen (PHQ-9 & GAD-7)
--------------------------------------------------------- */
function toneColorFor(tone, T) {
  if (tone === "high") return T.crisis;
  if (tone === "mid") return T.accent;
  if (tone === "esteem-low") return T.accent;
  if (tone === "esteem-high") return T.primary;
  return T.primary; // low, esteem-mid
}

function recommendationFor(kind, band) {
  if (kind === "rses") {
    if (band.tone === "esteem-low") return "تقدير الذات عندك منخفض نسبياً حالياً. هذا شائع ويتغيّر — خلّينا نبني لك خطة عملية تساعدك تبدأ، وممكن كمان تستفيد من التحدث مع أخصائي لو حبيت.";
    if (band.tone === "esteem-mid") return "تقديرك لذاتك ضمن المعدل الطبيعي المتوقع لمعظم الناس. تقدر تبني خطة بسيطة لو حاب تعزّزه أكثر.";
    return "تقديرك لذاتك مرتفع حالياً — استمر على اللي تسويه.";
  }
  if (kind === "ptsd5") {
    if (band.tone === "high") return "الأعراض اللي وصفتها قد تستدعي تقييم إضافي من أخصائي نفسي متخصص بالصدمات، خصوصاً لو أثّرت على حياتك اليومية. بجانب هذا، خلّينا نبني لك خطوات دعم أولية تساعدك الآن.";
    return "الفحص ما يشير لعلامات قوية حالياً. لو تغيّر شعورك مستقبلاً، ارجع خذ الاستبيان مرة ثانية.";
  }
  if (band.tone === "high") return "المؤشر مرتفع — ننصحك بشدة تحجز موعد مع أخصائي نفسي في أقرب وقت مناسب، وبالتوازي خلّينا نبني لك خطة دعم فورية تساعدك لين موعدك.";
  if (band.tone === "mid") return "المؤشر متوسط. خلّينا نبني لك خطة تحسين تدريجية، ويفضّل تستشير مختص لو استمرت الأعراض.";
  return "المؤشر منخفض حالياً. استمر في متابعة حالتك بشكل دوري.";
}

const INSTRUMENTS = [
  { k: "phq9", t: "مقياس فرز الاكتئاب (PHQ-9)", d: "9 أسئلة عن آخر أسبوعين" },
  { k: "gad7", t: "مقياس فرز القلق (GAD-7)", d: "7 أسئلة عن آخر أسبوعين" },
  { k: "ptsd5", t: "فرز اضطراب ما بعد الصدمة (PC-PTSD-5)", d: "سؤال بوابة + 5 أسئلة نعم/لا" },
  { k: "rses", t: "مقياس تقدير الذات (Rosenberg)", d: "10 عبارات عن نظرتك لنفسك" },
];

/* اسم المقياس في الخادم يختلف عن اسمه هنا في حالة واحدة: الخادم والقاعدة
   يقبلان "rosenberg" فقط (CHECK في schema.sql)، والتطبيق يسميه "rses".
   كان يُرسل "rses" فيرد الخادم 400 invalid_kind وتضيع نتيجة Rosenberg
   بصمت (KANAF-ORD-0001، تدقيق البطاقات). التحويل عند الإرسال والتحميل فقط —
   لا تغيير في الحساب ولا في الحدود. */
const SERVER_SCREENING_KIND = { rses: "rosenberg" };
const toServerScreeningKind = (k) => SERVER_SCREENING_KIND[k] || k;
const fromServerScreeningKind = (k) => Object.keys(SERVER_SCREENING_KIND).find((c) => SERVER_SCREENING_KIND[c] === k) || k;

function ScreeningScreen({ onResult, onCrisis, onStartPlan, requireAuth, screenings }) {
  const T = useT();
  const [which, setWhich] = useState(null); // 'phq9' | 'gad7' | 'ptsd5' | 'rses' | null
  const [answers, setAnswers] = useState({});
  const [ptsdGate, setPtsdGate] = useState(null); // null | true | false
  const [result, setResult] = useState(null);
  const [attemptedSubmit, setAttemptedSubmit] = useState(false);
  const [confirmRetake, setConfirmRetake] = useState(false);
  const itemRefs = useRef({});

  const items = which === "phq9" ? PHQ9_ITEMS : which === "gad7" ? GAD7_ITEMS : which === "ptsd5" ? PTSD5_ITEMS : which === "rses" ? RSES_ITEMS.map((r) => r.text) : [];

  const allAnswered = items.every((_, i) => answers[i] !== undefined);

  const reset = () => {
    setWhich(null);
    setAnswers({});
    setPtsdGate(null);
    setResult(null);
    setAttemptedSubmit(false);
    setConfirmRetake(false);
  };

  // PHQ-9/GAD-7 measure the last two weeks — retaking within days makes
  // the comparison noisy, so we nudge (not hard-block) a wait of 14 days.
  const RETAKE_DAYS = 14;
  const lastSameKind = (kind) =>
    (screenings || []).filter((s) => s.kind === kind && s.ts).sort((a, b) => b.ts - a.ts)[0];

  const daysSinceLast = (kind) => {
    const last = lastSameKind(kind);
    if (!last) return null;
    return Math.floor((Date.now() - last.ts) / DAY_MS);
  };

  const finalizeResult = (total, band) => {
    if (requireAuth && !requireAuth('tracking')) return;
    const res = { kind: which, total, band, date: new Date().toLocaleDateString("ar-SA-u-nu-latn"), ts: Date.now() };
    setResult(res);
    onResult(res);
  };

  const submit = () => {
    if (!allAnswered) {
      setAttemptedSubmit(true);
      const firstMissing = items.findIndex((_, i) => answers[i] === undefined);
      itemRefs.current[firstMissing]?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (which === "phq9") {
      const total = items.reduce((s, _, i) => s + (answers[i] || 0), 0);
      if ((answers[8] || 0) > 0) { onCrisis("phq9_item9"); return; } // مصدر الإشارة المجهولة (B-11)
      finalizeResult(total, bandFor("phq9", total));
      return;
    }
    if (which === "gad7") {
      const total = items.reduce((s, _, i) => s + (answers[i] || 0), 0);
      finalizeResult(total, bandFor("gad7", total));
      return;
    }
    if (which === "ptsd5") {
      const total = items.reduce((s, _, i) => s + (answers[i] || 0), 0);
      finalizeResult(total, ptsd5Band(total));
      return;
    }
    if (which === "rses") {
      const total = RSES_ITEMS.reduce((s, item, i) => {
        const raw = answers[i] || 0;
        return s + (item.reversed ? 3 - raw : raw);
      }, 0);
      finalizeResult(total, rsesBand(total));
      return;
    }
  };

  /* ---------- Retake-too-soon confirmation ---------- */
  if (confirmRetake) {
    const days = daysSinceLast(confirmRetake);
    return (
      <div className="space-y-4">
        <div className="rounded-2xl p-5" style={{ background: T.surfaceAlt }}>
          <p className="text-sm leading-6" style={{ color: T.ink }}>
            أخذت هذا المقياس قبل {days} {days === 1 ? "يوم" : "أيام"}. هذا
            المقياس يقيس آخر أسبوعين، فأفضل توقيت لإعادته بعد أسبوعين على
            الأقل عشان تكون المقارنة بين مرتين ذات معنى فعلاً.
          </p>
        </div>
        <button
          onClick={() => { setWhich(confirmRetake); setConfirmRetake(false); }}
          className="w-full py-3 rounded-xl text-sm font-bold"
          style={{ background: T.accent, color: "#fff" }}
        >
          أكمله على أي حال
        </button>
        <button onClick={() => setConfirmRetake(false)} className="w-full py-2 rounded-xl text-xs font-bold" style={{ background: "transparent", color: T.muted }}>
          رجوع
        </button>
      </div>
    );
  }

  /* ---------- Instrument picker ---------- */
  if (!which) {
    return (
      <div className="space-y-4">
        <Disclaimer />
        {INSTRUMENTS.map((c) => {
          const needsSpacing = c.k === "phq9" || c.k === "gad7";
          const days = needsSpacing ? daysSinceLast(c.k) : null;
          return (
            <button
              key={c.k}
              onClick={() => {
                if (needsSpacing && days !== null && days < RETAKE_DAYS) { setConfirmRetake(c.k); return; }
                setWhich(c.k);
              }}
              className="w-full text-right p-4 rounded-2xl flex items-center justify-between"
              style={{ background: T.surface }}
            >
              <div>
                <div className="font-bold text-sm" style={{ color: T.ink }}>{c.t}</div>
                <div className="text-xs mt-1" style={{ color: T.muted }}>{c.d}</div>
                {days !== null && (
                  <div className="text-[11px] mt-1" style={{ color: days < RETAKE_DAYS ? T.accent : T.muted }}>
                    آخر مرة: قبل {days} {days === 1 ? "يوم" : "أيام"}
                  </div>
                )}
              </div>
              <ChevronLeft size={18} color={T.muted} />
            </button>
          );
        })}
      </div>
    );
  }

  /* ---------- PC-PTSD-5 trauma-exposure gate ---------- */
  if (which === "ptsd5" && ptsdGate === null) {
    return (
      <div className="space-y-4">
        <h3 className="font-bold text-sm" style={{ color: T.ink }}>فرز اضطراب ما بعد الصدمة — PC-PTSD-5</h3>
        <div className="p-5 rounded-2xl" style={{ background: T.surface }}>
          <p className="text-sm leading-6" style={{ color: T.ink }}>{PTSD5_GATE_Q}</p>
          <div className="grid grid-cols-2 gap-2 mt-4">
            <button onClick={() => setPtsdGate(true)} className="py-2.5 rounded-lg text-sm font-bold" style={{ background: T.surfaceAlt, color: T.ink }}>نعم</button>
            <button
              onClick={() => { if (requireAuth && !requireAuth('tracking')) return; setPtsdGate(false); finalizeResult(0, ptsd5Band(0)); }}
              className="py-2.5 rounded-lg text-sm font-bold"
              style={{ background: T.surfaceAlt, color: T.ink }}
            >
              لا
            </button>
          </div>
        </div>
        <button onClick={reset} className="w-full py-2 rounded-xl text-xs font-bold" style={{ background: "transparent", color: T.muted }}>رجوع</button>
      </div>
    );
  }

  /* ---------- Result screen ---------- */
  if (result) {
    const toneColor = toneColorFor(result.band.tone, T);
    const maxScore = which === "phq9" ? 27 : which === "gad7" ? 21 : which === "ptsd5" ? 5 : 30;
    const concerning = ["high", "mid", "esteem-low"].includes(result.band.tone);
    return (
      <div className="space-y-4">
        <div className="rounded-2xl p-6 text-center" style={{ background: T.surface }}>
          <div className="text-xs mb-1" style={{ color: T.muted }}>
            {INSTRUMENTS.find((i) => i.k === result.kind)?.t}
          </div>
          <div className="text-4xl font-extrabold" style={{ color: toneColor }}>{result.total}<span className="text-base font-normal" style={{ color: T.muted }}>/{maxScore}</span></div>
          <div className="text-sm font-bold mt-1" style={{ color: toneColor }}>{result.band.label}</div>
          <p className="text-xs mt-4 leading-6" style={{ color: T.muted }}>{recommendationFor(result.kind, result.band)}</p>
        </div>

        <button
          onClick={onStartPlan}
          className="w-full py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2"
          style={{ background: concerning ? T.accent : T.surfaceAlt, color: concerning ? "#fff" : T.primary }}
        >
          <Sparkles size={16} />
          {concerning ? "ابدأ نبني لك خطة الآن" : "أو ابنِ خطة لتحسين جودة حياتك أكثر"}
        </button>

        <button onClick={reset} className="w-full py-2 rounded-xl text-xs font-bold" style={{ background: "transparent", color: T.muted }}>
          رجوع للاستبيانات
        </button>
      </div>
    );
  }

  /* ---------- Item-by-item questionnaire ---------- */
  const optionsFor = which === "rses" ? RSES_OPTIONS : FREQ_OPTIONS;
  const promptFor =
    which === "ptsd5" ? "خلال آخر شهر، هل حصل معك أي من التالي؟" :
    which === "rses" ? "قد ايش توافق أو ما توافق على كل عبارة؟" :
    "خلال آخر أسبوعين، كم مرة زعجتك المشاكل التالية؟";

  return (
    <div className="space-y-4">
      <h3 className="font-bold text-sm" style={{ color: T.ink }}>{INSTRUMENTS.find((i) => i.k === which)?.t}</h3>
      <p className="text-xs" style={{ color: T.muted }}>{promptFor}</p>
      {items.map((q, i) => {
        const isMissing = attemptedSubmit && answers[i] === undefined;
        return (
          <div
            key={i}
            ref={(el) => (itemRefs.current[i] = el)}
            className="p-4 rounded-2xl"
            style={{ background: T.surface, border: isMissing ? `2px solid ${T.crisis}` : "2px solid transparent" }}
          >
            <div className="text-sm mb-2" style={{ color: T.ink }}>{i + 1}. {q}</div>
            {isMissing && (
              <p className="text-[11px] mb-2 font-bold" style={{ color: T.crisis }}>⚠ لازم تجاوب على هذا السؤال قبل ما تكمل</p>
            )}
            <div className="grid grid-cols-2 gap-2">
              {(which === "ptsd5" ? [{ v: 1, l: "نعم" }, { v: 0, l: "لا" }] : optionsFor).map((o) => (
                <button
                  key={o.v}
                  onClick={() => {
                    setAnswers((a) => ({ ...a, [i]: o.v }));
                    // Immediate safety check for PHQ-9 item 9 (self-harm) —
                    // don't wait for the rest of the questionnaire to be
                    // completed before responding to this signal.
                    if (which === "phq9" && i === 8 && o.v > 0) onCrisis("phq9_item9");
                  }}
                  className="text-xs py-2 rounded-lg font-medium transition"
                  style={{
                    background: answers[i] === o.v ? T.primary : T.surfaceAlt,
                    color: answers[i] === o.v ? "#fff" : T.muted,
                  }}
                >
                  {o.l}
                </button>
              ))}
            </div>
          </div>
        );
      })}
      <button
        onClick={submit}
        className="w-full py-3 rounded-xl text-sm font-bold transition"
        style={{
          background: allAnswered ? T.accent : T.surfaceAlt,
          color: allAnswered ? "#fff" : T.muted,
        }}
      >
        عرض النتيجة
      </button>
      <button onClick={reset} className="w-full py-2 rounded-xl text-xs font-bold" style={{ background: "transparent", color: T.muted }}>
        رجوع للاستبيانات
      </button>
    </div>
  );
}

/* ---------------------------------------------------------
   Weekly quality-of-life plan screen
--------------------------------------------------------- */
const SAMPLE_PLAN = {
  summary: "أسبوعك كان متوسط بشكل عام — نومك أقل من المعتاد أثّر شوي على طاقتك، بس مزاجك ثابت نسبياً. خلّينا نركّز على نقطة أو نقطتين بسيطتين هالأسبوع.",
  focus_areas: [
    {
      title: "تحسين روتين النوم",
      goal: "تنام وتصحى بوقت أقرب للثابت طول الأسبوع",
      small_step: "جرّب تطفي الشاشات قبل النوم بـ30 دقيقة، 4 أيام من أصل 7 يكفي كبداية",
    },
    {
      title: "استراحات قصيرة أثناء اليوم",
      goal: "تقلل الإرهاق التراكمي وقت الدوام أو الدراسة",
      small_step: "خذ 3 استراحات 5 دقايق باليوم بعيد عن الشاشة، حتى لو مشي بسيط",
    },
    {
      title: "تواصل اجتماعي",
      goal: "ما تخلي الأسبوع يمر بدون تواصل حقيقي مع حد قريب منك",
      small_step: "كلّم أو اقعد مع شخص تثق فيه لمدة نص ساعة على الأقل مرة هالأسبوع",
    },
  ],
  specialist_note: null,
};

const DAY_MS = 24 * 60 * 60 * 1000;
const CYCLE_MS = 7 * DAY_MS;

/* Simple end-of-week check-in survey. Produces a commitment score (0-3)
   and a feeling score (0-3) used to decide whether to keep the plan
   as-is or regenerate it with the AI using this feedback as context. */
function CheckInSurvey({ onSubmit }) {
  const T = useT();
  const [commitment, setCommitment] = useState(null);
  const [feeling, setFeeling] = useState(null);
  const [impact, setImpact] = useState(null);
  const [note, setNote] = useState("");

  const COMMIT_OPTIONS = ["ما التزمت", "التزمت بجزء بسيط", "التزمت بمعظمها", "التزمت بالكامل"];
  const FEEL_OPTIONS = ["أسوأ من الأسبوع اللي فات", "نفس الشي تقريباً", "أفضل شوي", "أفضل بوضوح"];
  const IMPACT_OPTIONS = ["ما أثّرت أبداً", "تأثير بسيط", "تأثير متوسط", "تأثير كبير"];

  const canSubmit = commitment !== null && feeling !== null && impact !== null;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl p-4" style={{ background: T.primaryDark }}>
        <p className="text-sm text-white leading-6">
          أنا سندك 🌿 مرّ أسبوعك، وودّي أعرف كيف كان تجاوبك مع الخطوات اللي
          اتفقنا عليها، عشان أقيّم وياك وين وصلت.
        </p>
      </div>

      <div className="rounded-2xl p-5" style={{ background: T.surface }}>
        <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>قد ايش التزمت بخطوات الأسبوع؟</p>
        <div className="space-y-2">
          {COMMIT_OPTIONS.map((opt, i) => (
            <button
              key={i}
              onClick={() => setCommitment(i)}
              className="w-full text-right text-xs p-2.5 rounded-lg font-medium"
              style={{ background: commitment === i ? T.primary : T.surfaceAlt, color: commitment === i ? "#fff" : T.muted }}
            >
              {opt}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl p-5" style={{ background: T.surface }}>
        <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>كيف تحس حالك الآن مقارنة ببداية الأسبوع؟</p>
        <div className="space-y-2">
          {FEEL_OPTIONS.map((opt, i) => (
            <button
              key={i}
              onClick={() => setFeeling(i)}
              className="w-full text-right text-xs p-2.5 rounded-lg font-medium"
              style={{ background: feeling === i ? T.primary : T.surfaceAlt, color: feeling === i ? "#fff" : T.muted }}
            >
              {opt}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl p-5" style={{ background: T.surface }}>
        <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>إلى أي مدى أثرت حالتك هذا الأسبوع في عملك أو دراستك أو علاقاتك؟</p>
        <div className="space-y-2">
          {IMPACT_OPTIONS.map((opt, i) => (
            <button
              key={i}
              onClick={() => setImpact(i)}
              className="w-full text-right text-xs p-2.5 rounded-lg font-medium"
              style={{ background: impact === i ? T.primary : T.surfaceAlt, color: impact === i ? "#fff" : T.muted }}
            >
              {opt}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl p-5" style={{ background: T.surface }}>
        <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>أي ملاحظة تحب تضيفها؟ (اختياري)</p>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          className="w-full text-sm p-3 rounded-xl outline-none resize-none"
          style={{ background: T.surfaceAlt, color: T.ink }}
        />
      </div>

      <button
        onClick={() => canSubmit && onSubmit({ commitment, feeling, impact, note })}
        disabled={!canSubmit}
        className="w-full py-3 rounded-xl text-sm font-bold"
        style={{ background: canSubmit ? T.accent : T.surfaceAlt, color: canSubmit ? "#fff" : T.muted }}
      >
        إرسال التقييم
      </button>
    </div>
  );
}

/* Horizontal 7-day progress track: filled dots = engaged days (a daily
   log exists), moving marker = today's position, flag = check-in day. */
function WeekProgressTrack({ startedAt, logs }) {
  const T = useT();
  const elapsedMs = Date.now() - startedAt;
  const fraction = Math.min(1, Math.max(0, elapsedMs / CYCLE_MS));

  const engagedDays = new Set(
    logs.filter((l) => l.ts && l.ts >= startedAt && l.ts < startedAt + CYCLE_MS).map((l) => Math.floor((l.ts - startedAt) / DAY_MS))
  );

  return (
    <div className="rounded-2xl p-5" style={{ background: T.surface }}>
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs font-bold" style={{ color: T.ink }}>أنت هنا</span>
        <span className="text-xs font-bold flex items-center gap-1" style={{ color: T.accent }}>
          <Target size={12} /> التقييم القادم
        </span>
      </div>
      <div className="relative py-4">
        <div className="absolute top-1/2 right-0 left-0 h-1 rounded-full -translate-y-1/2" style={{ background: T.surfaceAlt }} />
        <div
          className="absolute top-1/2 right-0 h-1 rounded-full -translate-y-1/2"
          style={{ background: T.primary, width: `${fraction * 100}%`, transition: "width 1s linear" }}
        />
        <div className="relative flex justify-between">
          {Array.from({ length: 7 }).map((_, i) => {
            const engaged = engagedDays.has(i);
            const isToday = Math.floor(elapsedMs / DAY_MS) === i;
            return (
              <div key={i} className="flex flex-col items-center gap-1">
                <div
                  className="rounded-full flex items-center justify-center"
                  style={{
                    width: isToday ? 16 : 12,
                    height: isToday ? 16 : 12,
                    background: engaged ? T.primary : T.surfaceAlt,
                    border: isToday ? `2px solid ${T.accent}` : "none",
                  }}
                />
                <span className="text-[9px]" style={{ color: T.muted }}>يوم {i + 1}</span>
              </div>
            );
          })}
        </div>
      </div>
      <p className="text-[11px] mt-2" style={{ color: T.muted }}>
        النقاط المعبّأة = أيام سجّلت فيها متابعتك اليومية خلال هذا الأسبوع.
      </p>
    </div>
  );
}

function CountdownBadge({ startedAt }) {
  const T = useT();
  const [, force] = useState(0);
  useEffect(() => {
    const id = setInterval(() => force((x) => x + 1), 30000);
    return () => clearInterval(id);
  }, []);

  const remaining = Math.max(0, startedAt + CYCLE_MS - Date.now());
  const d = Math.floor(remaining / DAY_MS);
  const h = Math.floor((remaining % DAY_MS) / (60 * 60 * 1000));
  const m = Math.floor((remaining % (60 * 60 * 1000)) / (60 * 1000));

  return (
    <div className="rounded-2xl p-5 text-center" style={{ background: T.accentSoft }}>
      <p className="text-xs mb-2" style={{ color: T.primaryDark }}>الوقت المتبقي لتقييم "سند" لتجاوبك</p>
      <div className="flex justify-center gap-4">
        {[["يوم", d], ["ساعة", h], ["دقيقة", m]].map(([label, v]) => (
          <div key={label}>
            <div className="text-2xl font-extrabold" style={{ color: T.primary }}>{v}</div>
            <div className="text-[10px]" style={{ color: T.muted }}>{label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

const WEEK_ORDINALS = ["الأول", "الثاني", "الثالث", "الرابع", "الخامس", "السادس", "السابع", "الثامن", "التاسع", "العاشر"];
function weekLabel(n) {
  return n <= WEEK_ORDINALS.length ? `الأسبوع ${WEEK_ORDINALS[n - 1]}` : `الأسبوع رقم ${n}`;
}

/* ---------------------------------------------------------
   Week history / progress comparison across past cycles
--------------------------------------------------------- */
function WeekHistoryScreen({ history, currentWeek, onBack }) {
  const T = useT();

  // Build a unified timeline: archived weeks + the current in-progress one.
  const timeline = [...history];
  if (currentWeek) timeline.push({ ...currentWeek, inProgress: true });

  const scoreOf = (w) => (w.checkIn ? w.checkIn.commitment + w.checkIn.feeling : null);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <button onClick={onBack} aria-label="رجوع" className="w-11 h-11 shrink-0 flex items-center justify-center rounded-full" style={{ background: T.surfaceAlt }}>
          <ChevronRight size={16} color={T.muted} />
        </button>
        <h2 className="text-base font-extrabold" style={{ color: T.ink }}>سجل الأسابيع والتقدم</h2>
      </div>

      {timeline.length === 0 && (
        <p className="text-sm text-center py-8" style={{ color: T.muted }}>ما فيه أسابيع سابقة بعد.</p>
      )}

      <div className="space-y-3">
        {timeline.map((w, i) => {
          const score = scoreOf(w);
          const prevScore = i > 0 ? scoreOf(timeline[i - 1]) : null;
          let trend = null;
          if (score !== null && prevScore !== null) {
            trend = score > prevScore ? "up" : score < prevScore ? "down" : "same";
          }
          return (
            <div key={i} className="rounded-2xl p-4" style={{ background: T.surface }}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-bold" style={{ color: T.ink }}>{weekLabel(w.week || i + 1)}</span>
                <div className="flex items-center gap-2">
                  {w.inProgress && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-bold" style={{ background: T.accentSoft, color: T.primaryDark }}>جارية الآن</span>
                  )}
                  {trend === "up" && <span className="text-xs font-bold" style={{ color: T.primary }}>▲ تحسّن</span>}
                  {trend === "down" && <span className="text-xs font-bold" style={{ color: T.crisis }}>▼ تراجع</span>}
                  {trend === "same" && <span className="text-xs font-bold" style={{ color: T.muted }}>▬ نفس المستوى</span>}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 mb-2">
                {(w.focus_areas || []).map((f, j) => (
                  <span key={j} className="text-[10px] px-2 py-1 rounded-full" style={{ background: T.surfaceAlt, color: T.muted }}>{f.title}</span>
                ))}
              </div>

              {score !== null ? (
                <div>
                  <div className="w-full h-1.5 rounded-full mb-1" style={{ background: T.surfaceAlt }}>
                    <div className="h-1.5 rounded-full" style={{ width: `${(score / 6) * 100}%`, background: T.primary }} />
                  </div>
                  <p className="text-[11px]" style={{ color: T.muted }}>تقييم الأسبوع: {score}/6</p>
                </div>
              ) : (
                <p className="text-[11px]" style={{ color: T.muted }}>{w.inProgress ? "لسا ما انتهى وقت التقييم" : "ما اتقيّمت"}</p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MyPathScreen({ onOpenCompass, onOpenJourneys, activeJourneyEnrollment, weeklyPlanProps: { showPlusNotice, ...weeklyPlanProps } }) {
  const T = useT();
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-extrabold" style={{ color: T.ink }}>مساري</h2>
        <p className="text-xs mt-1 leading-6" style={{ color: T.muted }}>خطتك، بوصلتك، ورحلتك النشطة — كل الاستمرارية بمكان وحد.</p>
      </div>

      <button onClick={onOpenCompass} className="w-full rounded-2xl p-4 flex items-center justify-between" style={{ background: T.surface, border: `1.5px solid ${T.primary}` }}>
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl" style={{ background: T.accentSoft }}><Compass size={17} color={T.primary} /></div>
          <div className="text-right">
            <div className="text-sm font-bold" style={{ color: T.ink }}>بوصلة تنفس</div>
            <div className="text-[11px]" style={{ color: T.muted }}>افهم أسبوعك واختر خطوتك القادمة</div>
          </div>
        </div>
        <ChevronLeft size={16} color={T.muted} />
      </button>

      <button onClick={onOpenJourneys} className="w-full rounded-2xl p-4 flex items-center justify-between" style={{ background: T.surface, border: `1.5px solid ${T.primary}` }}>
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl" style={{ background: T.accentSoft }}><Map size={17} color={T.primary} /></div>
          <div className="text-right">
            <div className="text-sm font-bold" style={{ color: T.ink }}>رحلات تنفس</div>
            <div className="text-[11px]" style={{ color: T.muted }}>
              {activeJourneyEnrollment ? `متابع رحلتك — ${activeJourneyEnrollment.dayStates.filter((d) => d.status === "completed").length} من ${activeJourneyEnrollment.totalDays} أيام` : "مسارات قصيرة، خطوة واحدة كل يوم"}
            </div>
          </div>
        </div>
        <ChevronLeft size={16} color={T.muted} />
      </button>

      <div className="pt-1">
        <h3 className="text-sm font-bold mb-2" style={{ color: T.ink }}>خطتك الأسبوعية</h3>
        {showPlusNotice && <PlusNotice text="الخطة الأسبوعية متاحة لمشتركي تنفس+." storeText="الخطة الأسبوعية غير متاحة لحسابك حالياً." onRequirePlus={weeklyPlanProps.onRequirePlus} />}
        <WeeklyPlanScreen {...weeklyPlanProps} />
      </div>
    </div>
  );
}

function WeeklyPlanScreen({ logs, screenings, activePlan, onSetActivePlan, planHistory, onArchivePlan, onGoToTracking, onGoToScreening, user, requireAuth, cbtPendingActions, onConsumeCbtActions, onCrisis, onRequirePlus }) {
  const T = useT();
  const weekly = computeWeeklyAverages(logs);
  const [sample, setSample] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [checkInResult, setCheckInResult] = useState(null);
  const [showHistory, setShowHistory] = useState(false);

  // Unlock condition: either 7 days of daily tracking, or at least one
  // completed screening — we need SOME real signal before building a plan.
  const trackedDays = logs.length;
  const hasScreening = screenings.length > 0;
  const unlocked = trackedDays >= 7 || hasScreening;

  /* ------------------------------------------------------------
     كان هذا النداء يذهب إلى api.anthropic.com **مباشرة من
     المتصفح وبلا ترويسة مصادقة** — نمط يعمل داخل Claude Artifacts
     وحدها. على app.kanaf.me (عنوان التطبيق آنذاك) يفشل دائماً، فبوصلة تنفس كانت معطّلة
     في الإنتاج بالكامل.

     المفتاح لم يكن مسرّباً (لا وجود له في الحزمة إطلاقاً)، فالإصلاح
     تحويل العنوان لا بناء جديد: الخادم يحمل المفتاح ويطبّق
     موجّه النظام من جهته (assistant/ في الخادم).

     auth: true لأن /api/plan صار يشترط حساباً موثَّقاً — نداء
     نموذج بلا مصادقة نزيف مالي مفتوح. وفحص إشارة الخطر في الخادم
     يسبق المصادقة، فمسار الأمان لا يُحجب.
     ------------------------------------------------------------ */
  const callPlanAPI = async (dataNote, extra = {}) => {
    const r = await api("/api/plan", { method: "POST", body: { dataNote, ...extra }, auth: true });
    /* {crisis:true} يصل بحالة 200، فيمرّ من فوق فحص r.ok. وهذا
       بالضبط ما كان يجعله يُكتب «خطة» فارغة. يُلتقط أولاً. */
    if (r.ok && r.data && r.data.crisis) return { crisis: true };
    if (!r.ok) throw Object.assign(new Error("plan_failed"), { offline: r.offline, status: r.status, code: r.data?.error, capMessage: assistantCapMessage(r.data) });
    return r.data;
  };

  /* رسالة لكل سبب. كانت رسالة واحدة تغطي انقطاع الشبكة وانتهاء
     الجلسة وفشل المزوّد وردّاً غير صالح — فلا المستخدم يعرف ما
     يفعل ولا نحن نعرف ما وقع. */
  const planErrorMessage = (e) => {
    if (e?.offline) return "ما قدرنا نتصل بالخادم. تأكد من اتصالك وحاول مرة ثانية.";
    if (e?.capMessage) return e.capMessage;
    if (e?.status === 402) return STORE_MODE ? "الخطة الأسبوعية غير متاحة لحسابك حالياً." : "الخطة الأسبوعية متاحة لمشتركي تنفس+.";
    if (e?.status === 401) return "انتهت جلستك. سجّل دخولك من جديد ثم حاول.";
    if (e?.status === 409) return "طلبك السابق ما زال قيد التنفيذ. انتظر لحظة.";
    if (e?.status === 429) return "طلبات كثيرة الحين. جرّب بعد دقائق.";
    if (e?.code === "plan_provider_failed") return "خدمة بناء الخطة مشغولة الحين. جرّب بعد شوي.";
    if (e?.code === "plan_invalid_response") return "وصلنا رد غير مكتمل. جرّب مرة ثانية.";
    return "تعذّر توليد الخطة الآن، جرّب مرة ثانية.";
  };

  const generate = async () => {
    if (!unlocked) return;
    if (requireAuth && !requireAuth('aiProcessing')) return;
    setLoading(true);
    setError(null);
    try {
      const demographicNote = user?.gender || user?.ageRange
        ? `\nمعلومات المستخدم: ${user.gender ? (user.gender === "male" ? "ذكر" : "أنثى") : ""}${user.gender && user.ageRange ? "، " : ""}${user.ageRange ? `الفئة العمرية ${user.ageRange}` : ""}.`
        : "";
      const cbtActionsNote = cbtPendingActions && cbtPendingActions.length
        ? `\nخطوات اقترحها المستخدم من أدوات تنفس (CBT) وودّ إضافتها لخطته — أعطها أولوية حقيقية بالخطة، ودمجها أو استخدمها كما هي بدل اختراع خطوات جديدة: ${cbtPendingActions.map((a) => `"${a.text}"`).join("، ")}.`
        : "";
      const dataNote = `${
        weekly
          ? `متوسطات آخر ${weekly.count} أيام: المزاج ${weekly.mood}/10، النوم ${weekly.sleep}/10، الطاقة ${weekly.energy}/10.`
          : "لا توجد بيانات متابعة يومية بعد — قدّم خطة عامة متوازنة."
      }${demographicNote}${cbtActionsNote}
نتائج الاستبيانات: ${
        screenings.length
          ? screenings.map((s) => `${INSTRUMENTS.find((i) => i.k === s.kind)?.t || s.kind} = ${s.total} (${s.band.label})`).join(" | ")
          : "لا توجد"
      }`;
      const parsed = await callPlanAPI(dataNote, { source: "initial" });
      /* ⚠️ كان الرد يُكتب خطةً نشطة بلا فحص. ورد جدار الأمان
         { crisis: true } يصل بحالة 200، فكانت تستقر «خطة» بلا
         ملخّص ولا مجالات تركيز — والأخطر أن من يحتاج مسار الأمان
         كان يحصل على شاشة خطة فارغة بدله. */
      if (parsed?.crisis) { onCrisis && onCrisis(); return; }
      onSetActivePlan({ ...parsed, startedAt: Date.now(), week: parsed?.plan?.week || 1 });
      if (cbtPendingActions && cbtPendingActions.length) onConsumeCbtActions && onConsumeCbtActions();
    } catch (e) {
      setError(planErrorMessage(e));
      if (e?.status === 402 && onRequirePlus) onRequirePlus();
    } finally {
      setLoading(false);
    }
  };

  const submitCheckIn = async (result) => {
    setCheckInResult(result);
    setLoading(true);
    setError(null);
    try {
      const prevAreas = (activePlan.focus_areas || []).map((f) => f.title).join("، ");
      // Full history of every focus-area title used so far, so the AI
      // actively avoids repeating the same "sleep/movement/social" trio
      // week after week.
      const allPastTitles = [
        ...planHistory.flatMap((h) => (h.focus_areas || []).map((f) => f.title)),
        ...prevAreas.split("، ").filter(Boolean),
      ];
      const uniquePastTitles = [...new Set(allPastTitles)];
      const demographicNote = user?.gender || user?.ageRange
        ? `معلومات المستخدم: ${user.gender ? (user.gender === "male" ? "ذكر" : "أنثى") : ""}${user.gender && user.ageRange ? "، " : ""}${user.ageRange ? `الفئة العمرية ${user.ageRange}` : ""}.\n`
        : "";
      const cbtActionsNote = cbtPendingActions && cbtPendingActions.length
        ? `خطوات اقترحها المستخدم من أدوات تنفس (CBT) وودّ إضافتها لخطته الجديدة: ${cbtPendingActions.map((a) => `"${a.text}"`).join("، ")}.\n`
        : "";

      const dataNote = `${demographicNote}${cbtActionsNote}هذي متابعة أسبوعية على خطة سابقة (الأسبوع رقم ${activePlan.week || 1} كان جارياً). مجالات التركيز بالأسبوع الأخير: ${prevAreas}.
مجالات التركيز المستخدمة سابقاً بكل الأسابيع (تجنّب تكرارها حرفياً): ${uniquePastTitles.length ? uniquePastTitles.join("، ") : "لا يوجد"}.
تقييم المستخدم لالتزامه: "${["ما التزمت", "التزمت بجزء بسيط", "التزمت بمعظمها", "التزمت بالكامل"][result.commitment]}".
تقييم المستخدم لحالته مقارنة بالأسبوع اللي فات: "${["أسوأ", "نفس الشي", "أفضل شوي", "أفضل بوضوح"][result.feeling]}".
تأثير حالته هذا الأسبوع على عمله/دراسته/علاقاته: "${["ما أثّرت أبداً", "تأثير بسيط", "تأثير متوسط", "تأثير كبير"][result.impact]}".
${result.note ? `ملاحظة المستخدم: ${result.note}` : ""}
متوسطات آخر ${weekly?.count || 0} أيام: ${weekly ? `المزاج ${weekly.mood}/10، النوم ${weekly.sleep}/10، الطاقة ${weekly.energy}/10.` : "لا توجد بيانات كافية."}
نتائج الاستبيانات: ${
        screenings.length
          ? screenings.map((s) => `${INSTRUMENTS.find((i) => i.k === s.kind)?.t || s.kind} = ${s.total} (${s.band.label})`).join(" | ")
          : "لا توجد"
      }
لو التزامه وتحسّنه جيدين، طوّر نفس الاتجاه لخطوة أصعب قليلاً أو انتقل لمجال جديد. لو كان متعثر، غيّر المجال كلياً لشي أسهل وأبسط، لا تكرر نفس الخطوة اللي فشل فيها. لو كان التأثير الوظيفي "كبير"، أضف specialist_note ينصح بمراجعة أخصائي حتى لو الالتزام والتحسّن يبدون مقبولين.`;
      const parsed = await callPlanAPI(dataNote, { source: "weekly_checkin", checkIn: result });
      if (parsed?.crisis) { onCrisis && onCrisis(); return; }
      onArchivePlan({ ...activePlan, checkIn: result });
      onSetActivePlan({ ...parsed, startedAt: Date.now(), week: parsed?.plan?.week || (activePlan.week || 1) + 1 });
      if (cbtPendingActions && cbtPendingActions.length) onConsumeCbtActions && onConsumeCbtActions();
      setCheckInResult(null);
    } catch (e) {
      setError(planErrorMessage(e));
      // الاستحقاق انتهى قبل المتابعة: لا يبقى عالقاً على «سند يجهّز أسبوعك».
      if (e?.status === 402) { setCheckInResult(null); if (onRequirePlus) onRequirePlus(); }
    } finally {
      setLoading(false);
    }
  };

  if (showHistory) {
    return <WeekHistoryScreen history={planHistory} currentWeek={activePlan} onBack={() => setShowHistory(false)} />;
  }

  /* ---------- Sample preview (no active plan needed) ---------- */
  if (sample) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl p-3 flex items-center gap-2" style={{ background: T.accentSoft }}>
          <Sparkles size={14} color={T.accent} />
          <span className="text-[11px]" style={{ color: T.primaryDark }}>هذا مثال توضيحي فقط — مو مبني على بياناتك الفعلية</span>
        </div>
        <div className="rounded-2xl p-4" style={{ background: T.primaryDark }}>
          <p className="text-sm text-white leading-6">{sample.summary}</p>
        </div>
        {sample.focus_areas.map((f, i) => (
          <div key={i} className="rounded-2xl p-4" style={{ background: T.surface }}>
            <div className="flex items-center gap-2 mb-1">
              <Target size={15} color={T.accent} />
              <span className="text-sm font-bold" style={{ color: T.ink }}>{f.title}</span>
            </div>
            <p className="text-xs" style={{ color: T.muted }}>الهدف: {f.goal}</p>
            <p className="text-xs mt-1" style={{ color: T.primary }}>خطوة هالأسبوع: {f.small_step}</p>
          </div>
        ))}
        <button onClick={() => setSample(null)} className="w-full py-2.5 rounded-xl text-xs font-bold" style={{ background: T.surfaceAlt, color: T.muted }}>
          رجوع
        </button>
      </div>
    );
  }

  /* ---------- No active plan yet ---------- */
  if (!activePlan) {
    if (!unlocked) {
      return (
        <div className="space-y-4">
          <div className="rounded-2xl p-5 text-center" style={{ background: T.surfaceAlt }}>
            <Lock size={26} color={T.muted} className="mx-auto mb-2" />
            <p className="text-sm font-bold" style={{ color: T.ink }}>ما نقدر نبني لك خطة الآن</p>
            <p className="text-xs mt-1 leading-6" style={{ color: T.muted }}>
              نحتاج نفهم وضعك أول عشان الخطة تكون مفيدة لك فعلاً، مو عامة بلا معنى.
              اختر أحد الطريقين وبعدها الخطة تصير متاحة:
            </p>
          </div>

          <div className="rounded-2xl p-5" style={{ background: T.surface }}>
            <div className="flex items-center gap-2 mb-2">
              <Activity size={16} color={T.primary} />
              <span className="text-sm font-bold" style={{ color: T.ink }}>الطريق الأول: تابع أسبوع كامل</span>
            </div>
            <p className="text-xs leading-6" style={{ color: T.muted }}>
              سجّل متابعتك اليومية (مزاج، نوم، طاقة) لمدة 7 أيام، وبعدها نقدر
              نبني خطة مبنية فعلاً على نمط أسبوعك.
            </p>
            <div className="w-full h-1.5 rounded-full my-3" style={{ background: T.surfaceAlt }}>
              <div className="h-1.5 rounded-full" style={{ width: `${Math.min(100, (trackedDays / 7) * 100)}%`, background: T.primary }} />
            </div>
            <p className="text-[11px] mb-3" style={{ color: T.muted }}>سجّلت {trackedDays} من 7 أيام</p>
            <button onClick={onGoToTracking} className="w-full py-2.5 rounded-xl text-xs font-bold" style={{ background: T.primary, color: "#fff" }}>
              روح لصفحة المتابعة
            </button>
          </div>

          <div className="rounded-2xl p-5" style={{ background: T.surface }}>
            <div className="flex items-center gap-2 mb-2">
              <ClipboardList size={16} color={T.accent} />
              <span className="text-sm font-bold" style={{ color: T.ink }}>أو الطريق الثاني: مقياس فرز سريع</span>
            </div>
            <p className="text-xs leading-6" style={{ color: T.muted }}>
              جاوب على استبيان PHQ-9 أو GAD-7 (دقيقتين بس) عشان نفهمك بشكل أسرع
              ونبني لك خطة مناسبة فوراً بدون انتظار أسبوع كامل.
            </p>
            <button onClick={onGoToScreening} className="w-full mt-3 py-2.5 rounded-xl text-xs font-bold" style={{ background: T.accent, color: "#fff" }}>
              روح لصفحة المقاييس
            </button>
          </div>

          <button
            onClick={() => setSample(SAMPLE_PLAN)}
            className="w-full py-2 rounded-xl text-xs font-bold"
            style={{ background: "transparent", color: T.primary }}
          >
            بس ودّي أشوف شكل الخطة بمثال جاهز
          </button>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        <Disclaimer />
        {weekly && (
          <div className="rounded-2xl p-5" style={{ background: T.surface }}>
            <h3 className="text-sm font-bold mb-3" style={{ color: T.ink }}>ملخص آخر {weekly.count} أيام</h3>
            <div className="grid grid-cols-3 gap-2 text-center">
              {[["المزاج", weekly.mood], ["النوم", weekly.sleep], ["الطاقة", weekly.energy]].map(([l, v]) => (
                <div key={l} className="p-3 rounded-xl" style={{ background: T.surfaceAlt }}>
                  <div className="text-lg font-extrabold" style={{ color: T.primary }}>{v}</div>
                  <div className="text-[11px]" style={{ color: T.muted }}>{l} / 10</div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="rounded-2xl p-3 flex items-center gap-2" style={{ background: T.accentSoft }}>
          <Check size={14} color={T.primary} />
          <span className="text-[11px]" style={{ color: T.primaryDark }}>
            {hasScreening ? "عندنا نتيجة استبيان — جاهزين نبني خطتك" : `تابعت ${trackedDays} يوم — جاهزين نبني خطتك`}
          </span>
        </div>

        {cbtPendingActions && cbtPendingActions.length > 0 && (
          <div className="rounded-2xl p-3 flex items-center gap-2" style={{ background: T.accentSoft }}>
            <RotateCcw size={14} color={T.primary} />
            <span className="text-[11px]" style={{ color: T.primaryDark }}>
              عندك {cbtPendingActions.length} {cbtPendingActions.length === 1 ? "خطوة" : "خطوات"} من أدوات تنفس جاهزة تنضاف لخطتك
            </span>
          </div>
        )}

        <div className="space-y-2">
          <button
            onClick={generate}
            disabled={loading}
            className="w-full py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2"
            style={{ background: T.accent, color: "#fff" }}
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
            {loading ? "جارٍ إعداد الخطة…" : "ابدأ خطة الأسبوع الأول"}
          </button>
          <button
            onClick={() => setSample(SAMPLE_PLAN)}
            className="w-full py-2 rounded-xl text-xs font-bold"
            style={{ background: "transparent", color: T.primary }}
          >
            أو شاهد شكل الخطة بمثال جاهز
          </button>
        </div>

        {error && <p className="text-xs text-center" style={{ color: T.crisis }}>{error}</p>}
      </div>
    );
  }

  /* ---------- Active plan: still within the 7-day window ---------- */
  const cycleOver = Date.now() >= activePlan.startedAt + CYCLE_MS;

  if (!cycleOver) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold" style={{ color: T.ink }}>{weekLabel(activePlan.week || 1)}</h2>
          <div className="flex items-center gap-2">
            {planHistory.length > 0 && (
              <button onClick={() => setShowHistory(true)} className="flex items-center gap-1 px-2.5 py-1.5 rounded-full" style={{ background: T.surfaceAlt }} aria-label="سجل الأسابيع">
                <History size={14} color={T.muted} />
                <span className="text-[11px] font-bold" style={{ color: T.muted }}>الأسابيع الماضية</span>
              </button>
            )}
            <span className="text-[11px] px-2.5 py-1 rounded-full font-bold" style={{ background: T.accentSoft, color: T.primaryDark }}>خطة نشطة</span>
          </div>
        </div>
        <CountdownBadge startedAt={activePlan.startedAt} />
        <WeekProgressTrack startedAt={activePlan.startedAt} logs={logs} />

        <div className="rounded-2xl p-4" style={{ background: T.primaryDark }}>
          <p className="text-sm text-white leading-6">{activePlan.summary}</p>
        </div>
        {activePlan.focus_areas?.map((f, i) => (
          <div key={i} className="rounded-2xl p-4" style={{ background: T.surface }}>
            <div className="flex items-center gap-2 mb-1">
              <Target size={15} color={T.accent} />
              <span className="text-sm font-bold" style={{ color: T.ink }}>{f.title}</span>
            </div>
            <p className="text-xs" style={{ color: T.muted }}>الهدف: {f.goal}</p>
            <p className="text-xs mt-1" style={{ color: T.primary }}>خطوة هالأسبوع: {f.small_step}</p>
          </div>
        ))}
        {activePlan.specialist_note && (
          <div className="rounded-2xl p-4 flex gap-2" style={{ background: T.crisisSoft }}>
            <AlertTriangle size={16} color={T.crisis} className="shrink-0 mt-0.5" />
            <p className="text-xs leading-6" style={{ color: T.crisis }}>{activePlan.specialist_note}</p>
          </div>
        )}

        {/* ⚠️ حُذف من هنا: زر «🧪 تخطي الانتظار وعرض الاستبيان الآن
            (للتجربة فقط)». كان يعيد كتابة startedAt إلى ما قبل نهاية
            الدورة فيفتح تقييم «سند» فوراً.

            وهو أداة تطوير لا ميزة: الانتظار سبعة أيام هو **معنى**
            المتابعة الأسبوعية، وتخطّيه يجعل المستخدم يقيس أسبوعاً
            لم يعشه — فيخرج تقرير عن فترة لا وجود لها. وأخطر منه أنه
            كان يغيّر التاريخ في المتصفح وحده، بينما الخطة صارت
            محفوظة في القاعدة منذ هذه المرحلة، فتنشأ نسختان
            متعارضتان لبداية الدورة نفسها.

            هذا ثاني زر تطوير يُحذف في هذه المرحلة بعد «🧪 اختبار
            الانتهاء» في شاشة الاشتراك. */}
      </div>
    );
  }

  /* ---------- Cycle finished: show result or the check-in survey ---------- */
  if (checkInResult) {
    const score = checkInResult.commitment + checkInResult.feeling; // 0..6
    const good = score >= 4 && checkInResult.impact <= 1;
    return (
      <div className="space-y-4">
        <div className="rounded-2xl p-6 text-center" style={{ background: good ? T.accentSoft : T.crisisSoft }}>
          {loading ? (
            <>
              <Loader2 size={24} className="animate-spin mx-auto mb-2" color={good ? T.primary : T.crisis} />
              <p className="text-sm" style={{ color: T.ink }}>سند يجهّز أسبوعك الجديد...</p>
            </>
          ) : (
            <p className="text-sm leading-6" style={{ color: T.ink }}>
              {good ? "أمورك تمام 🎉 مستمر بشكل جيد، خلّينا نكمل بنفس الاتجاه." : "خلّينا نعدّل الخطة شوي عشان تناسب أسبوعك الجاي أكثر."}
            </p>
          )}
        </div>
        {error && <p className="text-xs text-center" style={{ color: T.crisis }}>{error}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h2 className="text-base font-extrabold" style={{ color: T.ink }}>تقييم {weekLabel(activePlan.week || 1)}</h2>
      <CheckInSurvey onSubmit={submitCheckIn} />
    </div>
  );
}

/* ---------------------------------------------------------
   Chat screen — guarded AI support assistant
--------------------------------------------------------- */

/* ------------------------------------------------------------
   سند والكيبورد — KANAF-ORD-0035/4، ثم KANAF-ORD-0036
   ------------------------------------------------------------
   iOS Safari لا يصغّر الصفحة حين يظهر الكيبورد: يصغر «المنظور
   المرئي» (visualViewport) وحده، و70vh تبقى محسوبة على الشاشة كاملة.

   لماذا فشلت المحاولة الأولى على آيفون حقيقي: حقل سند كان 14px، وSafari
   يكبّر الصفحة تلقائياً عند التركيز في أي حقل خطّه أقل من 16px (ما لم
   يمنعه وسم viewport، ولا نمسّه). فصار visualViewport.scale ≈ 1.14،
   والحلّ الأول يتنحّى عند أي تكبير، فبقي 70vh كما كان، والتكبير نفسه
   يقصّ زرّ الإرسال من طرف الشاشة.

   الحلّ الآن لسند وحده، وما دام حقله مركَّزاً والكيبورد ظاهراً:
   1. خطّ حقل سند 16px، فلا يكبّر Safari أصلاً.
   2. شاشة سند تُثبَّت على ما تراه العين: position:fixed، أعلاها عند
      vv.offsetTop وارتفاعها vv.height (وعرضها وطرفها من vv كذلك)، فلا
      يهمّ كم أزاح Safari الصفحة. الرسائل تُمرَّر داخل صندوقها.
   3. الصفحة خلفها مقفلة عن التمرير، وعند الإغلاق أو مغادرة الشاشة تعود
      أنماط <body> كما كانت حرفياً ويعود التمرير إلى حيث تركه المستخدم
      لحظة لمس الحقل (قبل أن يزيح Safari الصفحة).
   خلاف ذلك (لا تركيز، لا كيبورد، تكبير بالإصبع، متصفّح بلا
   visualViewport) يبقى كل شيء كما كان: 70vh.
   شريط التنقّل يختفي خلف الكيبورد أثناء الكتابة — مقبول بالأمر.

   للتراجع: اجعل السطر التالي false (يعود 70vh وخطّ 14px كما قبل ORD-0035).
   ------------------------------------------------------------ */
const SANAD_VIEWPORT_ANCHOR = true;
const SANAD_KEYBOARD_MIN_COVER = 120; // أقل من هذا ليس كيبورداً (شريط عنوان يختفي مثلاً)
const SANAD_LOCK_PROPS = ["position", "top", "left", "right", "width", "overflow"];

function useSanadViewportAnchor(active) {
  const [box, setBox] = useState(null); // null = التخطيط المعتاد (70vh)
  // layout effect: يُقرأ موضع المستخدم في نفس لحظة التركيز، قبل أي إزاحة من Safari.
  useLayoutEffect(() => {
    const vv = typeof window !== "undefined" ? window.visualViewport : null;
    if (!SANAD_VIEWPORT_ANCHOR || !active || !vv) { setBox(null); return undefined; }
    const userX = window.scrollX, userY = window.scrollY;
    const body = document.body.style;
    let saved = null; // أنماط <body> قبل القفل، كما هي حرفياً
    const lock = () => {
      if (saved) return;
      saved = SANAD_LOCK_PROPS.map((k) => [k, body.getPropertyValue(k), body.getPropertyPriority(k)]);
      const y = window.scrollY;
      body.position = "fixed"; body.top = `-${y}px`; body.left = "0"; body.right = "0"; body.width = "100%"; body.overflow = "hidden";
    };
    const unlock = () => {
      if (!saved) return;
      saved.forEach(([k, v, p]) => (v ? body.setProperty(k, v, p) : body.removeProperty(k)));
      if (!document.body.getAttribute("style")) document.body.removeAttribute("style");
      saved = null;
      window.scrollTo(userX, userY);
    };
    const update = () => {
      // المنظور التخطيطي لا يتغيّر بالكيبورد؛ المرئي وحده يصغر.
      const covered = Math.max(window.innerHeight, document.documentElement.clientHeight) - vv.height;
      if (vv.scale > 1.01 || covered < SANAD_KEYBOARD_MIN_COVER) {
        // الصندوق يعود إلى مكانه في الصفحة أولاً، ثم يُعاد التمرير — وإلا قصُرت
        // الصفحة لحظتها فقُصّ التمرير المستعاد.
        if (saved) { flushSync(() => setBox(null)); unlock(); } else setBox((b) => (b ? null : b));
        return;
      }
      lock();
      const next = { top: Math.round(vv.offsetTop), left: Math.round(vv.offsetLeft), width: Math.round(vv.width), height: Math.round(vv.height) };
      setBox((b) => (b && b.top === next.top && b.left === next.left && b.width === next.width && b.height === next.height ? b : next));
    };
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      unlock();
    };
  }, [active]);
  // حين يزول التركيز يعود الصندوق إلى مكانه في نفس الرسم الذي يُفكّ فيه القفل.
  return active ? box : null;
}

/* KANAF-ORD-0042 §2: نصوص زرّ البلاغ لكل حالة. «تم الإرسال» لا يظهر إلا بعد ردّ الخادم بالنجاح. */
const FLAG_LABEL = { sending: "جارٍ إرسال ملاحظتك…", sent: "تم إرسال ملاحظتك، شكراً" };

/* إعلان «للمشتركين» فوق سند والخطة الأسبوعية — KANAF-ORD-0050. في وضع المتجر: نصّ محايد بلا زر ولا ذكر شراء. */
function PlusNotice({ text, storeText, onRequirePlus }) {
  const T = useT();
  return (
    <div data-testid="plus-notice" className="rounded-xl p-3 mb-3 flex items-center justify-between gap-2 shrink-0" style={{ background: T.accentSoft }}>
      <span className="text-[11px] font-bold leading-5 md:text-xs" style={{ color: T.primaryDark }}>{STORE_MODE ? storeText : text}</span>
      {!STORE_MODE && (
        <button onClick={onRequirePlus} className="text-[11px] font-bold px-3 py-1.5 rounded-lg shrink-0 md:min-h-[44px]" style={{ background: T.primary, color: "#fff" }}>
          شوف الباقات
        </button>
      )}
    </div>
  );
}

/* نصّ يكتبه الخادم للمستخدم: سقف اليوم والقاطع العام لسند والخطة — KANAF-ORD-0050 §3. */
const ASSISTANT_CAP_CODES = ["assistant_daily_limit", "assistant_busy"];
const assistantCapMessage = (data) =>
  (data && ASSISTANT_CAP_CODES.includes(data.error) && typeof data.message === "string" && data.message) || null;

function ChatScreen({ context, onCrisis, requireAuth, onOpenCbtTool, extraContext, initialAssistantMessage, showPlusNotice, onRequirePlus }) {
  const T = useT();
  const [messages, setMessages] = useState([
    { role: "assistant", text: initialAssistantMessage || "أهلاً، أنا سند 🌿 أقدر أساعدك تفهم اللي تحس فيه أكثر وأقترح لك خطوات دعم بسيطة. وش ودك تحكي عنه اليوم؟" },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const endRef = useRef(null);
  const listRef = useRef(null);
  const [inputFocused, setInputFocused] = useState(false);
  const kb = useSanadViewportAnchor(inputFocused);

  /* KANAF-ORD-0042 §2 (AP-3): بلاغ «الإجابة غير مناسبة أو غير آمنة» يُرسل فعلاً إلى الخادم،
     ولا يقول «تم إرسال ملاحظتك» إلا بعد نجاح الإرسال. كان يغيّر حالة محلية ويَعِد ولا يصل شيء.
     يُرسل نصّ جواب سند وحده — لا رسالة المستخدم ولا المحادثة. وإن فشل: نصّ يقول ما حدث،
     والزرّ نفسه يعيد المحاولة (الخادم يجعل البلاغ المكرّر صفّاً واحداً). */
  const reportReply = async (i) => {
    const target = messages[i];
    if (!target || !target.answer || target.flag === "sending" || target.flag === "sent") return;
    const mark = (flag) => setMessages((all) => all.map((x, j) => (j === i ? { ...x, flag } : x)));
    mark("sending");
    let r;
    try { r = await api("/api/me/sanad-reports", { method: "POST", body: { reply: target.text }, auth: true }); }
    catch { r = { ok: false, offline: true }; }
    if (r && r.ok) { mark("sent"); return; }
    const failed = !r || r.offline ? "ما وصلت ملاحظتك — تأكد من الاتصال واضغط هنا لإعادة الإرسال"
      : r.status === 429 ? "ما وصلت ملاحظتك: أرسلت ملاحظات كثيرة اليوم. اضغط هنا لإعادة المحاولة لاحقاً"
      : r.status === 401 ? "ما وصلت ملاحظتك: انتهت جلستك. سجّل دخولك ثم اضغط هنا"
      : "ما وصلت ملاحظتك — اضغط هنا لإعادة الإرسال";
    mark({ failed });
  };

  useEffect(() => {
    /* والكيبورد ظاهر يُمرَّر صندوق الرسائل وحده: scrollIntoView يمرّر الصفحة
       المقفلة خلف سند. */
    if (kb && listRef.current) { listRef.current.scrollTop = listRef.current.scrollHeight; return; }
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);
  /* تغيّر حجم الشاشة المثبّتة: آخر رسالة تبقى ظاهرة. وعند فكّ التثبيت لا
     يُمرَّر شيء، كي يبقى تمرير الصفحة حيث أعاده الخطّاف. */
  useEffect(() => {
    if (kb && listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [kb?.height, kb?.top]);

  const send = async () => {
    const text = input.trim();
    if (!text || loading) return;

    // Safety first: crisis detection is NEVER gated behind login.
    if (containsCrisisSignal(text)) {
      setMessages((m) => [...m, { role: "user", text }]);
      setInput("");
      onCrisis("chat_keyword");
      return;
    }

    if (requireAuth && !requireAuth('aiProcessing')) return;

    const nextMessages = [...messages, { role: "user", text }];
    setMessages(nextMessages);
    setInput("");
    setLoading(true);

    try {
      const contextNote = `[بيانات سياقية عن المستخدم — لا تعرضها حرفياً، استخدمها فقط لتخصيص ردك]\n${context}${extraContext ? `\n${extraContext}` : ""}`;
      /* آخر 30 رسالة فقط (KANAF-ORD-0001 X08): الخادم صار يضع سقفاً
         لطول المحادثة وعددها، والتاريخ الكامل كان يُرسل في كل نداء. */
      const apiMessages = [
        { role: "user", content: contextNote },
        { role: "assistant", content: "تم استلام السياق، سأستخدمه بحذر ولن أكرره حرفياً." },
        ...nextMessages.filter((m) => !m.notice).slice(-30).map((m) => ({ role: m.role, content: m.text })),
      ];

      /* نفس تحويل نداء الخطة: الخادم يحمل المفتاح ويطبّق موجّه
         النظام من جهته، فما عاد نداء المتصفح المباشر الذي كان
         يفشل دائماً على app.kanaf.me (عنوان التطبيق آنذاك) — «سند» كان معطّلاً بالكامل
         في الإنتاج بسببه. */
      const r = await api("/api/chat", { method: "POST", body: { messages: apiMessages }, auth: true });
      if (!r.ok) {
        /* رسالة لكل سبب بدل «خطأ في الاتصال» للجميع. */
        const why = r.offline ? "صار خطأ في الاتصال. تأكد من الشبكة وحاول مرة ثانية."
          : assistantCapMessage(r.data) ? assistantCapMessage(r.data)
          : r.status === 402 ? (STORE_MODE ? "سند غير متاح لحسابك حالياً." : "سند متاح لمشتركي تنفس+. اضغط «شوف الباقات» وتقدر تشترك.")
          : r.status === 429 ? "أرسلت رسائل كثيرة خلال وقت قصير. خذ نفس وارجع بعد دقائق."
          : r.status === 409 ? "لحظة، فيه رد لسا ما وصل."
          : r.status === 401 ? "انتهت جلستك. سجّل دخولك من جديد."
          : "ما قدرت أرد الحين. جرب مرة ثانية بعد شوي.";
        setMessages((m) => [...m, { role: "assistant", text: why, notice: true }]);
        return;
      }

      // الخادم يفحص إشارة الخطر قبل أي نداء للنموذج، ويرد بهذا
      // العَلَم بلا مصادقة — فالمسار مفتوح لمن ليس مسجّلاً أيضاً.
      if (r.data && r.data.crisis) { onCrisis("chat_keyword"); return; }

      const reply = r.data && r.data.reply;
      if (!reply) { setMessages((m) => [...m, { role: "assistant", text: "ما قدرت أرد الحين. جرب مرة ثانية.", notice: true }]); return; }

      if (containsCrisisSignal(reply)) {
        // extra safety net on the model's own output
        onCrisis("chat_keyword");
      } else {
        setMessages((m) => [...m, { role: "assistant", text: reply, answer: true }]);
      }
    } catch (e) {
      setMessages((m) => [...m, { role: "assistant", text: "صار خطأ في الاتصال. تأكد من الشبكة وحاول مرة ثانية.", notice: true }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      data-testid="sanad-chat"
      className="flex flex-col md:max-w-2xl md:mx-auto md:w-full"
      /* مثبّتة على المنظور المرئي فوق ما قد يطفو (z-30 واتساب، وشريط التنقّل) وتحت اللوحات الملء (z-50). */
      style={kb ? {
        position: "fixed", top: kb.top, left: kb.left, width: kb.width, height: kb.height, maxWidth: "none", margin: 0, zIndex: 40,
        background: T.bg, padding: "max(8px, env(safe-area-inset-top, 0px)) max(16px, env(safe-area-inset-right, 0px)) 10px max(16px, env(safe-area-inset-left, 0px))",
      } : { height: "70vh" }}
    >
      {showPlusNotice && !kb && <PlusNotice text="سند متاح لمشتركي تنفس+." storeText="سند غير متاح لحسابك حالياً." onRequirePlus={onRequirePlus} />}
      <div ref={listRef} className="flex-1 overflow-y-auto space-y-1 pb-3 pr-1">
        {messages.map((m, i) => (
          <div key={i} className={`flex flex-col ${m.role === "user" ? "items-start" : "items-end"} mb-2`}>
            <div
              className="max-w-[80%] text-sm p-3 rounded-2xl leading-6 md:max-w-[65%] md:text-base md:leading-7 md:p-4"
              style={{
                background: m.role === "user" ? T.surfaceAlt : T.primary,
                color: m.role === "user" ? T.ink : "#fff",
              }}
            >
              {m.text}
            </div>
            {/* البلاغ لجواب سند وحده: لا للتحية ولا لرسائل التطبيق (اتصال، حدّ اليوم، جلسة) — KANAF-ORD-0053. */}
            {m.answer && (
              <button
                data-testid="sanad-flag"
                onClick={() => reportReply(i)}
                className="flex items-center gap-1 mt-1 text-[10px] md:text-xs md:min-h-[44px] text-right"
                style={{ color: m.flag && m.flag.failed ? T.crisis : T.muted }}
                disabled={m.flag === "sending" || m.flag === "sent"}
                aria-live="polite"
              >
                <Flag size={10} /> {FLAG_LABEL[m.flag] || (m.flag && m.flag.failed) || "الإجابة غير مناسبة أو غير آمنة"}
              </button>
            )}
            {m.role === "assistant" && onOpenCbtTool && CBT_TOOLS.find((t) => m.text.includes(t.title)) && (
              <button
                onClick={() => onOpenCbtTool(CBT_TOOLS.find((t) => m.text.includes(t.title)).id)}
                className="flex items-center gap-1.5 mt-1.5 text-xs font-bold px-3 py-1.5 rounded-lg"
                style={{ background: T.primary, color: "#fff" }}
              >
                افتح {CBT_TOOLS.find((t) => m.text.includes(t.title)).title}
              </button>
            )}
          </div>
        ))}
        {loading && (
          <div className="flex justify-end">
            <div className="p-3 rounded-2xl" style={{ background: T.primary }}>
              <Loader2 size={16} className="animate-spin" color="#fff" />
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>
      <div
        data-testid="sanad-composer"
        className="flex items-center gap-2 pt-2 border-t"
        style={{ borderColor: T.surfaceAlt }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          onFocus={() => setInputFocused(true)}
          onBlur={() => setInputFocused(false)}
          placeholder="اكتب رسالتك..."
          className="flex-1 min-w-0 text-sm p-3 rounded-xl outline-none"
          /* 16px: أقل منها يكبّر Safari الصفحة عند التركيز فيقصّ زرّ الإرسال. */
          style={SANAD_VIEWPORT_ANCHOR ? { background: T.surfaceAlt, color: T.ink, fontSize: 16 } : { background: T.surfaceAlt, color: T.ink }}
        />
        <button
          onClick={send}
          /* يبقى التركيز في الحقل عند الضغط، فلا يُغلق الكيبورد ويتحرّك الزر قبل أن يكتمل الضغط. */
          onMouseDown={(e) => { if (kb) e.preventDefault(); }}
          disabled={loading}
          data-testid="sanad-send"
          className="p-3 rounded-xl md:min-w-[44px] md:min-h-[44px] md:flex md:items-center md:justify-center"
          style={{ background: T.accent, color: "#fff" }}
        >
          <Send size={18} />
        </button>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------
   Post-verification profile setup — optional photo, plus age
   range and gender which feed into plan personalization (men's
   and women's lifestyle plans differ, so we ask up front).
--------------------------------------------------------- */
const AGE_RANGES = ["20-30", "30-40", "40-50", "50-60"];
const AGE_RANGE_LABELS = { "20-30": "20 - 30", "30-40": "30 - 40", "40-50": "40 - 50", "50-60": "50 - 60" };

function ProfileSetupScreen({ name, onComplete, onSkip }) {
  const T = useT();
  const [photo, setPhoto] = useState(null);       // معاينة محلية فقط
  const [photoFile, setPhotoFile] = useState(null); // الملف الذي يُصغَّر ويُرفع
  const [ageRange, setAgeRange] = useState("");
  const [gender, setGender] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null); // { message, partial }
  const fileInputRef = useRef(null);

  const canContinue = ageRange && gender && !busy;

  const handlePhoto = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoFile(file);
    const reader = new FileReader();
    reader.onload = () => setPhoto(reader.result);
    reader.readAsDataURL(file);
  };

  const submit = async () => {
    if (!canContinue) return;
    setBusy(true); setErr(null);
    const r = await onComplete({ ageRange, gender, photoFile });
    setBusy(false);
    if (r && !r.ok) setErr({ message: r.message, partial: !!r.partial });
  };

  return (
    <div dir="rtl" style={{ fontFamily: FONT, background: T.bg, minHeight: "100vh" }} className="flex items-center justify-center p-4">
      <div className="w-full max-w-sm md:max-w-md">
        <div className="flex flex-col items-center mb-6">
          <h1 className="text-lg font-extrabold text-center" style={{ color: T.primaryDark }}>أهلاً {name} 👋</h1>
          <p className="text-xs mt-1 text-center leading-6" style={{ color: T.muted }}>
            كذا معلومات بسيطة تساعدنا نبني لك خطط أدق ومناسبة لك أكثر
          </p>
        </div>

        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          {/* Optional profile photo */}
          <div className="flex flex-col items-center mb-5">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="w-20 h-20 rounded-full flex items-center justify-center overflow-hidden"
              style={{ background: T.surfaceAlt, border: `2px dashed ${T.muted}` }}
            >
              {photo ? (
                <img src={photo} alt="صورة شخصية" className="w-full h-full object-cover" />
              ) : (
                <Camera size={22} color={T.muted} />
              )}
            </button>
            <input ref={fileInputRef} type="file" accept="image/*" onChange={handlePhoto} className="hidden" />
            <span className="text-[11px] mt-2" style={{ color: T.muted }}>صورة شخصية (اختياري)</span>
          </div>

          {/* Age range */}
          <div className="mb-4">
            <span className="text-sm font-semibold block mb-2" style={{ color: T.ink }}>الفئة العمرية</span>
            <div className="grid grid-cols-2 gap-2">
              {AGE_RANGES.map((r) => (
                <button
                  key={r}
                  onClick={() => setAgeRange(r)}
                  className="py-2.5 rounded-lg text-sm font-bold"
                  style={{ background: ageRange === r ? T.primary : T.surfaceAlt, color: ageRange === r ? "#fff" : T.muted }}
                >
                  {AGE_RANGE_LABELS[r]}
                </button>
              ))}
            </div>
          </div>

          {/* Gender */}
          <div className="mb-2">
            <span className="text-sm font-semibold block mb-2" style={{ color: T.ink }}>الجنس</span>
            <div className="grid grid-cols-2 gap-2">
              {[{ v: "male", l: "ذكر" }, { v: "female", l: "أنثى" }].map((g) => (
                <button
                  key={g.v}
                  onClick={() => setGender(g.v)}
                  className="py-2.5 rounded-lg text-sm font-bold"
                  style={{ background: gender === g.v ? T.primary : T.surfaceAlt, color: gender === g.v ? "#fff" : T.muted }}
                >
                  {g.l}
                </button>
              ))}
            </div>
          </div>

          <p className="text-[11px] mt-3 mb-3 leading-5" style={{ color: T.muted }}>
            {/* KANAF-ORD-0001: النص السابق «ما تُشارك مع أي جهة خارجية» غير صحيح — الفئة والجنس
                يدخلان طلب الخطة الأسبوعية الذي يُرسل لمزوّد النموذج (بلا الاسم ولا البريد). */}
            نستخدم هذي المعلومات لتخصيص خططك الأسبوعية بشكل أنسب. تُرسل مع طلب الخطة لمزوّد الذكاء الاصطناعي اللي يكتبها، بدون اسمك أو بريدك.
          </p>

          {err && (
            <p data-testid="setup-save-error" role="alert" className="text-[11px] mb-2 leading-5" style={{ color: T.accent }}>{err.message}</p>
          )}
          <button
            onClick={submit}
            disabled={!canContinue}
            className="w-full mt-2 py-3 rounded-xl text-sm font-bold"
            style={{ background: canContinue ? T.accent : T.surfaceAlt, color: canContinue ? "#fff" : T.muted }}
          >
            {busy ? "جارٍ الحفظ…" : err ? (err.partial ? "إعادة رفع الصورة" : "إعادة المحاولة") : "متابعة"}
          </button>
          {err && (
            <button onClick={() => onSkip(err.partial ? { ageRange, gender } : null)} disabled={busy} className="w-full mt-2 py-2 text-[11px] font-bold" style={{ color: T.muted }}>
              {err.partial ? "متابعة بدون الصورة" : "متابعة بدون حفظ — أضبطها لاحقاً من ملفي الشخصي"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------
   Member registration / login (DEMO ONLY)
   NOTE: this is in-memory state with no real backend, no
   hashing, no persistence. It exists to demonstrate the flow.
   A production build needs a real auth service — see chat note.
--------------------------------------------------------- */
function AuthScreen({ onAuth }) {
  const T = useT();
  const [mode, setMode] = useState("login"); // 'login' | 'register'
  const [step, setStep] = useState("form"); // 'form' | 'verify' | 'profile'
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [err, setErr] = useState("");
  const [showPolicy, setShowPolicy] = useState(false);
  const [agreedPolicy, setAgreedPolicy] = useState(false);
  const [confirmedAdult, setConfirmedAdult] = useState(false);

  const [sentCode, setSentCode] = useState(""); // no longer holds the actual code — kept only as a "was a code sent" flag for the resend cooldown UI
  const [codeInput, setCodeInput] = useState("");
  const [resendTick, setResendTick] = useState(0);
  const [sendingCode, setSendingCode] = useState(false);
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [loggingIn, setLoggingIn] = useState(false);
  const [authedUser, setAuthedUser] = useState(null);
  // استعادة كلمة المرور
  const [resetCode, setResetCode] = useState("");
  const [newPass, setNewPass] = useState("");
  const [showNewPw, setShowNewPw] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);

  // ينشئ الحساب فعلياً بحالة «قيد التحقق» ويرسل الكود.
  // ملاحظة على الخصوصية: بريد له حساب مؤكَّد مسبقاً يرد نفس رد
  // التسجيل الجديد، وتصله رسالة «عندك حساب» بدل الكود — لأن تأكيد
  // وجود الحساب يؤكد أن صاحبه يستخدم تطبيق صحة نفسية. ولهذا يوجد
  // رابط «عندك حساب؟ سجّل الدخول» ظاهر في شاشة الكود.
  const requestCode = async () => {
    setSendingCode(true);
    setErr("");
    const r = await api("/api/auth/register", {
      method: "POST",
      body: {
        name: name.trim(),
        email: email.trim(),
        password,
        confirmedAdult,
        agreedPolicy,
      },
    });
    setSendingCode(false);
    if (r.ok) { setSentCode("sent"); return; }
    setErr(authErrorMessage(r));
    setStep("form");
  };

  const submit = async () => {
    setErr("");
    if (!email.includes("@") || password.length < 8) {
      setErr("تأكد من صحة البريد وأن كلمة المرور 8 خانات على الأقل");
      return;
    }
    if (mode === "register" && !name.trim()) {
      setErr("اكتب اسمك");
      return;
    }
    if (mode === "register" && !confirmedAdult) {
      setErr("تنفس حالياً للبالغين (18 سنة فأكثر) فقط — لازم تؤكد عمرك عشان تكمل التسجيل");
      return;
    }
    if (mode === "register" && !agreedPolicy) {
      setErr("لازم توافق على سياسة الخصوصية عشان تكمل التسجيل");
      return;
    }
    if (mode === "register") {
      setStep("verify");
      requestCode();
      return;
    }
    // تسجيل دخول حقيقي. كان هذا السطر يمرّر المستخدم مباشرة بلا أي
    // نداء خادم — أي بريد وأي كلمة مرور يدخّلان.
    setLoggingIn(true);
    const r = await api("/api/auth/login", {
      method: "POST",
      body: { email: email.trim(), password },
    });
    setLoggingIn(false);

    if (r.ok && r.data.accessToken) {
      saveTokens({ accessToken: r.data.accessToken, refreshToken: r.data.refreshToken });
      const u = r.data.user || {};
      onAuth({ id: u.id, name: u.name || email.split("@")[0], email: u.email || email, verified: true });
      return;
    }

    // حساب موجود لكن بريده غير مؤكَّد: نوديه لشاشة الكود بدل ما
    // نتركه أمام رسالة خطأ لا مخرج منها.
    if (r.status === 403 && r.data.error === "email_not_verified") {
      setStep("verify");
      setErr("");
      resendOnly();
      return;
    }
    setErr(authErrorMessage(r));
  };

  // إعادة الإرسال تستخدم مسارها الخاص، لا إعادة تسجيل، وترسل كلمة المرور المكتوبة ليُربط بها
  // الكود الجديد (KANAF-ORD-0042 §1).
  const resendOnly = async () => {
    setSendingCode(true);
    setErr("");
    // KANAF-ORD-0042 §1: الكود الجديد يُربط بكلمة المرور المكتوبة — فيؤكّد بها صاحبها وحده.
    const r = await api("/api/auth/resend-code", { method: "POST", body: { email: email.trim(), password } });
    setSendingCode(false);
    if (r.ok) setSentCode("sent"); else setErr(authErrorMessage(r));
  };

  const resend = () => {
    setCodeInput("");
    setResendTick((t) => t + 1);
    resendOnly();
  };

  /* --------------------------------------------------------
     استعادة كلمة المرور — لم تكن موجودة في التطبيق إطلاقاً رغم أن
     مسارَيها يعملان على الخادم منذ ٧ أغسطس. من نسي كلمة مروره كان
     طريقه الوحيد إنشاء حساب جديد، وهو مستحيل أصلاً لأن البريد
     المؤكَّد محمي من الاستبدال.
     -------------------------------------------------------- */
  const requestReset = async () => {
    if (!email.includes("@")) { setErr("اكتب بريدك أول."); return; }
    setResetBusy(true);
    setErr("");
    // الخادم يرد ok دائماً — حتى لو البريد غير مسجّل. مقصود: رد
    // مختلف يؤكد لأي شخص أن صاحب هذا البريد يستخدم تطبيق صحة نفسية.
    await api("/api/auth/forgot-password", { method: "POST", body: { email: email.trim() } });
    setResetBusy(false);
    setResetCode("");
    setNewPass("");
    setStep("reset");
  };

  const submitReset = async () => {
    if (newPass.length < 8) { setErr("كلمة المرور الجديدة 8 خانات على الأقل."); return; }
    setResetBusy(true);
    setErr("");
    const r = await api("/api/auth/reset-password", {
      method: "POST",
      body: { email: email.trim(), code: resetCode, newPassword: newPass },
    });
    setResetBusy(false);
    if (r.ok && r.data.accessToken) {
      // الاستعادة تُصدر جلسة مباشرة وتلغي كل الجلسات القائمة على
      // الخادم — فمن دخل بكلمة المرور القديمة يخرج فوراً.
      saveTokens({ accessToken: r.data.accessToken, refreshToken: r.data.refreshToken });
      const u = r.data.user || {};
      onAuth({ id: u.id, name: u.name || email.split("@")[0], email: u.email || email, verified: true });
      return;
    }
    setErr(authErrorMessage(r));
  };

  // التحقق يؤكد البريد **ويُصدر جلسة حقيقية** — الرد يحمل رمزَي
  // الوصول والتجديد، بخلاف /api/verify-code القديم الذي كان يرد
  // {verified:true} فقط بلا أي جلسة يثبت بها أحد شيئاً لاحقاً.
  const confirmCode = async () => {
    setVerifyingCode(true);
    setErr("");
    const r = await api("/api/auth/verify-email", {
      method: "POST",
      // KANAF-ORD-0042 §1: الخادم لا يقبل الكود إلا مع كلمة المرور التي أُرسل معها.
      body: { email: email.trim(), code: codeInput, password },
    });
    setVerifyingCode(false);

    if (r.ok && r.data.accessToken) {
      saveTokens({ accessToken: r.data.accessToken, refreshToken: r.data.refreshToken });
      setAuthedUser(r.data.user || null);
      if (!STORE_MODE) adsSignup();
      setStep("profile");
      return;
    }
    setErr(authErrorMessage(r));
  };

  if (showPolicy) {
    return (
      <div dir="rtl" style={{ fontFamily: FONT, background: T.bg, minHeight: "100vh" }} className="p-4">
        <div className="max-w-md mx-auto md:max-w-2xl">
          <LegalScreen kind={showPolicy} onBack={() => setShowPolicy(false)} />
        </div>
      </div>
    );
  }

  if (step === "profile") {
    return (
      <ProfileSetupScreen
        name={(authedUser && authedUser.name) || name.trim() || email.split("@")[0]}
        onComplete={async ({ ageRange, gender, photoFile }) => {
          const base = {
            id: authedUser && authedUser.id,
            name: (authedUser && authedUser.name) || name.trim() || email.split("@")[0],
            email: (authedUser && authedUser.email) || email,
            verified: true,
          };
          const r = await saveInitialProfile({ ageRange, gender, photoFile });
          /* ageRange و gender على كائن الجلسة كما كانا (يقرأهما طلب الخطة في
             هذه الجلسة فقط) — لا توسيع لما يُرسل للنموذج؛ مصدر العرض والتعديل
             هو الملف القادم من الخادم. والصورة لا تُحمل على user: الرأس يعرض
             صورة الخادم. */
          if (r.ok) onAuth({ ...base, ageRange, gender });
          return r;
        }}
        onSkip={(saved) => onAuth({
          id: authedUser && authedUser.id,
          name: (authedUser && authedUser.name) || name.trim() || email.split("@")[0],
          email: (authedUser && authedUser.email) || email,
          verified: true,
          // الفئة والجنس انحفظا فعلاً (فشلت الصورة وحدها) — كما في نجاح الحفظ الكامل
          ...(saved || {}),
        })}
      />
    );
  }

  /* ===== نسيت كلمة المرور — الخطوة 1: البريد ===== */
  if (step === "forgot") {
    return (
      <div dir="rtl" style={{ fontFamily: FONT, background: T.bg, minHeight: "100vh" }} className="flex items-center justify-center p-4">
        <div className="w-full max-w-sm md:max-w-md">
          <div className="flex flex-col items-center mb-6">
            <KeyRound size={30} color={T.primary} />
            <h1 className="text-lg font-extrabold mt-2 text-center" style={{ color: T.primaryDark }}>نسيت كلمة المرور</h1>
            <p className="text-xs mt-1 text-center leading-6" style={{ color: T.muted }}>
              اكتب بريدك ونرسل لك كود لتعيين كلمة مرور جديدة
            </p>
          </div>

          <div className="rounded-2xl p-5" style={{ background: T.surface }}>
            <div className="flex items-center gap-2 mb-3 p-3 rounded-xl" style={{ background: T.surfaceAlt }}>
              <Mail size={16} color={T.muted} />
              <input
                type="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setErr(""); }}
                onKeyDown={(e) => e.key === "Enter" && !resetBusy && requestReset()}
                placeholder="بريدك الإلكتروني"
                className="flex-1 bg-transparent outline-none text-sm"
                style={{ color: T.ink }}
                autoFocus
              />
            </div>

            {err && <p className="text-xs mb-2 text-center" style={{ color: T.crisis }}>{err}</p>}

            <button
              onClick={requestReset}
              disabled={resetBusy}
              className="w-full py-3 rounded-xl text-sm font-bold"
              style={{ background: resetBusy ? T.surfaceAlt : T.accent, color: resetBusy ? T.muted : "#fff" }}
            >
              {resetBusy ? "جارٍ الإرسال..." : "أرسل كود الاستعادة"}
            </button>

            <button
              onClick={() => { setStep("form"); setMode("login"); setErr(""); }}
              className="w-full text-center text-[11px] font-bold mt-4 underline"
              style={{ color: T.primary }}
            >
              رجوع لتسجيل الدخول
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ===== نسيت كلمة المرور — الخطوة 2: الكود وكلمة المرور الجديدة ===== */
  if (step === "reset") {
    const canSubmit = resetCode.length === 6 && newPass.length >= 8 && !resetBusy;
    return (
      <div dir="rtl" style={{ fontFamily: FONT, background: T.bg, minHeight: "100vh" }} className="flex items-center justify-center p-4">
        <div className="w-full max-w-sm md:max-w-md">
          <div className="flex flex-col items-center mb-6">
            <KeyRound size={30} color={T.primary} />
            <h1 className="text-lg font-extrabold mt-2 text-center" style={{ color: T.primaryDark }}>كلمة مرور جديدة</h1>
            <p className="text-xs mt-1 text-center leading-6" style={{ color: T.muted }}>
              لو عندك حساب بهذا البريد، وصلك كود من 6 أرقام على<br />
              <span className="font-bold">{email}</span>
            </p>
          </div>

          <div className="rounded-2xl p-5" style={{ background: T.surface }}>
            <input
              value={resetCode}
              onChange={(e) => { setResetCode(e.target.value.replace(/\D/g, "").slice(0, 6)); setErr(""); }}
              placeholder="______"
              className="w-full text-center text-2xl p-3 rounded-xl outline-none tracking-[0.5em] mb-3"
              style={{ background: T.surfaceAlt, color: T.ink }}
              autoFocus
            />

            <div className="flex items-center gap-2 mb-2 p-3 rounded-xl" style={{ background: T.surfaceAlt }}>
              <Lock size={16} color={T.muted} />
              <input
                type={showNewPw ? "text" : "password"}
                value={newPass}
                onChange={(e) => { setNewPass(e.target.value); setErr(""); }}
                onKeyDown={(e) => e.key === "Enter" && canSubmit && submitReset()}
                placeholder="كلمة المرور الجديدة"
                className="flex-1 bg-transparent outline-none text-sm"
                style={{ color: T.ink }}
              />
              <button onClick={() => setShowNewPw((v) => !v)} aria-label="إظهار كلمة المرور">
                {showNewPw ? <EyeOff size={16} color={T.muted} /> : <Eye size={16} color={T.muted} />}
              </button>
            </div>
            <p className="text-[10px] mb-3" style={{ color: T.muted }}>8 خانات على الأقل — أحرف أو أرقام، زي ما تحب.</p>

            {err && <p className="text-xs mb-2 text-center" style={{ color: T.crisis }}>{err}</p>}

            <button
              onClick={submitReset}
              disabled={!canSubmit}
              className="w-full py-3 rounded-xl text-sm font-bold"
              style={{ background: canSubmit ? T.accent : T.surfaceAlt, color: canSubmit ? "#fff" : T.muted }}
            >
              {resetBusy ? "جارٍ الحفظ..." : "حفظ والدخول"}
            </button>

            <div className="flex items-center justify-between mt-3">
              <button onClick={() => { setStep("forgot"); setErr(""); }} className="text-xs" style={{ color: T.muted }}>رجوع</button>
              <button onClick={requestReset} disabled={resetBusy} className="text-xs font-bold" style={{ color: T.primary }}>إعادة إرسال الكود</button>
            </div>

            {/* تغيير كلمة المرور يلغي كل الجلسات القائمة على الخادم —
                وهذا معنى الاستعادة حين يكون سببها أن أحداً غيرك دخل. */}
            <p className="text-[10px] text-center mt-4 leading-5" style={{ color: T.muted }}>
              حفظ كلمة المرور الجديدة يسجّل خروج أي جهاز آخر داخل بحسابك.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (step === "verify") {
    return (
      <div dir="rtl" style={{ fontFamily: FONT, background: T.bg, minHeight: "100vh" }} className="flex items-center justify-center p-4">
        <div className="w-full max-w-sm md:max-w-md">
          <div className="flex flex-col items-center mb-6">
            <Mail size={30} color={T.primary} />
            <h1 className="text-lg font-extrabold mt-2 text-center" style={{ color: T.primaryDark }}>تحقق من بريدك الإلكتروني</h1>
            <p className="text-xs mt-1 text-center leading-6" style={{ color: T.muted }}>
              أرسلنا كود مكوّن من 6 أرقام إلى<br /><span className="font-bold">{email}</span>
            </p>
          </div>

          <div className="rounded-2xl p-5" style={{ background: T.surface }}>
            {sendingCode ? (
              <div className="rounded-xl p-3 mb-3 text-center" style={{ background: T.accentSoft }}>
                <p className="text-[11px]" style={{ color: T.primaryDark }}>يتم إرسال الكود لبريدك الآن...</p>
              </div>
            ) : sentCode === "sent" && (
              <div className="rounded-xl p-3 mb-3 text-center" style={{ background: T.accentSoft }}>
                <p className="text-[11px]" style={{ color: T.primaryDark }}>تم إرسال الكود، تحقق من بريدك (وصندوق الرسائل غير المرغوبة لو ما وصلك خلال دقيقة)</p>
              </div>
            )}

            <input
              value={codeInput}
              onChange={(e) => { setCodeInput(e.target.value.replace(/\D/g, "").slice(0, 6)); setErr(""); }}
              onKeyDown={(e) => e.key === "Enter" && codeInput.length === 6 && !verifyingCode && confirmCode()}
              placeholder="______"
              className="w-full text-center text-2xl p-3 rounded-xl outline-none tracking-[0.5em]"
              style={{ background: T.surfaceAlt, color: T.ink }}
              autoFocus
            />

            {err && <p className="text-xs mt-2 text-center" style={{ color: T.crisis }}>{err}</p>}

            <button onClick={confirmCode} disabled={codeInput.length !== 6 || verifyingCode} className="w-full mt-4 py-3 rounded-xl text-sm font-bold" style={{ background: codeInput.length === 6 && !verifyingCode ? T.accent : T.surfaceAlt, color: codeInput.length === 6 && !verifyingCode ? "#fff" : T.muted }}>
              {verifyingCode ? "جارٍ التحقق..." : "تأكيد وإنشاء الحساب"}
            </button>

            <div className="flex items-center justify-between mt-3">
              <button onClick={() => setStep("form")} className="text-xs" style={{ color: T.muted }}>رجوع لتعديل البيانات</button>
              <button onClick={resend} disabled={sendingCode} className="text-xs font-bold" style={{ color: T.primary }}>إعادة إرسال الكود</button>
            </div>

            {/* لازم يكون ظاهراً: البريد الذي له حساب مؤكَّد مسبقاً تصله
                رسالة «عندك حساب» بدل الكود — والرد على التطبيق يبقى
                واحداً حتى لا يكشف من يستخدم التطبيق. بدون هذا الرابط
                يقف صاحب الحساب القديم أمام شاشة كود لا يصله أبداً. */}
            <button
              onClick={() => { setStep("form"); setMode("login"); setErr(""); setCodeInput(""); }}
              className="w-full text-center text-[11px] font-bold mt-4 underline"
              style={{ color: T.primary }}
            >
              عندك حساب من قبل؟ سجّل الدخول
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div dir="rtl" style={{ fontFamily: FONT, background: T.bg, minHeight: "100vh" }} className="flex items-center justify-center p-4">
      <div className="w-full max-w-sm md:max-w-md">
        <div className="flex flex-col items-center mb-6">
          <img src="data:image/png;base64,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" alt="تنفس بحرية" style={{ width: 64, height: 64 }} />
          {/* KANAF-ORD-0023 أ-1: حُذف «تنفس» تحت الشعار بلا بديل؛ واسم الشاشة للقارئ الصوتي من بديل الشعار «تنفس بحرية». */}
          <p className="text-xs mt-1 text-center leading-6" style={{ color: T.muted }}>
            بين تجاهل ما تشعر به والذهاب إلى العيادة، توجد مساحة اسمها تنفس بحرية
          </p>
        </div>

        <div className="rounded-2xl p-5 md:p-8" style={{ background: T.surface }}>
          <div className="flex mb-4 rounded-xl overflow-hidden" style={{ background: T.surfaceAlt }}>
            {["login", "register"].map((m) => (
              <button
                key={m}
                onClick={() => { setMode(m); setErr(""); }}
                className="flex-1 py-2 text-sm font-bold md:min-h-[44px]"
                style={{ background: mode === m ? T.primary : "transparent", color: mode === m ? "#fff" : T.muted }}
              >
                {m === "login" ? "تسجيل الدخول" : "حساب جديد"}
              </button>
            ))}
          </div>

          {mode === "register" && (
            <>
              {/* موافقة واحدة بدل تعهّدين منفصلين — خطوة أقل عند
                  التسجيل. إقرار العمر بقي داخل النص لأن الخادم يخزّنه
                  في users.confirmed_adult بوصفه واقعة أقرّها المستخدم؛
                  إرساله دون أن يقرأه أحد يجعل التطبيق يقرّ نيابةً عنه. */}
              <button
                onClick={() => { setAgreedPolicy((a) => !a); setConfirmedAdult((a) => !a); }}
                className="w-full flex items-start gap-2 text-right p-3 rounded-xl mb-3"
                style={{ background: T.surfaceAlt }}
              >
                <div
                  className="w-5 h-5 rounded-md flex items-center justify-center shrink-0 mt-0.5"
                  style={{ background: agreedPolicy ? T.primary : T.surface, border: `1.5px solid ${agreedPolicy ? T.primary : T.muted}` }}
                >
                  {agreedPolicy && <Check size={13} color="#fff" />}
                </div>
                <span className="text-[11px] leading-5" style={{ color: T.ink }}>
                  أوافق على{" "}
                  <span
                    onClick={(e) => { e.stopPropagation(); setShowPolicy("privacy"); }}
                    className="underline font-bold"
                    style={{ color: T.primary }}
                  >
                    سياسة الخصوصية
                  </span>
                  ، وعمري 18 سنة أو أكثر
                </span>
              </button>
            </>
          )}

          {mode === "register" && (
            <div className="flex items-center gap-2 mb-3 p-3 rounded-xl md:py-1" style={{ background: T.surfaceAlt }}>
              <User size={16} color={T.muted} />
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="الاسم" className="flex-1 bg-transparent text-sm outline-none md:min-h-[44px]" style={{ color: T.ink }} />
            </div>
          )}
          <div className="flex items-center gap-2 mb-3 p-3 rounded-xl md:py-1" style={{ background: T.surfaceAlt }}>
            <Mail size={16} color={T.muted} />
            <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="البريد الإلكتروني" type="email" className="flex-1 bg-transparent text-sm outline-none md:min-h-[44px]" style={{ color: T.ink }} />
          </div>
          <div className="flex items-center gap-2 mb-1 p-3 rounded-xl md:py-1" style={{ background: T.surfaceAlt }}>
            <Lock size={16} color={T.muted} />
            <input value={password} onChange={(e) => setPassword(e.target.value)} placeholder="كلمة المرور" type={showPw ? "text" : "password"} className="flex-1 bg-transparent text-sm outline-none md:min-h-[44px]" style={{ color: T.ink }} />
            <button onClick={() => setShowPw((s) => !s)} className="md:w-11 md:h-11 md:flex md:items-center md:justify-center">{showPw ? <EyeOff size={15} color={T.muted} /> : <Eye size={15} color={T.muted} />}</button>
          </div>

          {err && <p className="text-xs mt-2" style={{ color: T.crisis }}>{err}</p>}

          <button
            onClick={submit}
            disabled={loggingIn || sendingCode || (mode === "register" && !agreedPolicy)}
            className="w-full mt-3 py-3 rounded-xl text-sm font-bold"
            style={{
              background: (loggingIn || sendingCode || (mode === "register" && !agreedPolicy)) ? T.surfaceAlt : T.accent,
              color: (loggingIn || sendingCode || (mode === "register" && !agreedPolicy)) ? T.muted : "#fff",
            }}
          >
            {loggingIn ? "جارٍ الدخول..." : sendingCode ? "لحظة..." : mode === "login" ? "دخول" : "متابعة والتحقق من البريد"}
          </button>

          {mode === "login" && (
            <button
              onClick={() => { setStep("forgot"); setErr(""); }}
              className="w-full text-center text-[11px] font-bold mt-3 underline md:min-h-[44px] md:text-xs"
              style={{ color: T.primary }}
            >
              نسيت كلمة المرور؟
            </button>
          )}

          <p className="text-[10px] text-center mt-3 leading-5" style={{ color: T.muted }}>
            حسابك محفوظ على خادم تنفس، وكلمة مرورك مشفّرة ولا يقدر أحد يقرأها —
            ولا نحن. تسجيل الدخول يبقى فعّالاً على هذا الجهاز حتى تسجّل الخروج.
          </p>

          {/* KANAF-ORD-0023 ملحق §2.4: الشاشتان داخل التطبيق من المصدر نفسه، في بطاقتي الدخول والتسجيل. */}
          <div className="flex items-center justify-center gap-1 mt-3" data-legal-links>
            <button onClick={() => setShowPolicy("privacy")} className="min-h-[44px] px-3 text-center text-[11px] font-bold underline md:text-xs" style={{ color: T.primary }}>
              سياسة الخصوصية
            </button>
            <span aria-hidden="true" className="text-[11px]" style={{ color: T.muted }}>·</span>
            <button onClick={() => setShowPolicy("terms")} className="min-h-[44px] px-3 text-center text-[11px] font-bold underline md:text-xs" style={{ color: T.primary }}>
              شروط الاستخدام
            </button>
          </div>

          {/* زر «دخول الإدارة» حُذف مع اللوحة الوهمية — اللوحة
              الحقيقية يقدّمها الخادم نفسه (api.tanfs.net) بمصادقة
              خادم وصلاحيات وسجل تدقيق. */}
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------
   Breathing exercise — interactive 4-7-8 pacing circle
--------------------------------------------------------- */
/* ===========================================================
   «أدوات تنفس» — CBT-based self-help tools module (Phase 1)
   Implements: hub screen + Tool 1 "افهم الحلقة" (Understand
   the Cycle) + shared session data model + a conservative
   suggestion engine, per the Kanaf CBT Tools spec.

   CONTENT REVIEW STATUS: needs_clinical_review — all wording
   below is original phrasing applying general CBT principles;
   no licensed clinical reviewer is credited on this project.
   Do not treat this content as clinically validated until a
   qualified reviewer signs off before public launch.

   INFRA NOTE: this prototype has no real backend/database, so
   "sessions" live in React state for the current browser
   session only (see App-level `cbtSessions` state). The data
   shape below is deliberately DB-ready (schema_version, status,
   source, timestamps) so it can move to a real table without
   redesign once marsa-server + a database exist.
=========================================================== */

const CBT_CONTENT_VERSION = "1.0.0";
const CBT_CONTENT_REVIEW_STATUS = "needs_clinical_review";
const CBT_CONTENT_LAST_REVIEWED_AT = null;

// Registry of the four Phase-1 tools. Deferred tools (rank the worry,
// brave step, behavioral experiment, relapse-prevention plan) are
// intentionally NOT listed here — no buttons for them exist anywhere,
// per the spec's instruction not to ship non-working UI.
const CBT_TOOLS = [
  {
    id: "understand_cycle",
    title: "افهم الحلقة",
    need: "أبي أفهم اللي يصير بداخلي",
    icon: RotateCcw,
    minutes: "5",
    implemented: true,
  },
  {
    id: "check_thought",
    title: "افحص الفكرة",
    need: "فكرة تزعجني",
    icon: Lightbulb,
    minutes: "5",
    implemented: true,
  },
  {
    id: "activate_day",
    title: "نشّط يومك",
    need: "حاسّ بخمول أو انطفاء",
    icon: Zap,
    minutes: "5",
    implemented: true,
  },
  {
    id: "solve_problem",
    title: "حلّها خطوة بخطوة",
    need: "عندي مشكلة ومو عارف أتعامل معها",
    icon: Puzzle,
    minutes: "7",
    implemented: true,
  },
];

const CBT_FEELINGS = [
  "قلق", "حزن", "غضب", "خوف", "خجل", "ذنب", "إحباط", "وحدة",
  "ارتباك", "خدر", "توتر", "يأس", "غيرة", "استياء", "خيبة أمل",
  "ارتياح", "أمل", "امتنان", "فخر", "هدوء",
];

const CBT_BODY_SIGNALS = [
  "شد عضلي", "خفقان بالقلب", "ثقل بالجسم", "حرارة أو تعرّق",
  "ضيق بالتنفس أو الصدر", "غثيان", "دوخة", "برودة الأطراف", "صداع",
];

// Entitlements — centrally configured, not hard-coded plan names in the
// UI. "free" tiers are always available; "plus" requires an active
// subscription (or an unexpired trial, which already grants full access
// elsewhere in the app). Never enforced mid-exercise — only at the
// point of starting something new, per spec section 18.
const CBT_ENTITLEMENTS = {
  understand_cycle: "free",
  check_thought_quick: "free",
  check_thought_deep: "plus",
  activate_day: "free",
  solve_problem: "plus",
};

const CBT_ACTIVATE_CATEGORIES = [
  { id: "pleasure", label: "متعة بسيطة", examples: ["الاستماع لأغنية تحبها", "تحضير مشروب دافئ", "مشاهدة شي خفيف يضحكك"] },
  { id: "accomplishment", label: "إحساس بالإنجاز", examples: ["ترتيب ركن صغير", "الرد على رسالة مؤجلة", "غسل الصحون"] },
  { id: "connection", label: "تواصل مع شخص", examples: ["إرسال رسالة لشخص موثوق", "مكالمة قصيرة", "الجلوس مع أهلك 10 دقائق"] },
  { id: "care", label: "عناية بالجسد أو المكان", examples: ["الاستحمام", "فتح النافذة وتهوية الغرفة", "مشي هادئ لمدة 5 دقائق"] },
];

function distressLabel(v) {
  if (v <= 2) return "منخفض جداً";
  if (v <= 4) return "منخفض";
  if (v <= 6) return "متوسط";
  if (v <= 8) return "مرتفع";
  return "مرتفع جداً";
}

/* ---------------------------------------------------------
   Suggestion engine — conservative, rule-based, one suggestion
   at a time. Priority order per spec section 16:
   1) crisis → handled entirely outside this engine (safety path)
   2) explicit calm request → breathing tool (not this engine either)
   3) explicit user choice → whatever they picked
   4) contextual suggestion from the daily check-in (this function)
   5) no suggestion if signal is insufficient
--------------------------------------------------------- */
function suggestCbtToolFromCheckin({ mood, energy, tags }) {
  if (energy <= 4) return "activate_day";
  if (mood <= 4 && tags.some((t) => t === "العمل/الدراسة" || t === "علاقات")) return "check_thought";
  if (tags.includes("مادي")) return "solve_problem";
  return null;
}

/* ---------------------------------------------------------
   Shared session-ending flow: summary + "add to weekly plan?"
   + optional distress-after + helpfulness ratings. Reused by
   every tool (only Tool 1 uses it in Phase 1; Tools 2-4 reuse
   it in Phase 2).
--------------------------------------------------------- */
/* شاشة إتمام تمرين أدوات تنفس — B-06. «اكتمل» يظهر فوراً؛ «انحفظ» بعد رد الخادم فقط. */
function CbtDoneScreen({ title, saveState, onBack }) {
  const T = useT();
  return (
    <div data-testid="cbt-done" className="rounded-2xl p-6 text-center" style={{ background: T.surface }}>
      <Check size={26} color={T.primary} className="mx-auto mb-2" />
      <p className="text-sm font-bold" style={{ color: T.ink }}>خلّصت {title}</p>
      <p data-testid="cbt-done-save" className="text-xs mt-2 leading-6" style={{ color: saveState === "failed" ? T.accent : T.muted }}>
        {saveState === "saved" ? "انحفظ في حسابك ✓"
          : saveState === "failed" ? "ما انحفظ في حسابك بعد — السبب وإعادة المحاولة في التنبيه أعلى الصفحة. التمرين باقٍ عندك في هذه الجلسة."
          : "جارٍ حفظه في حسابك…"}
      </p>
      <p className="text-xs mt-1 leading-6" style={{ color: T.muted }}>
        خطوة صغيرة كل مرة تسوي فرق أكبر مما تتخيل.
      </p>
      <button onClick={onBack} className="mt-4 w-full py-3 rounded-xl text-sm font-bold" style={{ background: T.primary, color: "#fff" }}>
        رجوع لأدوات تنفس
      </button>
    </div>
  );
}

function CBTEndingFlow({ summaryLines, distressBefore, suggestedNextAction, onFinish }) {
  const T = useT();
  const [planChoice, setPlanChoice] = useState(null); // 'add' | 'save' | 'edit'
  const [editedAction, setEditedAction] = useState(suggestedNextAction || "");
  const [distressAfter, setDistressAfter] = useState(distressBefore ?? 5);
  const [helpfulness, setHelpfulness] = useState(null);
  const finishedRef = useRef(false);

  const HELPFUL_OPTIONS = ["غير مفيد", "مفيد قليلاً", "مفيد", "مفيد جداً"];

  /* شاشة الإتمام تعرضها App (CbtDoneScreen) بعد onFinish، بحالة الحفظ الفعلية — B-06. */
  const finish = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onFinish({
      planChoice,
      nextAction: planChoice === "add" ? editedAction : null,
      distressBefore: distressBefore ?? null,
      distressAfter,
      helpfulness,
    });
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl p-5" style={{ background: T.surface }}>
        <h3 className="text-sm font-bold mb-3" style={{ color: T.ink }}>ملخص التمرين</h3>
        <div className="space-y-1.5">
          {summaryLines.map((l, i) => (
            <div key={i} className="text-xs leading-6" style={{ color: T.muted }}>
              <span className="font-bold" style={{ color: T.ink }}>{l.label}: </span>{l.value}
            </div>
          ))}
        </div>
      </div>

      {suggestedNextAction && (
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>تبي تحوّل اللي وصلت له لخطوة بأسبوعك؟</p>
          <div className="space-y-2 mb-3">
            {[
              { v: "add", l: "نعم، أضفها إلى خطتي" },
              { v: "save", l: "احفظ التمرين فقط" },
              { v: "edit", l: "أبي أعدّل الخطوة" },
            ].map((o) => (
              <button
                key={o.v}
                onClick={() => setPlanChoice(o.v)}
                className="w-full text-right text-xs p-2.5 rounded-lg font-medium"
                style={{ background: planChoice === o.v ? T.primary : T.surfaceAlt, color: planChoice === o.v ? "#fff" : T.muted }}
              >
                {o.l}
              </button>
            ))}
          </div>
          {(planChoice === "add" || planChoice === "edit") && (
            <textarea
              value={editedAction}
              onChange={(e) => setEditedAction(e.target.value)}
              rows={2}
              className="w-full text-xs p-2.5 rounded-lg outline-none resize-none"
              style={{ background: T.surfaceAlt, color: T.ink }}
            />
          )}
        </div>
      )}

      <div className="rounded-2xl p-5" style={{ background: T.surface }}>
        <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>كيف تشعر الآن مقارنة ببداية التمرين؟ (اختياري)</p>
        <input type="range" min={0} max={10} value={distressAfter} aria-label="مستوى الضيق الآن" onChange={(e) => setDistressAfter(Number(e.target.value))} className="w-full" style={{ accentColor: T.primary }} />
        <div className="flex justify-between text-[11px] mt-1" style={{ color: T.muted }}>
          <span>منخفض جداً</span>
          <span className="font-bold" style={{ color: T.primary }}>{distressAfter} — {distressLabel(distressAfter)}</span>
          <span>مرتفع جداً</span>
        </div>
      </div>

      <div className="rounded-2xl p-5" style={{ background: T.surface }}>
        <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>هذا التمرين كان مفيد لك؟ (اختياري)</p>
        <div className="grid grid-cols-2 gap-2">
          {HELPFUL_OPTIONS.map((o, i) => (
            <button
              key={i}
              onClick={() => setHelpfulness(i)}
              className="py-2 rounded-lg text-xs font-bold"
              style={{ background: helpfulness === i ? T.primary : T.surfaceAlt, color: helpfulness === i ? "#fff" : T.muted }}
            >
              {o}
            </button>
          ))}
        </div>
      </div>

      <button onClick={finish} className="w-full py-3 rounded-xl text-sm font-bold" style={{ background: T.accent, color: "#fff" }}>
        إنهاء
      </button>
    </div>
  );
}

/* ---------------------------------------------------------
   Tool 1: «افهم الحلقة» (Understand the Cycle)
   Situation → Thought → Feelings/Body → Behavior → Outcome,
   then a reflection on which part to focus on next.
--------------------------------------------------------- */
function CBTProgressBar({ step, total }) {
  const T = useT();
  return (
    <div className="flex gap-1 mb-1">
      {Array.from({ length: total }).map((_, i) => (
        <div key={i} className="flex-1 h-1 rounded-full" style={{ background: i <= step ? T.primary : T.surfaceAlt }} />
      ))}
    </div>
  );
}

function CBTStepChrome({ step, total, minutes, onBack, onExit, children, canNext, onNext, nextLabel = "التالي", onCrisis }) {
  const T = useT();
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button onClick={onExit} className="text-xs font-bold" style={{ color: T.muted }}>حفظ والخروج</button>
        <span className="text-[11px]" style={{ color: T.muted }}>يستغرق نحو {minutes} دقائق</span>
      </div>
      {onCrisis && (
        <button onClick={onCrisis} className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] font-bold" style={{ background: T.crisisSoft, color: T.crisis }}>
          <AlertTriangle size={11} /> أحتاج مساعدة عاجلة
        </button>
      )}
      <CBTProgressBar step={step} total={total} />
      {children}
      <div className="flex gap-2">
        {step > 0 && (
          <button onClick={onBack} className="px-4 py-3 rounded-xl text-sm font-bold" style={{ background: T.surfaceAlt, color: T.muted }}>
            السابق
          </button>
        )}
        <button
          onClick={onNext}
          disabled={!canNext}
          className="flex-1 py-3 rounded-xl text-sm font-bold"
          style={{ background: canNext ? T.accent : T.surfaceAlt, color: canNext ? "#fff" : T.muted }}
        >
          {nextLabel}
        </button>
      </div>
    </div>
  );
}

function FeelingsPicker({ selected, onChange }) {
  const T = useT();
  const [query, setQuery] = useState("");
  const filtered = CBT_FEELINGS.filter((f) => f.includes(query));
  const isSelected = (name) => selected.some((s) => s.name === name);

  const toggle = (name) => {
    if (isSelected(name)) onChange(selected.filter((s) => s.name !== name));
    else onChange([...selected, { name, intensity: 5 }]);
  };
  const addCustom = () => {
    const name = query.trim();
    if (!name || isSelected(name)) return;
    onChange([...selected, { name, intensity: 5 }]);
    setQuery("");
  };
  const setIntensity = (name, v) => onChange(selected.map((s) => (s.name === name ? { ...s, intensity: v } : s)));

  return (
    <div>
      <div className="flex items-center gap-2 p-2.5 rounded-xl mb-3" style={{ background: T.surfaceAlt }}>
        <Search size={15} color={T.muted} />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && addCustom()}
          placeholder="ابحث أو أضف شعور..."
          className="flex-1 bg-transparent text-sm outline-none md:min-h-[44px]"
          style={{ color: T.ink }}
        />
      </div>
      <div className="flex flex-wrap gap-2 mb-3">
        {filtered.map((f) => (
          <button
            key={f}
            onClick={() => toggle(f)}
            className="text-xs px-3 py-1.5 rounded-full font-medium"
            style={{ background: isSelected(f) ? T.primary : T.surfaceAlt, color: isSelected(f) ? "#fff" : T.muted }}
          >
            {f}
          </button>
        ))}
        {query.trim() && !CBT_FEELINGS.includes(query.trim()) && (
          <button onClick={addCustom} className="text-xs px-3 py-1.5 rounded-full font-medium flex items-center gap-1" style={{ background: T.accentSoft, color: T.primaryDark }}>
            <Plus size={12} /> "{query.trim()}"
          </button>
        )}
      </div>
      {selected.length > 0 && (
        <div className="space-y-3">
          {selected.map((s) => (
            <div key={s.name}>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold" style={{ color: T.ink }}>{s.name}</span>
                <span className="text-xs" style={{ color: T.primary }}>{s.intensity}/10</span>
              </div>
              <input type="range" min={0} max={10} value={s.intensity} aria-label={`شدة ${s.name}`} onChange={(e) => setIntensity(s.name, Number(e.target.value))} className="w-full" style={{ accentColor: T.primary }} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function UnderstandCycleTool({ initialDraft, onSaveDraft, onComplete, onExit, onCrisis }) {
  const T = useT();
  const d = initialDraft || {};
  const [step, setStep] = useState(d.step || 0);
  const [situation, setSituation] = useState(d.situation || "");
  const [thought, setThought] = useState(d.thought || "");
  const [feelings, setFeelings] = useState(d.feelings || []);
  const [bodySignals, setBodySignals] = useState(d.bodySignals || []);
  const [bodyNote, setBodyNote] = useState(d.bodyNote || "");
  const [behavior, setBehavior] = useState(d.behavior || "");
  const [outcome, setOutcome] = useState(d.outcome || "");
  const [focusChoice, setFocusChoice] = useState(d.focusChoice || null);

  const TOTAL_STEPS = 9; // 0..8, ending flow is separate

  const currentPayload = () => ({ step, situation, thought, feelings, bodySignals, bodyNote, behavior, outcome, focusChoice });

  const goNext = () => {
    const next = step + 1;
    setStep(next);
    onSaveDraft({ ...currentPayload(), step: next });
  };
  const goBack = () => setStep((s) => Math.max(0, s - 1));
  const saveAndExit = () => { onSaveDraft(currentPayload()); onExit(); };

  const toggleBodySignal = (s) => setBodySignals((arr) => (arr.includes(s) ? arr.filter((x) => x !== s) : [...arr, s]));

  const avgFeelingIntensity = feelings.length ? Math.round(feelings.reduce((a, f) => a + f.intensity, 0) / feelings.length) : null;

  const FOCUS_OPTIONS = [
    { v: "thought", l: "الفكرة" },
    { v: "body", l: "الشعور الجسدي" },
    { v: "behavior", l: "السلوك" },
    { v: "practical", l: "المشكلة العملية" },
  ];

  if (step === 0) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl p-5" style={{ background: T.primaryDark }}>
          <p className="text-sm text-white leading-7">
            أحياناً تتسارع الأحداث داخلنا لدرجة تبدو كأنها شيء واحد. سنفكك ما
            حدث بهدوء لنرى الحلقة بوضوح.
          </p>
        </div>
        <p className="text-xs text-center" style={{ color: T.muted }}>يستغرق نحو 5 دقائق</p>
        <button onClick={goNext} className="w-full py-3 rounded-xl text-sm font-bold" style={{ background: T.accent, color: "#fff" }}>ابدأ</button>
        <button onClick={onExit} className="w-full py-2 text-xs font-bold" style={{ color: T.muted }}>رجوع</button>
        {onCrisis && (
          <button onClick={onCrisis} className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] font-bold" style={{ background: T.crisisSoft, color: T.crisis }}>
            <AlertTriangle size={11} /> أحتاج مساعدة عاجلة
          </button>
        )}
      </div>
    );
  }

  if (step === 1) {
    return (
      <CBTStepChrome step={1} total={TOTAL_STEPS} minutes="5" onBack={goBack} onExit={saveAndExit} canNext={situation.trim().length > 0} onNext={goNext} onCrisis={onCrisis}>
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>وش صار؟</p>
          <p className="text-[11px] mb-2" style={{ color: T.muted }}>اكتب ما يمكن لشخص آخر ملاحظته، من دون تفسير النوايا.</p>
          <textarea value={situation} onChange={(e) => setSituation(e.target.value)} rows={4} className="w-full text-sm p-3 rounded-xl outline-none resize-none" style={{ background: T.surfaceAlt, color: T.ink }} />
        </div>
      </CBTStepChrome>
    );
  }

  if (step === 2) {
    return (
      <CBTStepChrome step={2} total={TOTAL_STEPS} minutes="5" onBack={goBack} onExit={saveAndExit} canNext={thought.trim().length > 0} onNext={goNext} onCrisis={onCrisis}>
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>وش الفكرة اللي مرّت ببالك وقتها؟</p>
          <textarea value={thought} onChange={(e) => setThought(e.target.value)} rows={4} className="w-full text-sm p-3 rounded-xl outline-none resize-none" style={{ background: T.surfaceAlt, color: T.ink }} />
        </div>
      </CBTStepChrome>
    );
  }

  if (step === 3) {
    return (
      <CBTStepChrome step={3} total={TOTAL_STEPS} minutes="5" onBack={goBack} onExit={saveAndExit} canNext={feelings.length > 0} onNext={goNext} onCrisis={onCrisis}>
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <p className="text-sm font-bold mb-3" style={{ color: T.ink }}>وش المشاعر اللي حسّيت فيها؟</p>
          <FeelingsPicker selected={feelings} onChange={setFeelings} />
        </div>
      </CBTStepChrome>
    );
  }

  if (step === 4) {
    return (
      <CBTStepChrome step={4} total={TOTAL_STEPS} minutes="5" onBack={goBack} onExit={saveAndExit} canNext={true} onNext={goNext} onCrisis={onCrisis}>
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <p className="text-sm font-bold mb-1" style={{ color: T.ink }}>وش لاحظت بجسمك؟ (اختياري)</p>
          <p className="text-[11px] mb-3" style={{ color: T.muted }}>مثل شد، خفقان، ثقل، حرارة، ضيق.</p>
          <div className="flex flex-wrap gap-2 mb-3">
            {CBT_BODY_SIGNALS.map((s) => (
              <button
                key={s}
                onClick={() => toggleBodySignal(s)}
                className="text-xs px-3 py-1.5 rounded-full font-medium"
                style={{ background: bodySignals.includes(s) ? T.primary : T.surfaceAlt, color: bodySignals.includes(s) ? "#fff" : T.muted }}
              >
                {s}
              </button>
            ))}
          </div>
          <textarea value={bodyNote} onChange={(e) => setBodyNote(e.target.value)} placeholder="أي تفصيل إضافي..." rows={2} className="w-full text-sm p-3 rounded-xl outline-none resize-none" style={{ background: T.surfaceAlt, color: T.ink }} />
        </div>
      </CBTStepChrome>
    );
  }

  if (step === 5) {
    return (
      <CBTStepChrome step={5} total={TOTAL_STEPS} minutes="5" onBack={goBack} onExit={saveAndExit} canNext={behavior.trim().length > 0} onNext={goNext} onCrisis={onCrisis}>
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>وش سويت أو تجنبته بعدها؟</p>
          <textarea value={behavior} onChange={(e) => setBehavior(e.target.value)} rows={4} className="w-full text-sm p-3 rounded-xl outline-none resize-none" style={{ background: T.surfaceAlt, color: T.ink }} />
        </div>
      </CBTStepChrome>
    );
  }

  if (step === 6) {
    return (
      <CBTStepChrome step={6} total={TOTAL_STEPS} minutes="5" onBack={goBack} onExit={saveAndExit} canNext={outcome.trim().length > 0} onNext={goNext} onCrisis={onCrisis}>
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>وش صار بعد هذا التصرف؟</p>
          <p className="text-[11px] mb-2" style={{ color: T.muted }}>هل ساعدك لحظياً؟ وهل ترك أثراً لاحقاً؟</p>
          <textarea value={outcome} onChange={(e) => setOutcome(e.target.value)} rows={4} className="w-full text-sm p-3 rounded-xl outline-none resize-none" style={{ background: T.surfaceAlt, color: T.ink }} />
        </div>
      </CBTStepChrome>
    );
  }

  if (step === 7) {
    // Vertical, RTL-safe sequence — stacked top-to-bottom avoids any
    // left/right ambiguity that a horizontal flip could introduce.
    const NODES = [
      { label: "الموقف", value: situation },
      { label: "الفكرة", value: thought },
      { label: "المشاعر والجسد", value: [...feelings.map((f) => f.name), ...bodySignals].join("، ") || "—" },
      { label: "السلوك", value: behavior },
      { label: "النتيجة", value: outcome },
    ];
    return (
      <CBTStepChrome step={7} total={TOTAL_STEPS} minutes="5" onBack={goBack} onExit={saveAndExit} canNext={true} onNext={goNext} nextLabel="متابعة" onCrisis={onCrisis}>
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <p className="text-sm font-bold mb-4 text-center" style={{ color: T.ink }}>هذي حلقتك</p>
          <div className="space-y-2">
            {NODES.map((n, i) => (
              <div key={i}>
                <div className="rounded-xl p-3" style={{ background: T.surfaceAlt }}>
                  <div className="text-[11px] font-bold mb-1" style={{ color: T.primary }}>{n.label}</div>
                  <div className="text-xs leading-6" style={{ color: T.ink }}>{n.value}</div>
                </div>
                {i < NODES.length - 1 && (
                  <div className="flex justify-center py-1">
                    <div className="w-0.5 h-4" style={{ background: T.muted }} />
                  </div>
                )}
              </div>
            ))}
          </div>
          <p className="text-[11px] mt-4 leading-5 text-center" style={{ color: T.muted }}>
            قد يكون هناك ارتباط بين هذي العناصر — مو دايماً واحد يسبب الآخر بالضرورة.
          </p>
        </div>
      </CBTStepChrome>
    );
  }

  if (step === 8) {
    return (
      <CBTStepChrome step={8} total={TOTAL_STEPS} minutes="5" onBack={goBack} onExit={saveAndExit} canNext={!!focusChoice} onNext={goNext} nextLabel="عرض الملخص" onCrisis={onCrisis}>
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <p className="text-sm font-bold mb-3" style={{ color: T.ink }}>أي جزء تبي تتعامل معه أول؟</p>
          <div className="space-y-2">
            {FOCUS_OPTIONS.map((o) => (
              <button
                key={o.v}
                onClick={() => setFocusChoice(o.v)}
                className="w-full text-right text-xs p-2.5 rounded-lg font-medium"
                style={{ background: focusChoice === o.v ? T.primary : T.surfaceAlt, color: focusChoice === o.v ? "#fff" : T.muted }}
              >
                {o.l}
              </button>
            ))}
          </div>
          {focusChoice === "body" && (
            <p className="text-[11px] mt-3 leading-5" style={{ color: T.primaryDark }}>
              💡 تمرين التنفس بالتطبيق يفيدك هنا — تلقاه بعد ما تخلّص هذا التمرين.
            </p>
          )}
          {focusChoice && focusChoice !== "body" && (
            <p className="text-[11px] mt-3 leading-5" style={{ color: T.muted }}>
              تمام — هذا الجزء يستاهل تركيز أكثر. أدوات إضافية مخصصة لهذا الجانب قادمة قريباً بالتطبيق.
            </p>
          )}
        </div>
      </CBTStepChrome>
    );
  }

  // step 9 — ending flow
  const summaryLines = [
    { label: "الموقف", value: situation },
    { label: "الفكرة", value: thought },
    { label: "المشاعر", value: feelings.map((f) => `${f.name} (${f.intensity}/10)`).join("، ") || "—" },
    { label: "السلوك", value: behavior },
    { label: "النتيجة", value: outcome },
  ];

  return (
    <CBTEndingFlow
      summaryLines={summaryLines}
      distressBefore={avgFeelingIntensity}
      suggestedNextAction={behavior ? `ألاحظ لو تكرر نفس النمط: ${behavior}` : null}
      onFinish={(result) => onComplete({ ...currentPayload(), ...result })}
    />
  );
}

/* ---------------------------------------------------------
   «أدوات تنفس» hub screen
--------------------------------------------------------- */
const CBT_TOOL_MAP = Object.fromEntries(CBT_TOOLS.map((t) => [t.id, t]));

function CBTHubScreen({ sessions, onOpenTool, onOpenBreathing, onCrisis, requireAuth, onView }) {
  const T = useT();

  useEffect(() => {
    onView && onView();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const draftSession = sessions.find((s) => s.status === "draft");
  const recentCompleted = sessions.filter((s) => s.status === "completed").slice(-3).reverse();

  const NEED_CARDS = [
    ...CBT_TOOLS.filter((t) => t.implemented).map((t) => ({
      need: t.need,
      action: () => { if (requireAuth && !requireAuth("tracking")) return; onOpenTool(t.id); },
      icon: t.icon,
      plus: CBT_ENTITLEMENTS[t.id] === "plus",
    })),
    { need: "أحتاج أن أهدأ الآن", action: onOpenBreathing, icon: Wind, free: true },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-extrabold" style={{ color: T.ink }}>أدوات تنفس</h2>
        <p className="text-xs mt-1 leading-6" style={{ color: T.muted }}>
          تمارين عملية مبنية على العلاج المعرفي السلوكي تساعدك على فهم أفكارك ومشاعرك واختيار خطوة مناسبة.
        </p>
      </div>

      <div className="rounded-2xl p-3 flex items-start gap-2" style={{ background: T.accentSoft }}>
        <Info size={14} color={T.primaryDark} className="mt-0.5 shrink-0" />
        <p className="text-[11px] leading-5" style={{ color: T.primaryDark }}>
          هذه الأدوات للدعم الذاتي ولا تستبدل التقييم أو العلاج لدى مختص.
        </p>
      </div>

      <button onClick={onCrisis} className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold" style={{ background: T.crisisSoft, color: T.crisis }}>
        <AlertTriangle size={13} /> أحتاج مساعدة عاجلة
      </button>

      {draftSession && (
        <div>
          <h3 className="text-sm font-bold mb-2" style={{ color: T.ink }}>تابع من حيث توقفت</h3>
          <button
            onClick={() => { if (requireAuth && !requireAuth("tracking")) return; onOpenTool(draftSession.toolType, draftSession.id); }}
            className="w-full text-right rounded-2xl p-4 flex items-center justify-between"
            style={{ background: T.surface, border: `1.5px solid ${T.primary}` }}
          >
            <div className="flex items-center gap-2">
              {CBT_TOOL_MAP[draftSession.toolType]?.icon && React.createElement(CBT_TOOL_MAP[draftSession.toolType].icon, { size: 18, color: T.primary })}
              <span className="text-sm font-bold" style={{ color: T.ink }}>{CBT_TOOL_MAP[draftSession.toolType]?.title}</span>
            </div>
            <ChevronLeft size={16} color={T.muted} />
          </button>
        </div>
      )}

      <div>
        <h3 className="text-sm font-bold mb-2" style={{ color: T.ink }}>وش تحتاج له الحين؟</h3>
        <div className="space-y-2">
          {NEED_CARDS.map((c, i) => (
            <button key={i} onClick={c.action} className="w-full text-right rounded-2xl p-4 flex items-center justify-between" style={{ background: T.surface }}>
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl" style={{ background: T.surfaceAlt }}><c.icon size={17} color={T.primary} /></div>
                <span className="text-sm font-bold" style={{ color: T.ink }}>{c.need}</span>
              </div>
              <div className="flex items-center gap-1">
                {c.free && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: T.accentSoft, color: T.primaryDark }}>مجاني دايماً</span>}
                {c.plus && !STORE_MODE && <span data-testid="plus-badge" className="text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-0.5" style={{ background: T.primaryDark, color: "#fff" }}><Crown size={9} /> تنفس+</span>}
                <ChevronLeft size={16} color={T.muted} />
              </div>
            </button>
          ))}
        </div>
      </div>

      {recentCompleted.length > 0 && (
        <div>
          <h3 className="text-sm font-bold mb-2" style={{ color: T.ink }}>تمارينك الأخيرة</h3>
          <div className="space-y-2">
            {recentCompleted.map((s) => (
              <div key={s.id} className="rounded-2xl p-3 flex items-center justify-between" style={{ background: T.surface }}>
                <span className="text-xs font-bold" style={{ color: T.ink }}>{CBT_TOOL_MAP[s.toolType]?.title}</span>
                <span className="text-[10px]" style={{ color: T.muted }}>{new Date(s.completedAt).toLocaleDateString("ar-SA-u-nu-latn")}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------
   Tool 2: «افحص الفكرة» (Check the Thought)
   Quick level (5 steps) can extend into a deep level that adds
   evidence review and a balanced-thought reframe. Real danger
   signals in the situation/thought text redirect to the safety
   path instead of continuing the exercise (spec section 7).
--------------------------------------------------------- */
function CheckThoughtTool({ initialDraft, onSaveDraft, onComplete, onExit, onCrisis, hasPlusAccess, onRequirePlus }) {
  const T = useT();
  const d = initialDraft || {};
  const [step, setStep] = useState(d.step || 0);
  const [situation, setSituation] = useState(d.situation || "");
  const [thought, setThought] = useState(d.thought || "");
  const [feeling, setFeeling] = useState(d.feeling || "");
  const [feelingIntensity, setFeelingIntensity] = useState(d.feelingIntensity ?? 5);
  const [behavior, setBehavior] = useState(d.behavior || "");
  const [smallStep, setSmallStep] = useState(d.smallStep || "");
  const [goDeep, setGoDeep] = useState(d.goDeep ?? null);
  const [evidenceFor, setEvidenceFor] = useState(d.evidenceFor || "");
  const [evidenceAgainst, setEvidenceAgainst] = useState(d.evidenceAgainst || "");
  const [compassionateView, setCompassionateView] = useState(d.compassionateView || "");
  const [balanceChecks, setBalanceChecks] = useState(d.balanceChecks || []);
  const [balancedThought, setBalancedThought] = useState(d.balancedThought || "");
  const [intensityAfter, setIntensityAfter] = useState(d.intensityAfter ?? 5);
  const [balancedAction, setBalancedAction] = useState(d.balancedAction || "");

  const totalSteps = goDeep ? 13 : 6;

  const currentPayload = () => ({
    step, situation, thought, feeling, feelingIntensity, behavior, smallStep, goDeep,
    evidenceFor, evidenceAgainst, compassionateView, balanceChecks, balancedThought, intensityAfter, balancedAction,
  });

  const goNext = () => {
    // Safety check: real danger / abuse / threat content stops the
    // reframing exercise and opens the safety path instead of
    // continuing to treat it as "just a thought".
    if (step === 2 && (containsCrisisSignal(situation) || containsCrisisSignal(thought))) {
      onCrisis();
      return;
    }
    const next = step + 1;
    setStep(next);
    onSaveDraft({ ...currentPayload(), step: next });
  };
  const goBack = () => setStep((s) => Math.max(0, s - 1));
  const saveAndExit = () => { onSaveDraft(currentPayload()); onExit(); };

  const BALANCE_PROMPTS = [
    "هل أتعامل مع احتمال على أنه حقيقة مؤكدة؟",
    "هل أبني حكماً عاماً على موقف واحد؟",
    "هل توجد تفاصيل لا أراها الآن بسبب شدة المشاعر؟",
  ];
  const toggleBalanceCheck = (p) => setBalanceChecks((arr) => (arr.includes(p) ? arr.filter((x) => x !== p) : [...arr, p]));

  if (step === 0) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl p-5" style={{ background: T.primaryDark }}>
          <p className="text-sm text-white leading-7">
            لن نحاول إجبارك على التفكير بإيجابية. سنراجع الفكرة ونبحث عن صياغة أكثر توازناً وقابلية للتصديق.
          </p>
        </div>
        <p className="text-xs text-center" style={{ color: T.muted }}>يستغرق نحو 5 دقائق</p>
        <button onClick={goNext} className="w-full py-3 rounded-xl text-sm font-bold" style={{ background: T.accent, color: "#fff" }}>ابدأ</button>
        <button onClick={onExit} className="w-full py-2 text-xs font-bold" style={{ color: T.muted }}>رجوع</button>
      </div>
    );
  }

  if (step === 1) {
    return (
      <CBTStepChrome step={1} total={totalSteps} minutes="5" onBack={goBack} onExit={saveAndExit} canNext={situation.trim().length > 0} onNext={goNext} onCrisis={onCrisis}>
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>وش صار؟</p>
          <textarea value={situation} onChange={(e) => setSituation(e.target.value)} rows={4} className="w-full text-sm p-3 rounded-xl outline-none resize-none" style={{ background: T.surfaceAlt, color: T.ink }} />
        </div>
      </CBTStepChrome>
    );
  }

  if (step === 2) {
    return (
      <CBTStepChrome step={2} total={totalSteps} minutes="5" onBack={goBack} onExit={saveAndExit} canNext={thought.trim().length > 0} onNext={goNext} onCrisis={onCrisis}>
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>وش الفكرة اللي أزعجتك؟</p>
          <textarea value={thought} onChange={(e) => setThought(e.target.value)} rows={4} className="w-full text-sm p-3 rounded-xl outline-none resize-none" style={{ background: T.surfaceAlt, color: T.ink }} />
        </div>
      </CBTStepChrome>
    );
  }

  if (step === 3) {
    return (
      <CBTStepChrome step={3} total={totalSteps} minutes="5" onBack={goBack} onExit={saveAndExit} canNext={feeling.trim().length > 0} onNext={goNext} onCrisis={onCrisis}>
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>ما الشعور الناتج؟</p>
          <input value={feeling} onChange={(e) => setFeeling(e.target.value)} placeholder="مثال: قلق، حزن، غضب..." className="w-full text-sm p-3 rounded-xl outline-none mb-3" style={{ background: T.surfaceAlt, color: T.ink }} />
          <p className="text-xs mb-1" style={{ color: T.muted }}>ما شدته؟</p>
          <input type="range" min={0} max={10} value={feelingIntensity} aria-label="شدة الشعور" onChange={(e) => setFeelingIntensity(Number(e.target.value))} className="w-full" style={{ accentColor: T.primary }} />
          <div className="text-center text-xs font-bold mt-1" style={{ color: T.primary }}>{feelingIntensity}/10</div>
        </div>
      </CBTStepChrome>
    );
  }

  if (step === 4) {
    return (
      <CBTStepChrome step={4} total={totalSteps} minutes="5" onBack={goBack} onExit={saveAndExit} canNext={behavior.trim().length > 0} onNext={goNext} onCrisis={onCrisis}>
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>وش سويت بسبب هالفكرة؟</p>
          <textarea value={behavior} onChange={(e) => setBehavior(e.target.value)} rows={3} className="w-full text-sm p-3 rounded-xl outline-none resize-none" style={{ background: T.surfaceAlt, color: T.ink }} />
        </div>
      </CBTStepChrome>
    );
  }

  if (step === 5) {
    return (
      <CBTStepChrome step={5} total={totalSteps} minutes="5" onBack={goBack} onExit={saveAndExit} canNext={smallStep.trim().length > 0} onNext={goNext} onCrisis={onCrisis}>
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>وش خطوة صغيرة وآمنة تقدر تسويها الحين؟</p>
          <textarea value={smallStep} onChange={(e) => setSmallStep(e.target.value)} rows={3} className="w-full text-sm p-3 rounded-xl outline-none resize-none" style={{ background: T.surfaceAlt, color: T.ink }} />
        </div>
      </CBTStepChrome>
    );
  }

  if (step === 6) {
    return (
      <CBTStepChrome step={6} total={totalSteps} minutes="5" onBack={goBack} onExit={saveAndExit} canNext={goDeep !== null} onNext={goNext} onCrisis={onCrisis} nextLabel={goDeep ? "كمل الفحص المتعمق" : "عرض الملخص"}>
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <p className="text-sm font-bold mb-3" style={{ color: T.ink }}>تبي تكمل فحص أعمق للفكرة؟</p>
          <p className="text-[11px] mb-3 leading-5" style={{ color: T.muted }}>الفحص المتعمق يأخذ وقت أطول شوي، ويساعدك تراجع الفكرة من زوايا مختلفة.</p>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => { if (!hasPlusAccess) { onRequirePlus && onRequirePlus(); return; } setGoDeep(true); }}
              className="py-2.5 rounded-lg text-sm font-bold flex items-center justify-center gap-1"
              style={{ background: goDeep === true ? T.primary : T.surfaceAlt, color: goDeep === true ? "#fff" : T.muted }}
            >
              نعم {!hasPlusAccess && <Crown size={11} />}
            </button>
            <button onClick={() => setGoDeep(false)} className="py-2.5 rounded-lg text-sm font-bold" style={{ background: goDeep === false ? T.primary : T.surfaceAlt, color: goDeep === false ? "#fff" : T.muted }}>لا، يكفيني كذا</button>
          </div>
          {!hasPlusAccess && (
            <p data-testid="deep-check-note" className="text-[11px] mt-2 leading-5" style={{ color: T.muted }}>{STORE_MODE ? "الفحص المتعمق غير متاح لحسابك حالياً — الفحص السريع يبقى متاح ومكتمل دايماً." : "الفحص المتعمق ضمن تنفس+ — الفحص السريع يبقى متاح ومكتمل دايماً."}</p>
          )}
        </div>
      </CBTStepChrome>
    );
  }

  if (goDeep && step === 7) {
    return (
      <CBTStepChrome step={7} total={totalSteps} minutes="5" onBack={goBack} onExit={saveAndExit} canNext={evidenceFor.trim().length > 0} onNext={goNext} onCrisis={onCrisis}>
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>وش اللي يخلّي هالفكرة تبدو صحيحة؟</p>
          <textarea value={evidenceFor} onChange={(e) => setEvidenceFor(e.target.value)} rows={3} className="w-full text-sm p-3 rounded-xl outline-none resize-none" style={{ background: T.surfaceAlt, color: T.ink }} />
        </div>
      </CBTStepChrome>
    );
  }

  if (goDeep && step === 8) {
    return (
      <CBTStepChrome step={8} total={totalSteps} minutes="5" onBack={goBack} onExit={saveAndExit} canNext={evidenceAgainst.trim().length > 0} onNext={goNext} onCrisis={onCrisis}>
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>وش المعلومات اللي ما تنسجم معها، أو فيه تفسير ثاني ممكن؟</p>
          <textarea value={evidenceAgainst} onChange={(e) => setEvidenceAgainst(e.target.value)} rows={3} className="w-full text-sm p-3 rounded-xl outline-none resize-none" style={{ background: T.surfaceAlt, color: T.ink }} />
        </div>
      </CBTStepChrome>
    );
  }

  if (goDeep && step === 9) {
    return (
      <CBTStepChrome step={9} total={totalSteps} minutes="5" onBack={goBack} onExit={saveAndExit} canNext={compassionateView.trim().length > 0} onNext={goNext} onCrisis={onCrisis}>
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>لو قال شخص تحبه نفس الفكرة عن نفسه، وش تقول له؟</p>
          <textarea value={compassionateView} onChange={(e) => setCompassionateView(e.target.value)} rows={3} className="w-full text-sm p-3 rounded-xl outline-none resize-none" style={{ background: T.surfaceAlt, color: T.ink }} />
        </div>
      </CBTStepChrome>
    );
  }

  if (goDeep && step === 10) {
    return (
      <CBTStepChrome step={10} total={totalSteps} minutes="5" onBack={goBack} onExit={saveAndExit} canNext={true} onNext={goNext} onCrisis={onCrisis}>
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <p className="text-sm font-bold mb-1" style={{ color: T.ink }}>أسئلة تساعد على التوازن (اختياري)</p>
          <p className="text-[11px] mb-3" style={{ color: T.muted }}>حدد أي سؤال يبدو مناسباً لك — بدون إلزام.</p>
          <div className="space-y-2">
            {BALANCE_PROMPTS.map((p) => (
              <button key={p} onClick={() => toggleBalanceCheck(p)} className="w-full flex items-start gap-2 text-right p-2.5 rounded-lg" style={{ background: T.surfaceAlt }}>
                <div className="w-4 h-4 rounded flex items-center justify-center shrink-0 mt-0.5" style={{ background: balanceChecks.includes(p) ? T.primary : T.surface, border: `1.5px solid ${balanceChecks.includes(p) ? T.primary : T.muted}` }}>
                  {balanceChecks.includes(p) && <Check size={11} color="#fff" />}
                </div>
                <span className="text-xs leading-5" style={{ color: T.ink }}>{p}</span>
              </button>
            ))}
          </div>
        </div>
      </CBTStepChrome>
    );
  }

  if (goDeep && step === 11) {
    return (
      <CBTStepChrome step={11} total={totalSteps} minutes="5" onBack={goBack} onExit={saveAndExit} canNext={balancedThought.trim().length > 0} onNext={goNext} onCrisis={onCrisis}>
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>وش الفكرة الأكثر توازناً وقابلية للتصديق؟</p>
          <textarea value={balancedThought} onChange={(e) => setBalancedThought(e.target.value)} rows={3} className="w-full text-sm p-3 rounded-xl outline-none resize-none" style={{ background: T.surfaceAlt, color: T.ink }} />
        </div>
      </CBTStepChrome>
    );
  }

  if (goDeep && step === 12) {
    return (
      <CBTStepChrome step={12} total={totalSteps} minutes="5" onBack={goBack} onExit={saveAndExit} canNext={true} onNext={goNext} onCrisis={onCrisis}>
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>لما تقرأ الفكرة المتوازنة، قد ايش شدة الشعور الحين؟</p>
          <input type="range" min={0} max={10} value={intensityAfter} aria-label="شدة الشعور الحين" onChange={(e) => setIntensityAfter(Number(e.target.value))} className="w-full" style={{ accentColor: T.primary }} />
          <div className="text-center text-xs font-bold mt-1" style={{ color: T.primary }}>{intensityAfter}/10</div>
        </div>
      </CBTStepChrome>
    );
  }

  if (goDeep && step === 13) {
    return (
      <CBTStepChrome step={13} total={totalSteps} minutes="5" onBack={goBack} onExit={saveAndExit} canNext={balancedAction.trim().length > 0} onNext={goNext} onCrisis={onCrisis} nextLabel="عرض الملخص">
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>وش الفعل الصغير اللي ينسجم مع هالنظرة المتوازنة؟</p>
          <textarea value={balancedAction} onChange={(e) => setBalancedAction(e.target.value)} rows={3} className="w-full text-sm p-3 rounded-xl outline-none resize-none" style={{ background: T.surfaceAlt, color: T.ink }} />
        </div>
      </CBTStepChrome>
    );
  }

  // Ending
  const summaryLines = goDeep
    ? [
        { label: "الفكرة الأولى", value: thought },
        { label: "الفكرة المتوازنة", value: balancedThought },
        { label: "الشعور قبل", value: `${feeling} (${feelingIntensity}/10)` },
        { label: "الشعور بعد قراءة الفكرة المتوازنة", value: `${intensityAfter}/10` },
      ]
    : [
        { label: "الموقف", value: situation },
        { label: "الفكرة", value: thought },
        { label: "الشعور", value: `${feeling} (${feelingIntensity}/10)` },
      ];

  return (
    <CBTEndingFlow
      summaryLines={summaryLines}
      distressBefore={feelingIntensity}
      suggestedNextAction={goDeep ? balancedAction : smallStep}
      onFinish={(result) => onComplete({ ...currentPayload(), ...result })}
    />
  );
}

/* ---------------------------------------------------------
   Tool 3: «نشّط يومك» (Activate Your Day)
   Behavioral activation: pick a need category → pick/shrink an
   activity → set time/place → optional reminder → non-judgmental
   review afterward ("لم أبدأ" is never framed as failure).
--------------------------------------------------------- */
function ActivateDayTool({ initialDraft, onSaveDraft, onComplete, onExit, onCrisis, onSetReminder }) {
  const T = useT();
  const d = initialDraft || {};
  const [step, setStep] = useState(d.step || 0);
  const [category, setCategory] = useState(d.category || null);
  const [activity, setActivity] = useState(d.activity || "");
  const [shrunkStep, setShrunkStep] = useState(d.shrunkStep || "");
  const [time, setTime] = useState(d.time || "");
  const [place, setPlace] = useState(d.place || "");
  const [helper, setHelper] = useState(d.helper || "");
  const [moodBefore, setMoodBefore] = useState(d.moodBefore ?? null);
  const [energyBefore, setEnergyBefore] = useState(d.energyBefore ?? null);
  const [wantsReminder, setWantsReminder] = useState(d.wantsReminder ?? false);
  const [review, setReview] = useState(d.review || null); // 'done' | 'partial' | 'not_started'
  const [notStartedChoice, setNotStartedChoice] = useState(d.notStartedChoice || null);
  const [moodAfter, setMoodAfter] = useState(d.moodAfter ?? null);
  const [energyAfter, setEnergyAfter] = useState(d.energyAfter ?? null);

  const TOTAL_STEPS = 8;
  const currentPayload = () => ({ step, category, activity, shrunkStep, time, place, helper, moodBefore, energyBefore, wantsReminder, review, notStartedChoice, moodAfter, energyAfter });

  const goNext = () => {
    const next = step + 1;
    setStep(next);
    onSaveDraft({ ...currentPayload(), step: next });
    if (next === 6 && wantsReminder && time) onSetReminder && onSetReminder({ activity: activity || shrunkStep, time });
  };
  const goBack = () => setStep((s) => Math.max(0, s - 1));
  const saveAndExit = () => { onSaveDraft(currentPayload()); onExit(); };

  const activeCategory = CBT_ACTIVATE_CATEGORIES.find((c) => c.id === category);

  if (step === 0) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl p-5" style={{ background: T.primaryDark }}>
          <p className="text-sm text-white leading-7">
            لما تنخفض طاقتك، الخطوات العادية تحس إنها صارت ثقيلة. اختر نشاط
            صغير جداً تقدر تبدأ فيه، حتى لو ما عندك رغبة كاملة الحين.
          </p>
        </div>
        <p className="text-xs text-center" style={{ color: T.muted }}>يستغرق نحو 5 دقائق</p>
        <button onClick={goNext} className="w-full py-3 rounded-xl text-sm font-bold" style={{ background: T.accent, color: "#fff" }}>ابدأ</button>
        <button onClick={onExit} className="w-full py-2 text-xs font-bold" style={{ color: T.muted }}>رجوع</button>
      </div>
    );
  }

  if (step === 1) {
    return (
      <CBTStepChrome step={1} total={TOTAL_STEPS} minutes="5" onBack={goBack} onExit={saveAndExit} canNext={!!category} onNext={goNext} onCrisis={onCrisis}>
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <p className="text-sm font-bold mb-3" style={{ color: T.ink }}>وش تحتاج له أكثر اليوم؟</p>
          <div className="space-y-2">
            {CBT_ACTIVATE_CATEGORIES.map((c) => (
              <button key={c.id} onClick={() => setCategory(c.id)} className="w-full text-right p-2.5 rounded-lg text-sm font-medium" style={{ background: category === c.id ? T.primary : T.surfaceAlt, color: category === c.id ? "#fff" : T.muted }}>
                {c.label}
              </button>
            ))}
          </div>
        </div>
      </CBTStepChrome>
    );
  }

  if (step === 2) {
    return (
      <CBTStepChrome step={2} total={TOTAL_STEPS} minutes="5" onBack={goBack} onExit={saveAndExit} canNext={activity.trim().length > 0} onNext={goNext} onCrisis={onCrisis}>
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <p className="text-sm font-bold mb-3" style={{ color: T.ink }}>اختر نشاطاً أو اكتب نشاطك الخاص</p>
          <div className="flex flex-wrap gap-2 mb-3">
            {activeCategory?.examples.map((ex) => (
              <button key={ex} onClick={() => setActivity(ex)} className="text-xs px-3 py-1.5 rounded-full font-medium" style={{ background: activity === ex ? T.primary : T.surfaceAlt, color: activity === ex ? "#fff" : T.muted }}>
                {ex}
              </button>
            ))}
          </div>
          <input value={activity} onChange={(e) => setActivity(e.target.value)} placeholder="أو اكتب نشاطك الخاص..." className="w-full text-sm p-3 rounded-xl outline-none" style={{ background: T.surfaceAlt, color: T.ink }} />
        </div>
      </CBTStepChrome>
    );
  }

  if (step === 3) {
    return (
      <CBTStepChrome step={3} total={TOTAL_STEPS} minutes="5" onBack={goBack} onExit={saveAndExit} canNext={shrunkStep.trim().length > 0} onNext={goNext} onCrisis={onCrisis}>
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>صغّر النشاط لمدة 5-15 دقيقة، أو لأول خطوة ملموسة</p>
          <p className="text-[11px] mb-2" style={{ color: T.muted }}>مثال: "{activity}" → أول 5 دقائق منه بس.</p>
          <textarea value={shrunkStep} onChange={(e) => setShrunkStep(e.target.value)} rows={3} className="w-full text-sm p-3 rounded-xl outline-none resize-none" style={{ background: T.surfaceAlt, color: T.ink }} />
        </div>
      </CBTStepChrome>
    );
  }

  if (step === 4) {
    return (
      <CBTStepChrome step={4} total={TOTAL_STEPS} minutes="5" onBack={goBack} onExit={saveAndExit} canNext={time.trim().length > 0 && place.trim().length > 0} onNext={goNext} onCrisis={onCrisis}>
        <div className="rounded-2xl p-5 space-y-3" style={{ background: T.surface }}>
          <div>
            <p className="text-xs font-bold mb-1" style={{ color: T.ink }}>الوقت المقترح</p>
            <input value={time} onChange={(e) => setTime(e.target.value)} placeholder="مثال: بعد العصر" className="w-full text-sm p-2.5 rounded-lg outline-none" style={{ background: T.surfaceAlt, color: T.ink }} />
          </div>
          <div>
            <p className="text-xs font-bold mb-1" style={{ color: T.ink }}>المكان</p>
            <input value={place} onChange={(e) => setPlace(e.target.value)} className="w-full text-sm p-2.5 rounded-lg outline-none" style={{ background: T.surfaceAlt, color: T.ink }} />
          </div>
          <div>
            <p className="text-xs font-bold mb-1" style={{ color: T.ink }}>وش اللي بيساعدك تبدأ؟ (اختياري)</p>
            <input value={helper} onChange={(e) => setHelper(e.target.value)} className="w-full text-sm p-2.5 rounded-lg outline-none" style={{ background: T.surfaceAlt, color: T.ink }} />
          </div>
        </div>
      </CBTStepChrome>
    );
  }

  if (step === 5) {
    return (
      <CBTStepChrome step={5} total={TOTAL_STEPS} minutes="5" onBack={goBack} onExit={saveAndExit} canNext={true} onNext={goNext} onCrisis={onCrisis}>
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <p className="text-sm font-bold mb-3" style={{ color: T.ink }}>تسجيل سريع قبل النشاط (اختياري)</p>
          <p className="text-xs mb-1" style={{ color: T.muted }}>المزاج</p>
          <input type="range" min={0} max={10} value={moodBefore ?? 5} aria-label="المزاج قبل النشاط" onChange={(e) => setMoodBefore(Number(e.target.value))} className="w-full mb-3" style={{ accentColor: T.primary }} />
          <p className="text-xs mb-1" style={{ color: T.muted }}>الطاقة</p>
          <input type="range" min={0} max={10} value={energyBefore ?? 5} aria-label="الطاقة قبل النشاط" onChange={(e) => setEnergyBefore(Number(e.target.value))} className="w-full" style={{ accentColor: T.primary }} />
        </div>
      </CBTStepChrome>
    );
  }

  if (step === 6) {
    return (
      <CBTStepChrome step={6} total={TOTAL_STEPS} minutes="5" onBack={goBack} onExit={saveAndExit} canNext={true} onNext={goNext} onCrisis={onCrisis}>
        <div className="rounded-2xl p-5 flex items-center justify-between" style={{ background: T.surface }}>
          <div>
            <p className="text-sm font-bold" style={{ color: T.ink }}>أذكّرك بهذا النشاط؟</p>
            <p className="text-[11px] mt-1" style={{ color: T.muted }}>تذكير محلي أثناء فتح التطبيق فقط.</p>
          </div>
          <button onClick={() => setWantsReminder((w) => !w)} className="w-11 h-6 rounded-full relative shrink-0" style={{ background: wantsReminder ? T.primary : T.surfaceAlt }}>
            <span className="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all" style={{ right: wantsReminder ? 2 : 26 }} />
          </button>
        </div>
      </CBTStepChrome>
    );
  }

  if (step === 7) {
    const REVIEW_OPTIONS = [
      { v: "done", l: "تم" },
      { v: "partial", l: "بدأت جزءاً منه" },
      { v: "not_started", l: "لم أبدأ" },
    ];
    const NOT_STARTED_OPTIONS = ["صغّر الخطوة", "غيّر الوقت", "اختر نشاطاً آخر", "احفظها لوقت لاحق"];
    return (
      <CBTStepChrome step={7} total={TOTAL_STEPS} minutes="5" onBack={goBack} onExit={saveAndExit} canNext={!!review} onNext={goNext} onCrisis={onCrisis} nextLabel="عرض الملخص">
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <p className="text-sm font-bold mb-3" style={{ color: T.ink }}>كيف كان الأمر؟</p>
          <p className="text-[11px] mb-3" style={{ color: T.muted }}>ما فيه إجابة "فاشلة" هنا — هذا مجرد ملاحظة تساعدنا نضبط الخطوة الجاية.</p>
          <div className="grid grid-cols-3 gap-2 mb-3">
            {REVIEW_OPTIONS.map((o) => (
              <button key={o.v} onClick={() => setReview(o.v)} className="py-2 rounded-lg text-xs font-bold" style={{ background: review === o.v ? T.primary : T.surfaceAlt, color: review === o.v ? "#fff" : T.muted }}>
                {o.l}
              </button>
            ))}
          </div>
          {review === "not_started" && (
            <div className="space-y-2 mb-3">
              {NOT_STARTED_OPTIONS.map((o) => (
                <button key={o} onClick={() => setNotStartedChoice(o)} className="w-full text-right text-xs p-2 rounded-lg font-medium" style={{ background: notStartedChoice === o ? T.primary : T.surfaceAlt, color: notStartedChoice === o ? "#fff" : T.muted }}>
                  {o}
                </button>
              ))}
            </div>
          )}
          {review && review !== "not_started" && (
            <>
              <p className="text-xs mb-1" style={{ color: T.muted }}>المزاج بعد (اختياري)</p>
              <input type="range" min={0} max={10} value={moodAfter ?? 5} aria-label="المزاج بعد النشاط" onChange={(e) => setMoodAfter(Number(e.target.value))} className="w-full mb-3" style={{ accentColor: T.primary }} />
              <p className="text-xs mb-1" style={{ color: T.muted }}>الطاقة بعد (اختياري)</p>
              <input type="range" min={0} max={10} value={energyAfter ?? 5} aria-label="الطاقة بعد النشاط" onChange={(e) => setEnergyAfter(Number(e.target.value))} className="w-full" style={{ accentColor: T.primary }} />
            </>
          )}
        </div>
      </CBTStepChrome>
    );
  }

  const summaryLines = [
    { label: "النشاط", value: activity || shrunkStep },
    { label: "الوقت والمكان", value: `${time} — ${place}` },
    { label: "كيف كان الأمر", value: review === "done" ? "تم" : review === "partial" ? "بدأت جزءاً منه" : "لم أبدأ" },
  ];

  return (
    <CBTEndingFlow
      summaryLines={summaryLines}
      distressBefore={null}
      suggestedNextAction={`أكرر: ${activity || shrunkStep} — ${time}`}
      onFinish={(result) => onComplete({ ...currentPayload(), ...result })}
    />
  );
}

/* ---------------------------------------------------------
   Tool 4: «حلّها خطوة بخطوة» (Solve It Step by Step)
   Distinguishes an actionable practical problem from a
   hypothetical/recurring worry — the latter is redirected to
   calming or "save for later", never forced through problem-
   solving steps it doesn't fit (the "rank the worry" tool is
   explicitly out of scope for this version, per the spec).
--------------------------------------------------------- */
function SolveProblemTool({ initialDraft, onSaveDraft, onComplete, onExit, onCrisis, onOpenBreathing }) {
  const T = useT();
  const d = initialDraft || {};
  const [step, setStep] = useState(d.step || 0);
  const [problem, setProblem] = useState(d.problem || "");
  const [influenceablePart, setInfluenceablePart] = useState(d.influenceablePart || "");
  const [hasActionableStep, setHasActionableStep] = useState(d.hasActionableStep ?? null);
  const [redirectChoice, setRedirectChoice] = useState(d.redirectChoice || null);
  const [desiredOutcome, setDesiredOutcome] = useState(d.desiredOutcome || "");
  const [options, setOptions] = useState(d.options || []); // { id, text, benefit, obstacle, effort }
  const [newOption, setNewOption] = useState("");
  const [chosenOptionId, setChosenOptionId] = useState(d.chosenOptionId || null);
  const [actionWhat, setActionWhat] = useState(d.actionWhat || "");
  const [actionWhen, setActionWhen] = useState(d.actionWhen || "");
  const [actionWhere, setActionWhere] = useState(d.actionWhere || "");
  const [actionWithWhom, setActionWithWhom] = useState(d.actionWithWhom || "");
  const [confidence, setConfidence] = useState(d.confidence ?? 7);
  const [reviewDate, setReviewDate] = useState(d.reviewDate || "");

  const TOTAL_STEPS = 9;
  const currentPayload = () => ({
    step, problem, influenceablePart, hasActionableStep, redirectChoice, desiredOutcome, options,
    chosenOptionId, actionWhat, actionWhen, actionWhere, actionWithWhom, confidence, reviewDate,
  });

  const goNext = () => {
    const next = step + 1;
    setStep(next);
    onSaveDraft({ ...currentPayload(), step: next });
  };
  const goBack = () => setStep((s) => Math.max(0, s - 1));
  const saveAndExit = () => { onSaveDraft(currentPayload()); onExit(); };

  const addOption = () => {
    if (!newOption.trim()) return;
    setOptions((o) => [...o, { id: `o-${Date.now()}`, text: newOption.trim(), benefit: "", obstacle: "", effort: "" }]);
    setNewOption("");
  };
  const updateOption = (id, patch) => setOptions((o) => o.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const removeOption = (id) => setOptions((o) => o.filter((x) => x.id !== id));
  const chosenOption = options.find((o) => o.id === chosenOptionId);

  if (step === 0) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl p-5" style={{ background: T.primaryDark }}>
          <p className="text-sm text-white leading-7">
            لن نحل كل شي دفعة واحدة. سنحدد الجزء اللي تقدر تأثر فيه الآن ونختار له خطوة واضحة.
          </p>
        </div>
        <p className="text-xs text-center" style={{ color: T.muted }}>يستغرق نحو 7 دقائق</p>
        <button onClick={goNext} className="w-full py-3 rounded-xl text-sm font-bold" style={{ background: T.accent, color: "#fff" }}>ابدأ</button>
        <button onClick={onExit} className="w-full py-2 text-xs font-bold" style={{ color: T.muted }}>رجوع</button>
      </div>
    );
  }

  if (step === 1) {
    return (
      <CBTStepChrome step={1} total={TOTAL_STEPS} minutes="7" onBack={goBack} onExit={saveAndExit} canNext={problem.trim().length > 0} onNext={goNext} onCrisis={onCrisis}>
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>وش المشكلة اللي تبي تتعامل معها؟</p>
          <textarea value={problem} onChange={(e) => setProblem(e.target.value)} rows={4} className="w-full text-sm p-3 rounded-xl outline-none resize-none" style={{ background: T.surfaceAlt, color: T.ink }} />
        </div>
      </CBTStepChrome>
    );
  }

  if (step === 2) {
    return (
      <CBTStepChrome step={2} total={TOTAL_STEPS} minutes="7" onBack={goBack} onExit={saveAndExit} canNext={influenceablePart.trim().length > 0} onNext={goNext} onCrisis={onCrisis}>
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>أي جزء منها تقدر تأثر فيه الحين؟</p>
          <textarea value={influenceablePart} onChange={(e) => setInfluenceablePart(e.target.value)} rows={3} className="w-full text-sm p-3 rounded-xl outline-none resize-none" style={{ background: T.surfaceAlt, color: T.ink }} />
        </div>
      </CBTStepChrome>
    );
  }

  if (step === 3) {
    return (
      <CBTStepChrome step={3} total={TOTAL_STEPS} minutes="7" onBack={goBack} onExit={saveAndExit} canNext={hasActionableStep !== null} onNext={goNext} onCrisis={onCrisis}>
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <p className="text-sm font-bold mb-3" style={{ color: T.ink }}>فيه خطوة عملية تقدر تسويها خلال 7 أيام الجاية؟</p>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => setHasActionableStep(true)} className="py-2.5 rounded-lg text-sm font-bold" style={{ background: hasActionableStep === true ? T.primary : T.surfaceAlt, color: hasActionableStep === true ? "#fff" : T.muted }}>نعم</button>
            <button onClick={() => setHasActionableStep(false)} className="py-2.5 rounded-lg text-sm font-bold" style={{ background: hasActionableStep === false ? T.primary : T.surfaceAlt, color: hasActionableStep === false ? "#fff" : T.muted }}>لا</button>
          </div>
        </div>
      </CBTStepChrome>
    );
  }

  // Not actionable / hypothetical worry → gentle redirect, tool ends early
  if (hasActionableStep === false) {
    if (!redirectChoice) {
      return (
        <div className="space-y-4">
          <div className="rounded-2xl p-5" style={{ background: T.accentSoft }}>
            <p className="text-sm leading-7" style={{ color: T.primaryDark }}>
              يبدو إن هذا أقرب لقلق افتراضي متكرر يحتاج احتواء أكثر من حل فوري.
              مافي داعي تحلها الآن.
            </p>
          </div>
          <button onClick={() => { setRedirectChoice("breathe"); onOpenBreathing && onOpenBreathing(); }} className="w-full py-3 rounded-xl text-sm font-bold" style={{ background: T.accent, color: "#fff" }}>
            جرّب تمرين التهدئة
          </button>
          <button onClick={() => { setRedirectChoice("save"); saveAndExit(); }} className="w-full py-3 rounded-xl text-sm font-bold" style={{ background: T.surfaceAlt, color: T.ink }}>
            احفظها وارجع لها بعدين
          </button>
        </div>
      );
    }
    return null;
  }

  if (step === 4) {
    return (
      <CBTStepChrome step={4} total={TOTAL_STEPS} minutes="7" onBack={goBack} onExit={saveAndExit} canNext={desiredOutcome.trim().length > 0} onNext={goNext} onCrisis={onCrisis}>
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>وش النتيجة الواقعية اللي تبي توصل لها؟</p>
          <textarea value={desiredOutcome} onChange={(e) => setDesiredOutcome(e.target.value)} rows={3} className="w-full text-sm p-3 rounded-xl outline-none resize-none" style={{ background: T.surfaceAlt, color: T.ink }} />
        </div>
      </CBTStepChrome>
    );
  }

  if (step === 5) {
    return (
      <CBTStepChrome step={5} total={TOTAL_STEPS} minutes="7" onBack={goBack} onExit={saveAndExit} canNext={options.length > 0} onNext={goNext} onCrisis={onCrisis}>
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <p className="text-sm font-bold mb-1" style={{ color: T.ink }}>اكتب أكبر عدد ممكن من الخيارات</p>
          <p className="text-[11px] mb-3" style={{ color: T.muted }}>حتى لو ما كانت مثالية — الكمية أهم من الكمال بهالخطوة.</p>
          <div className="space-y-2 mb-3">
            {options.map((o) => (
              <div key={o.id} className="flex items-center justify-between p-2.5 rounded-lg" style={{ background: T.surfaceAlt }}>
                <span className="text-xs" style={{ color: T.ink }}>{o.text}</span>
                <button onClick={() => removeOption(o.id)}><Trash2 size={13} color={T.muted} /></button>
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <input value={newOption} onChange={(e) => setNewOption(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addOption()} placeholder="أضف خياراً..." className="flex-1 min-w-0 text-sm p-2.5 rounded-lg outline-none" style={{ background: T.surfaceAlt, color: T.ink }} />
            <button onClick={addOption} className="px-3 rounded-lg" style={{ background: T.accent, color: "#fff" }}><Plus size={15} /></button>
          </div>
        </div>
      </CBTStepChrome>
    );
  }

  if (step === 6) {
    return (
      <CBTStepChrome step={6} total={TOTAL_STEPS} minutes="7" onBack={goBack} onExit={saveAndExit} canNext={true} onNext={goNext} onCrisis={onCrisis}>
        <div className="rounded-2xl p-5 space-y-3" style={{ background: T.surface }}>
          <p className="text-sm font-bold" style={{ color: T.ink }}>لكل خيار (اختياري): الفائدة، العائق، الجهد المتوقع</p>
          {options.map((o) => (
            <div key={o.id} className="p-3 rounded-xl" style={{ background: T.surfaceAlt }}>
              <p className="text-xs font-bold mb-2" style={{ color: T.ink }}>{o.text}</p>
              <input value={o.benefit} onChange={(e) => updateOption(o.id, { benefit: e.target.value })} placeholder="الفائدة" className="w-full text-xs p-2 rounded-lg outline-none mb-1.5" style={{ background: T.surface, color: T.ink }} />
              <input value={o.obstacle} onChange={(e) => updateOption(o.id, { obstacle: e.target.value })} placeholder="العائق" className="w-full text-xs p-2 rounded-lg outline-none mb-1.5" style={{ background: T.surface, color: T.ink }} />
              <input value={o.effort} onChange={(e) => updateOption(o.id, { effort: e.target.value })} placeholder="الجهد المتوقع" className="w-full text-xs p-2 rounded-lg outline-none" style={{ background: T.surface, color: T.ink }} />
            </div>
          ))}
        </div>
      </CBTStepChrome>
    );
  }

  if (step === 7) {
    return (
      <CBTStepChrome step={7} total={TOTAL_STEPS} minutes="7" onBack={goBack} onExit={saveAndExit} canNext={!!chosenOptionId} onNext={goNext} onCrisis={onCrisis}>
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <p className="text-sm font-bold mb-3" style={{ color: T.ink }}>أي خيار يناسب ظروفك الآن؟</p>
          <div className="space-y-2">
            {options.map((o) => (
              <button key={o.id} onClick={() => setChosenOptionId(o.id)} className="w-full text-right text-xs p-2.5 rounded-lg font-medium" style={{ background: chosenOptionId === o.id ? T.primary : T.surfaceAlt, color: chosenOptionId === o.id ? "#fff" : T.muted }}>
                {o.text}
              </button>
            ))}
          </div>
        </div>
      </CBTStepChrome>
    );
  }

  if (step === 8) {
    return (
      <CBTStepChrome step={8} total={TOTAL_STEPS} minutes="7" onBack={goBack} onExit={saveAndExit} canNext={actionWhat.trim().length > 0} onNext={goNext} onCrisis={onCrisis}>
        <div className="rounded-2xl p-5 space-y-3" style={{ background: T.surface }}>
          <p className="text-sm font-bold" style={{ color: T.ink }}>حوّل الخيار لخطوة أولى محددة</p>
          <input value={actionWhat} onChange={(e) => setActionWhat(e.target.value)} placeholder="ماذا؟" className="w-full text-sm p-2.5 rounded-lg outline-none" style={{ background: T.surfaceAlt, color: T.ink }} />
          <input value={actionWhen} onChange={(e) => setActionWhen(e.target.value)} placeholder="متى؟" className="w-full text-sm p-2.5 rounded-lg outline-none" style={{ background: T.surfaceAlt, color: T.ink }} />
          <input value={actionWhere} onChange={(e) => setActionWhere(e.target.value)} placeholder="أين؟" className="w-full text-sm p-2.5 rounded-lg outline-none" style={{ background: T.surfaceAlt, color: T.ink }} />
          <input value={actionWithWhom} onChange={(e) => setActionWithWhom(e.target.value)} placeholder="مع من؟ (اختياري)" className="w-full text-sm p-2.5 rounded-lg outline-none" style={{ background: T.surfaceAlt, color: T.ink }} />
        </div>
      </CBTStepChrome>
    );
  }

  if (step === 9) {
    return (
      <CBTStepChrome step={9} total={TOTAL_STEPS} minutes="7" onBack={goBack} onExit={saveAndExit} canNext={true} onNext={goNext} onCrisis={onCrisis} nextLabel="عرض الملخص">
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>قد ايش ثقتك بتنفيذها؟</p>
          <input type="range" min={0} max={10} value={confidence} aria-label="ثقتك بالتنفيذ" onChange={(e) => setConfidence(Number(e.target.value))} className="w-full" style={{ accentColor: T.primary }} />
          <div className="text-center text-xs font-bold mt-1 mb-3" style={{ color: T.primary }}>{confidence}/10</div>
          {confidence < 7 && (
            <p className="text-[11px] leading-5 mb-3" style={{ color: T.accent }}>
              ثقتك أقل من 7 — ممكن يفيدك ترجع تصغّر الخطوة أو تغيّرها. مو إلزامي، بس فرصة تفكر فيها.
            </p>
          )}
          <p className="text-xs font-bold mb-1" style={{ color: T.ink }}>موعد المراجعة (اختياري)</p>
          <input type="date" value={reviewDate} onChange={(e) => setReviewDate(e.target.value)} className="w-full text-sm p-2.5 rounded-lg outline-none" style={{ background: T.surfaceAlt, color: T.ink }} />
        </div>
      </CBTStepChrome>
    );
  }

  const summaryLines = [
    { label: "المشكلة", value: problem },
    { label: "الخيار المختار", value: chosenOption?.text || "—" },
    { label: "الخطوة الأولى", value: `${actionWhat} — ${actionWhen} — ${actionWhere}` },
    { label: "الثقة بالتنفيذ", value: `${confidence}/10` },
  ];

  return (
    <CBTEndingFlow
      summaryLines={summaryLines}
      distressBefore={null}
      suggestedNextAction={`${actionWhat} (${actionWhen}${actionWhere ? " — " + actionWhere : ""})`}
      onFinish={(result) => onComplete({ ...currentPayload(), ...result })}
    />
  );
}

function BreathingScreen() {
  const T = useT();
  const [running, setRunning] = useState(false);
  const [phase, setPhase] = useState("شهيق");
  const [cycles, setCycles] = useState(0);
  const timeoutRef = useRef(null);

  const PHASES = [
    { label: "شهيق", ms: 4000, scale: 1.35 },
    { label: "حبس النفس", ms: 7000, scale: 1.35 },
    { label: "زفير", ms: 8000, scale: 0.85 },
  ];

  useEffect(() => {
    if (!running) return;
    let idx = 0;
    let count = 0;
    const step = () => {
      setPhase(PHASES[idx].label);
      timeoutRef.current = setTimeout(() => {
        idx = (idx + 1) % PHASES.length;
        if (idx === 0) count += 1;
        setCycles(count);
        step();
      }, PHASES[idx].ms);
    };
    step();
    return () => clearTimeout(timeoutRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  const current = PHASES.find((p) => p.label === phase) || PHASES[0];

  return (
    <div className="space-y-5">
      <Disclaimer />
      <div className="rounded-2xl p-8 flex flex-col items-center justify-center md:!min-h-[520px]" style={{ background: T.surface, minHeight: 340 }}>
        <div
          className="rounded-full flex items-center justify-center md:!w-[240px] md:!h-[240px]"
          style={{
            width: 160,
            height: 160,
            background: `radial-gradient(circle, ${T.primary}, ${T.primaryDark})`,
            transform: running ? `scale(${current.scale})` : "scale(1)",
            transition: `transform ${current.ms || 4000}ms ease-in-out`,
          }}
        >
          <span className="text-white font-bold text-sm md:text-xl">{running ? phase : "جاهز؟"}</span>
        </div>
        <p className="text-xs mt-6 md:text-sm md:mt-10" style={{ color: T.muted }}>تمرين تنفس 4-7-8 — شهيق 4 ثوانٍ، حبس 7، زفير 8</p>
        {running && <p className="text-xs mt-1 font-bold md:text-sm" style={{ color: T.primary }}>دورات مكتملة: {cycles}</p>}
        <button
          onClick={() => { setRunning((r) => !r); setCycles(0); }}
          className="mt-6 px-6 py-2.5 rounded-xl text-sm font-bold md:px-10 md:py-3 md:text-base"
          style={{ background: running ? T.crisisSoft : T.accent, color: running ? T.crisis : "#fff" }}
        >
          {running ? "إيقاف" : "ابدأ التمرين"}
        </button>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------
   Mini educational library — short, general, non-diagnostic
--------------------------------------------------------- */
/* المفاتيح (k) أُضيفت في المرحلة 4: بدونها لا يمكن ربط المقال
   بصف في content_items، فلا يقدر المسؤول ينشره أو يوقفه.
   وهي نفس المفاتيح المبذورة في الترحيل 007 حرفياً. */
const LIBRARY_CARDS = [
  { k: "anxiety", t: "القلق", d: "استجابة طبيعية للجسم تجاه التهديد أو الضغط، بس لما يصير مستمر وبدون سبب واضح يأثر على حياتك اليومية، يستاهل انتباه واهتمام أكثر." },
  { k: "low_mood", t: "المزاج المنخفض والاكتئاب", d: "الحزن العابر شيء طبيعي، لكن لو استمر أكثر من أسبوعين مع فقدان الاهتمام بأشياء كانت تعجبك، هذا فرق مهم يستحق تتحدث عنه مع مختص." },
  { k: "rumination", t: "الاجترار الفكري", d: "تكرار نفس الأفكار السلبية بذهنك بدون توصل لحل، يزيد التوتر بدل ما يخففه. تقنيات زي كتابة الأفكار أو تحديد وقت محدد للقلق تساعد تكسر الحلقة." },
  { k: "sleep_hygiene", t: "نظافة النوم", d: "روتين نوم ثابت، تقليل الشاشات قبل النوم بساعة، وغرفة مظلمة وهادئة من أقوى العوامل المؤثرة على المزاج والطاقة." },
  { k: "grounding", t: "التأريض (Grounding)", d: "تقنية بسيطة لما تحس بضغط أو قلق مفاجئ: سمّ 5 أشياء تشوفها، و4 تلمسها، و3 تسمعها، و2 تشمّها، وشي واحد تتذوقه. يساعدك ترجع للحظة الحالية." },
];

function LibraryScreen() {
  const T = useT();
  const [open, setOpen] = useState(null);
  // المقال بلا مفتاح يُعرض كما هو (مقال أُضيف محلياً)؛ وذو المفتاح
  // يخضع لقرار النشر من الخادم مثل بقية المحتوى.
  const visible = LIBRARY_CARDS.filter((c) => !c.k || contentGate("library_article", c.k));
  return (
    <div className="space-y-3">
      <Disclaimer />
      {visible.map((c, i) => (
        <div key={i} className="rounded-2xl overflow-hidden" style={{ background: T.surface }}>
          <button onClick={() => setOpen(open === i ? null : i)} className="w-full flex items-center justify-between p-4">
            <div className="flex items-center gap-2">
              <BookOpen size={16} color={T.primary} />
              <span className="text-sm font-bold" style={{ color: T.ink }}>{c.t}</span>
            </div>
            <ChevronLeft size={16} color={T.muted} style={{ transform: open === i ? "rotate(-90deg)" : "none" }} />
          </button>
          {open === i && <p className="px-4 pb-4 text-xs leading-6" style={{ color: T.muted }}>{c.d}</p>}
        </div>
      ))}
    </div>
  );
}

/* ---------------------------------------------------------
   Support Circle — 1-2 trusted people saved for quick access.
   Purely local reference info: no automatic messaging, no
   sharing with anyone. Just faster access to people you trust.
--------------------------------------------------------- */
function SupportCircleScreen({ contacts, onAdd, onDelete, requireAuth }) {
  const T = useT();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [relationship, setRelationship] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const canAdd = name.trim() && phone.trim() && contacts.length < 2 && !busy;

  /* الإضافة والحذف يمرّان بالخادم أولاً، ولا يظهر الشخص في القائمة إلا
     بعد أن يحفظه الخادم (KANAF-ORD-0001 R15-01). كانت حالة React وحدها
     فتختفي الدائرة مع أول تحديث للصفحة — ولوحة الأزمة تقرأ منها. */
  const add = async () => {
    if (requireAuth && !requireAuth()) return;
    if (!canAdd) return;
    setBusy(true); setErr("");
    const r = await onAdd({ name: name.trim(), phone: phone.trim(), relationship: relationship.trim() });
    setBusy(false);
    if (r && r.ok) { setName(""); setPhone(""); setRelationship(""); return; }
    // رسائل لكل رمز يرده الخادم (KANAF-ORD-0002 B-10) — الحدود من userdata/account.js
    setErr(r?.error === "invalid_phone" ? "رقم الجوال غير صحيح. اكتبه أرقام فقط."
      : r?.error === "invalid_name" ? "اكتب اسم الشخص (حتى 80 حرفاً)."
      : r?.error === "relationship_too_long" ? "صلة القرابة طويلة — اختصرها (حتى 60 حرفاً)."
      : r?.error === "support_circle_full" ? "وصلت الحد الأقصى (شخصين)."
      : r?.offline ? "ما قدرنا نحفظ — تأكد من اتصالك وجرّب مرة ثانية."
      : "ما قدرنا نحفظ الحين. جرّب بعد شوي.");
  };
  const remove = async (id) => {
    setErr("");
    const r = await onDelete(id);
    if (!r || !r.ok) setErr(r?.offline ? "ما قدرنا نحذف — تأكد من اتصالك." : "ما قدرنا نحذف الحين. جرّب بعد شوي.");
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl p-4" style={{ background: T.accentSoft }}>
        <p className="text-xs leading-6" style={{ color: T.primaryDark }}>
          احفظ شخص أو شخصين تثق فيهم عشان توصلهم بسهولة وقت ما تحتاج. ما نرسل
          لهم شي تلقائياً ولا نشاركهم بياناتك — بس معلومات تواصل سريعة لك أنت.
        </p>
      </div>

      {contacts.map((c) => (
        <div key={c.id} className="rounded-2xl p-4 flex items-center justify-between" style={{ background: T.surface }}>
          <div>
            <div className="text-sm font-bold" style={{ color: T.ink }}>{c.name}</div>
            <div className="text-xs mt-0.5" style={{ color: T.muted }}>{c.relationship || "—"}</div>
          </div>
          <div className="flex items-center gap-2">
            <a href={`tel:${c.phone}`} className="flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-lg" style={{ background: T.primary, color: "#fff" }}>
              <Phone size={13} /> اتصال
            </a>
            <button onClick={() => remove(c.id)} className="p-1.5 rounded-full" style={{ background: T.surfaceAlt }}>
              <Trash2 size={13} color={T.crisis} />
            </button>
          </div>
        </div>
      ))}

      {contacts.length < 2 ? (
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <div className="flex items-center gap-2 mb-3">
            <Users size={16} color={T.primary} />
            <span className="text-sm font-bold" style={{ color: T.ink }}>إضافة شخص موثوق</span>
          </div>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="الاسم" className="w-full text-sm p-2.5 rounded-lg outline-none mb-2" style={{ background: T.surfaceAlt, color: T.ink }} />
          <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="رقم الجوال" type="tel" className="w-full text-sm p-2.5 rounded-lg outline-none mb-2" style={{ background: T.surfaceAlt, color: T.ink }} />
          <input value={relationship} onChange={(e) => setRelationship(e.target.value)} placeholder="صلتك فيه (اختياري) — أخوي، صديقتي..." className="w-full text-sm p-2.5 rounded-lg outline-none mb-3" style={{ background: T.surfaceAlt, color: T.ink }} />
          <button onClick={add} disabled={!canAdd} className="w-full py-2.5 rounded-lg text-xs font-bold" style={{ background: canAdd ? T.accent : T.surfaceAlt, color: canAdd ? "#fff" : T.muted }}>
            {busy ? "جارٍ الحفظ..." : "إضافة"}
          </button>
        </div>
      ) : (
        <p className="text-xs text-center" style={{ color: T.muted }}>وصلت الحد الأقصى (شخصين). احذف أحدهم لو تبي تضيف غيره.</p>
      )}
      {err && <p className="text-xs text-center" style={{ color: T.crisis }}>{err}</p>}
    </div>
  );
}

/* ---------------------------------------------------------
   Personal Safety Plan — prepared during a calm moment, for
   use during difficulty. Modeled on the standard safety-plan
   structure used in suicide-prevention practice (signs, coping
   strategies, who to call, where to go).
--------------------------------------------------------- */
function SafetyPlanScreen({ plan, contacts, onSave, requireAuth }) {
  const T = useT();
  const [warningSigns, setWarningSigns] = useState(plan?.warningSigns || "");
  const [copingStrategies, setCopingStrategies] = useState(plan?.copingStrategies || "");
  const [safePlace, setSafePlace] = useState(plan?.safePlace || "");
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");

  /* «تم الحفظ» لا تظهر إلا بعد أن يحفظ الخادم (KANAF-ORD-0001 R15-01).
     كانت تظهر دائماً والخطة في ذاكرة الصفحة وحدها. والنص المكتوب يبقى
     في الحقول عند الفشل فلا يضيع. */
  const save = async () => {
    if (requireAuth && !requireAuth()) return;
    if (saving) return;
    setSaving(true); setErr("");
    const r = await onSave({ warningSigns, copingStrategies, safePlace });
    setSaving(false);
    if (r && r.ok) { setSaved(true); setTimeout(() => setSaved(false), 2000); return; }
    setErr(r?.conflict ? "خطتك تعدّلت من جهاز ثاني. افتح الشاشة من جديد عشان تشوف آخر نسخة قبل ما تعدّل."
      : r?.offline ? "ما قدرنا نحفظ — تأكد من اتصالك. كلامك باقٍ هنا، جرّب مرة ثانية."
      : r?.error === "field_too_long" ? "أحد الحقول طويل زيادة (الحد 2000 حرف)."
      : "ما قدرنا نحفظ الحين. كلامك باقٍ هنا، جرّب بعد شوي.");
  };

  const FIELDS = [
    { key: "warningSigns", label: "ما العلامات اللي ألاحظها لما أبدأ أتعب نفسياً؟", value: warningSigns, set: setWarningSigns, ph: "مثال: أعزل نفسي عن الناس، ما أقدر أنام، أفكاري تصير سلبية أكثر..." },
    { key: "copingStrategies", label: "وش اللي يساعدني وقتها؟", value: copingStrategies, set: setCopingStrategies, ph: "مثال: أتمشى، أكلم صديق، أسمع قرآن أو موسيقى هادية، تمرين التنفس بالتطبيق..." },
    { key: "safePlace", label: "وين أروح لو احتجت مكان آمن؟", value: safePlace, set: setSafePlace, ph: "مثال: بيت أهلي، أقرب مستشفى، غرفتي بعيد عن أي مصدر أذى..." },
  ];

  return (
    <div className="space-y-4">
      <div className="rounded-2xl p-4" style={{ background: T.primaryDark }}>
        <p className="text-sm text-white leading-6">
          خطة الأمان هذي تعبيها وأنت مرتاح، عشان تكون جاهزة لك وقت ما تحتاجها.
          تقدر ترجع تعدّلها أي وقت.
        </p>
      </div>

      {FIELDS.map((f) => (
        <div key={f.key} className="rounded-2xl p-5" style={{ background: T.surface }}>
          <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>{f.label}</p>
          <textarea
            value={f.value}
            onChange={(e) => f.set(e.target.value)}
            placeholder={f.ph}
            rows={3}
            className="w-full text-sm p-3 rounded-xl outline-none resize-none"
            style={{ background: T.surfaceAlt, color: T.ink }}
          />
        </div>
      ))}

      <div className="rounded-2xl p-5" style={{ background: T.surface }}>
        <div className="flex items-center gap-2 mb-2">
          <Users size={16} color={T.primary} />
          <p className="text-sm font-bold" style={{ color: T.ink }}>بمن أتصل؟</p>
        </div>
        {contacts.length > 0 ? (
          <div className="space-y-2">
            {contacts.map((c) => (
              <a key={c.id} href={`tel:${c.phone}`} className="flex items-center justify-between p-2.5 rounded-lg" style={{ background: T.surfaceAlt }}>
                <span className="text-xs" style={{ color: T.ink }}>{c.name} {c.relationship ? `(${c.relationship})` : ""}</span>
                <Phone size={13} color={T.primary} />
              </a>
            ))}
          </div>
        ) : (
          <p className="text-xs leading-6" style={{ color: T.muted }}>
            ما أضفت أحد بـ"دائرة الدعم" بعد. روح أضف شخص من هناك عشان يظهر لك هنا تلقائياً.
          </p>
        )}
      </div>

      <button onClick={save} disabled={saving} className="w-full py-3 rounded-xl text-sm font-bold" style={{ background: T.accent, color: "#fff" }}>
        {saving ? "جارٍ الحفظ..." : saved ? "تم الحفظ ✓" : "حفظ خطتي"}
      </button>
      {err && <p className="text-xs text-center leading-6" style={{ color: T.crisis }}>{err}</p>}
    </div>
  );
}

/* ---------------------------------------------------------
   Between Sessions — for people who see a specialist and want
   to track homework/goals and prepare topics for next visit.
--------------------------------------------------------- */
function BetweenSessionsScreen({ tasks, topics, nextSessionDate, onAddTask, onToggleTask, onDeleteTask, onAddTopic, onDeleteTopic, onSetNextSession, requireAuth }) {
  const T = useT();
  const [newTask, setNewTask] = useState("");
  const [newTopic, setNewTopic] = useState("");

  // Compare local calendar dates (not raw timestamps) to avoid an
  // off-by-one day caused by the date input parsing as UTC midnight
  // while "now" is local time (matters for UTC+ timezones like KSA).
  const daysToSession = nextSessionDate
    ? Math.round((new Date(`${nextSessionDate}T00:00:00`) - new Date(new Date().toDateString())) / DAY_MS)
    : null;

  const addTask = () => {
    if (requireAuth && !requireAuth()) return;
    if (!newTask.trim()) return;
    onAddTask({ id: `t-${Date.now()}`, text: newTask.trim(), done: false });
    setNewTask("");
  };
  const addTopic = () => {
    if (requireAuth && !requireAuth()) return;
    if (!newTopic.trim()) return;
    onAddTopic({ id: `tp-${Date.now()}`, text: newTopic.trim() });
    setNewTopic("");
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl p-4" style={{ background: T.accentSoft }}>
        <p className="text-xs leading-6" style={{ color: T.primaryDark }}>
          لو تراجع أخصائي، هذي المساحة تساعدك تتابع اللي كلّفك فيه وتحضّر لجلستك الجاية.
        </p>
      </div>

      <div className="rounded-2xl p-5" style={{ background: T.surface }}>
        <div className="flex items-center gap-2 mb-3">
          <Calendar size={16} color={T.primary} />
          <span className="text-sm font-bold" style={{ color: T.ink }}>موعد الجلسة القادمة</span>
        </div>
        <input
          type="date"
          value={nextSessionDate || ""}
          onChange={(e) => onSetNextSession(e.target.value || null)}
          className="w-full text-sm p-2.5 rounded-lg outline-none"
          style={{ background: T.surfaceAlt, color: T.ink }}
        />
        {daysToSession !== null && (
          <p className="text-xs mt-2 font-bold" style={{ color: T.primary }}>
            {daysToSession > 0 ? `باقي ${daysToSession} ${daysToSession === 1 ? "يوم" : "أيام"}` : daysToSession === 0 ? "اليوم!" : "الموعد مضى"}
          </p>
        )}
      </div>

      <div className="rounded-2xl p-5" style={{ background: T.surface }}>
        <div className="flex items-center gap-2 mb-3">
          <ListChecks size={16} color={T.primary} />
          <span className="text-sm font-bold" style={{ color: T.ink }}>واجبات من أخصائيك</span>
        </div>
        <div className="space-y-2 mb-3">
          {tasks.map((t) => (
            <div key={t.id} className="flex items-center gap-2 p-2.5 rounded-lg" style={{ background: T.surfaceAlt }}>
              <button onClick={() => onToggleTask(t.id)} className="w-5 h-5 rounded-md flex items-center justify-center shrink-0" style={{ background: t.done ? T.primary : T.surface, border: `1.5px solid ${t.done ? T.primary : T.muted}` }}>
                {t.done && <Check size={12} color="#fff" />}
              </button>
              <span className="text-xs flex-1" style={{ color: t.done ? T.muted : T.ink, textDecoration: t.done ? "line-through" : "none" }}>{t.text}</span>
              <button onClick={() => onDeleteTask(t.id)}><Trash2 size={13} color={T.muted} /></button>
            </div>
          ))}
        </div>
        <div className="flex gap-2">
          <input value={newTask} onChange={(e) => setNewTask(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addTask()} placeholder="أضف واجب جديد..." className="flex-1 min-w-0 text-xs p-2.5 rounded-lg outline-none" style={{ background: T.surfaceAlt, color: T.ink }} />
          <button onClick={addTask} className="px-3 rounded-lg" style={{ background: T.accent, color: "#fff" }}><Plus size={15} /></button>
        </div>
      </div>

      <div className="rounded-2xl p-5" style={{ background: T.surface }}>
        <div className="flex items-center gap-2 mb-3">
          <PenLine size={16} color={T.primary} />
          <span className="text-sm font-bold" style={{ color: T.ink }}>أشياء أبيها أتكلم عنها بالجلسة الجاية</span>
        </div>
        <div className="space-y-2 mb-3">
          {topics.map((t) => (
            <div key={t.id} className="flex items-center justify-between p-2.5 rounded-lg" style={{ background: T.surfaceAlt }}>
              <span className="text-xs" style={{ color: T.ink }}>{t.text}</span>
              <button onClick={() => onDeleteTopic(t.id)}><Trash2 size={13} color={T.muted} /></button>
            </div>
          ))}
        </div>
        <div className="flex gap-2">
          <input value={newTopic} onChange={(e) => setNewTopic(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addTopic()} placeholder="أضف نقطة..." className="flex-1 min-w-0 text-xs p-2.5 rounded-lg outline-none" style={{ background: T.surfaceAlt, color: T.ink }} />
          <button onClick={addTopic} className="px-3 rounded-lg" style={{ background: T.accent, color: "#fff" }}><Plus size={15} /></button>
        </div>
      </div>
    </div>
  );
}


/* ---------------------------------------------------------
   Single gratitude/journal entry — editable inline, shareable
   to WhatsApp, X, Instagram, and Facebook.
--------------------------------------------------------- */
function GratitudeEntryCard({ entry, onUpdate, onUseInCheckThought }) {
  const T = useT();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(entry.text);
  const [copiedForInsta, setCopiedForInsta] = useState(false);
  const [previewingTransfer, setPreviewingTransfer] = useState(false);
  const [transferText, setTransferText] = useState(entry.text);

  const shareText = `${entry.text}\n\n— من تطبيق تنفس بحرية 🌿`;
  const encoded = encodeURIComponent(shareText);

  const save = () => {
    if (draft.trim()) onUpdate(entry.id, draft.trim());
    setEditing(false);
  };

  const shareInstagram = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopiedForInsta(true);
      setTimeout(() => setCopiedForInsta(false), 2500);
      window.open("https://instagram.com", "_blank", "noopener,noreferrer");
    } catch (e) {
      window.open("https://instagram.com", "_blank", "noopener,noreferrer");
    }
  };

  const SHARE_TARGETS = [
    { key: "whatsapp", label: "واتساب", Icon: WhatsAppLogo, onClick: () => window.open(`https://wa.me/?text=${encoded}`, "_blank", "noopener,noreferrer") },
    { key: "x", label: "X", Icon: XLogo, onClick: () => window.open(`https://x.com/intent/tweet?text=${encoded}`, "_blank", "noopener,noreferrer") },
    { key: "facebook", label: "فيسبوك", Icon: FacebookLogo, onClick: () => window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent("https://tanfs.net/?utm_source=facebook")}&quote=${encoded}`, "_blank", "noopener,noreferrer") },
    { key: "instagram", label: "إنستقرام", Icon: Instagram, onClick: shareInstagram },
  ];

  return (
    <div className="p-3 rounded-xl text-xs" style={{ background: T.surfaceAlt, color: T.ink }}>
      <div className="flex items-center justify-between mb-1">
        <span style={{ color: T.muted }}>{entry.date}</span>
        {!editing && (
          <button onClick={() => { setDraft(entry.text); setEditing(true); }} className="p-1 rounded-md" style={{ color: T.primary }}>
            <Pencil size={13} />
          </button>
        )}
      </div>

      {editing ? (
        <div>
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={3}
            className="w-full text-xs p-2.5 rounded-lg outline-none resize-none"
            style={{ background: T.surface, color: T.ink }}
            autoFocus
          />
          <div className="flex gap-2 mt-2">
            <button onClick={save} className="flex-1 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1" style={{ background: T.accent, color: "#fff" }}>
              <Save size={13} /> حفظ التعديل
            </button>
            <button onClick={() => setEditing(false)} className="px-3 py-2 rounded-lg text-xs font-bold" style={{ background: T.surface, color: T.muted }}>
              إلغاء
            </button>
          </div>
        </div>
      ) : (
        <p className="leading-6">{entry.text}</p>
      )}

      {!editing && previewingTransfer && (
        <div className="mt-3 p-2.5 rounded-lg" style={{ background: T.accentSoft }}>
          <p className="text-[11px] font-bold mb-2" style={{ color: T.primaryDark }}>معاينة — تقدر تعدّل قبل النقل</p>
          <textarea value={transferText} onChange={(e) => setTransferText(e.target.value)} rows={3} className="w-full text-xs p-2 rounded-lg outline-none resize-none mb-2" style={{ background: T.surface, color: T.ink }} />
          <div className="flex gap-2">
            <button
              onClick={() => { onUseInCheckThought(transferText); setPreviewingTransfer(false); }}
              className="flex-1 py-2 rounded-lg text-xs font-bold"
              style={{ background: T.primary, color: "#fff" }}
            >
              نقل لأداة افحص الفكرة
            </button>
            <button onClick={() => setPreviewingTransfer(false)} className="px-3 py-2 rounded-lg text-xs font-bold" style={{ background: T.surface, color: T.muted }}>
              إلغاء
            </button>
          </div>
        </div>
      )}

      {!editing && (
        <div className="flex items-center gap-2 mt-2 pt-2 flex-wrap" style={{ borderTop: `1px solid ${T.surface}` }}>
          <span className="text-[10px]" style={{ color: T.muted }}>شارك:</span>
          {SHARE_TARGETS.map((s) => (
            <button key={s.key} onClick={s.onClick} className="p-1.5 rounded-full" style={{ background: T.surface }} aria-label={s.label}>
              <s.Icon size={14} />
            </button>
          ))}
          {onUseInCheckThought && !previewingTransfer && (
            <button onClick={() => { setTransferText(entry.text); setPreviewingTransfer(true); }} className="text-[10px] font-bold px-2 py-1 rounded-full mr-auto" style={{ background: T.surface, color: T.primary }}>
              استخدم بأداة افحص الفكرة
            </button>
          )}
          {copiedForInsta && <span className="text-[10px]" style={{ color: T.primary }}>تم نسخ النص — الصقه بستوري إنستقرام</span>}
        </div>
      )}
    </div>
  );
}

function JournalScreen({ logs, gratitude, onAddGratitude, onUpdateGratitude, requireAuth, onUseInCheckThought }) {
  const T = useT();
  const [text, setText] = useState("");

  const tagCounts = {};
  logs.filter((l) => l.mood <= 4).forEach((l) => (l.tags || []).forEach((t) => (tagCounts[t] = (tagCounts[t] || 0) + 1)));
  const topTag = Object.entries(tagCounts).sort((a, b) => b[1] - a[1])[0];

  // Mood/sleep correlation — an observation, not a causal claim.
  const recentForCorrelation = logs.slice(-6);
  const coOccur = recentForCorrelation.filter((l) => l.sleep < 5 && l.mood < 5).length;
  const showSleepMoodInsight = recentForCorrelation.length >= 4 && coOccur >= 2;

  return (
    <div className="space-y-4">
      <Disclaimer />

      {topTag && (
        <div className="rounded-2xl p-4 flex items-start gap-2" style={{ background: T.accentSoft }}>
          <TrendingUp size={16} color={T.accent} className="mt-0.5 shrink-0" />
          <p className="text-xs leading-6" style={{ color: T.primaryDark }}>
            لاحظنا إن أيام مزاجك المنخفض غالباً مرتبطة بـ"{topTag[0]}" ({topTag[1]} مرات). هذا ارتباط محتمل، مو دليل إن أحدهما سبب الآخر.
          </p>
        </div>
      )}

      {showSleepMoodInsight && (
        <div className="rounded-2xl p-4 flex items-start gap-2" style={{ background: T.accentSoft }}>
          <TrendingUp size={16} color={T.accent} className="mt-0.5 shrink-0" />
          <p className="text-xs leading-6" style={{ color: T.primaryDark }}>
            لاحظنا ارتباطاً بين انخفاض نومك وتراجع مزاجك في {coOccur} من آخر {recentForCorrelation.length} مرات. هذا ارتباط محتمل، وليس دليلاً على أن أحدهما سبب الآخر.
          </p>
        </div>
      )}

      <div className="rounded-2xl p-5" style={{ background: T.surface }}>
        <div className="flex items-center gap-2 mb-3">
          <PenLine size={16} color={T.primary} />
          <span className="text-sm font-bold" style={{ color: T.ink }}>كتابة حرة / امتنان</span>
        </div>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="اكتب أي شيء ودّك تفرغه، أو شيء تشكر عليه اليوم..."
          rows={3}
          className="w-full text-sm p-3 rounded-xl outline-none resize-none"
          style={{ background: T.surfaceAlt, color: T.ink }}
        />
        <button
          onClick={() => { if (requireAuth && !requireAuth()) return; if (text.trim()) { onAddGratitude(text.trim()); setText(""); } }}
          className="mt-3 w-full py-2.5 rounded-xl text-sm font-bold"
          style={{ background: T.accent, color: "#fff" }}
        >
          حفظ
        </button>
      </div>

      {gratitude.length > 0 && (
        <div className="space-y-2">
          {gratitude.slice().reverse().map((g) => (
            <GratitudeEntryCard key={g.id} entry={g} onUpdate={onUpdateGratitude} onUseInCheckThought={onUseInCheckThought} />
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------
   Specialist guide + shareable clinical summary
--------------------------------------------------------- */
function GuideShareScreen({ logs, screenings, gratitude, userName, cbtSessions, notebookExcerpts }) {
  const T = useT();
  const [copied, setCopied] = useState(false);
  const [includeCbtSummary, setIncludeCbtSummary] = useState(false);
  const [includeNotebookExcerpts, setIncludeNotebookExcerpts] = useState(false);
  const weekly = computeWeeklyAverages(logs);

  const completedCbt = (cbtSessions || []).filter((s) => s.status === "completed");
  const HELPFUL_LABELS = ["غير مفيد", "مفيد قليلاً", "مفيد", "مفيد جداً"];

  const cbtSection = includeCbtSummary && completedCbt.length
    ? `\n\nأدوات الدعم الذاتي المستخدمة (أدوات تنفس):\n${completedCbt
        .map((s) => `- ${CBT_TOOL_MAP[s.toolType]?.title || s.toolType} — ${new Date(s.completedAt).toLocaleDateString("ar-SA-u-nu-latn")}${s.helpfulness !== null && s.helpfulness !== undefined ? ` — التقييم: ${HELPFUL_LABELS[s.helpfulness]}` : ""}`)
        .join("\n")}\nعدد الجلسات المكتملة: ${completedCbt.length}`
    : "";

  const notebookSection = includeNotebookExcerpts && notebookExcerpts?.length
    ? `\n\nمقتطفات من دفاتر تنفس (اختارها المستخدم بنفسه):\n${notebookExcerpts
        .map((ex) => `من دفتر "${ex.templateName}":\n${ex.items.map((it) => `- ${it.prompt}: ${it.text}`).join("\n")}`)
        .join("\n\n")}`
    : "";

  const summaryText = `ملخص من تطبيق تنفس — ${userName}
${new Date().toLocaleDateString("ar-SA-u-nu-latn")}

${weekly ? `متوسط آخر ${weekly.count} أيام: المزاج ${weekly.mood}/10، النوم ${weekly.sleep}/10، الطاقة ${weekly.energy}/10` : "لا يوجد بيانات متابعة كافية بعد."}

نتائج الاستبيانات:
${screenings.length ? screenings.map((s) => `- ${INSTRUMENTS.find((i) => i.k === s.kind)?.t || s.kind}: ${s.total} — ${s.band.label}`).join("\n") : "لا توجد نتائج بعد."}

عدد مرات الكتابة الحرة/الامتنان: ${gratitude.length}${cbtSection}${notebookSection}

هذا الملخص من أداة دعم ذاتي ولا يمثل تشخيصاً طبياً.`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {}
  };

  const QUESTIONS = [
    "وش تخصصك بالضبط، وهل عندك خبرة بحالات مشابهة لحالتي؟",
    "وش أسلوب العلاج اللي تستخدمه عادة؟",
    "كم جلسة متوقعة تقريباً قبل ما نشوف تحسن؟",
    "كيف أتواصل معك بين الجلسات لو احتجت؟",
    "هل تقدر تنسق مع طبيب لو احتجت تقييم دوائي؟",
  ];

  return (
    <div className="space-y-4">
      <Disclaimer />

      <div className="rounded-2xl p-5" style={{ background: T.surface }}>
        <div className="flex items-center gap-2 mb-3">
          <Share2 size={16} color={T.primary} />
          <span className="text-sm font-bold" style={{ color: T.ink }}>ملخص جاهز تشاركه مع أخصائيك</span>
        </div>
        {completedCbt.length > 0 && (
          <button onClick={() => setIncludeCbtSummary((v) => !v)} className="w-full flex items-start gap-2 text-right p-2.5 rounded-lg mb-3" style={{ background: T.surfaceAlt }}>
            <div className="w-4 h-4 rounded flex items-center justify-center shrink-0 mt-0.5" style={{ background: includeCbtSummary ? T.primary : T.surface, border: `1.5px solid ${includeCbtSummary ? T.primary : T.muted}` }}>
              {includeCbtSummary && <Check size={11} color="#fff" />}
            </div>
            <span className="text-xs leading-5" style={{ color: T.ink }}>
              تضمين أدوات الدعم الذاتي المستخدمة (أسماء الأدوات وتواريخها فقط — بدون أي نص كتبته)
            </span>
          </button>
        )}
        {notebookExcerpts?.length > 0 && (
          <button onClick={() => setIncludeNotebookExcerpts((v) => !v)} className="w-full flex items-start gap-2 text-right p-2.5 rounded-lg mb-3" style={{ background: T.surfaceAlt }}>
            <div className="w-4 h-4 rounded flex items-center justify-center shrink-0 mt-0.5" style={{ background: includeNotebookExcerpts ? T.primary : T.surface, border: `1.5px solid ${includeNotebookExcerpts ? T.primary : T.muted}` }}>
              {includeNotebookExcerpts && <Check size={11} color="#fff" />}
            </div>
            <span className="text-xs leading-5" style={{ color: T.ink }}>
              تضمين مقتطفات دفاتر تنفس اللي اخترتها بنفسك سابقاً ({notebookExcerpts.length})
            </span>
          </button>
        )}
        <pre className="text-xs whitespace-pre-wrap p-3 rounded-xl leading-6" style={{ background: T.surfaceAlt, color: T.ink, fontFamily: FONT }}>
          {summaryText}
        </pre>
        <button onClick={copy} className="mt-3 w-full py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2" style={{ background: T.accent, color: "#fff" }}>
          {copied ? <Check size={15} /> : <Copy size={15} />}
          {copied ? "تم النسخ" : "نسخ الملخص"}
        </button>
      </div>

      <div className="rounded-2xl p-5" style={{ background: T.surface }}>
        <h3 className="text-sm font-bold mb-3" style={{ color: T.ink }}>أسئلة تفيدك بأول جلسة</h3>
        <div className="space-y-2">
          {QUESTIONS.map((q, i) => (
            <div key={i} className="flex items-start gap-2 text-xs" style={{ color: T.muted }}>
              <span className="font-bold" style={{ color: T.primary }}>{i + 1}.</span>
              <span>{q}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------
   Privacy & settings — PIN lock (demo), reminders (best-effort),
   export data, delete account
--------------------------------------------------------- */
/* ============================================================
   سياسة الخصوصية وشروط الاستخدام — KANAF-ORD-0023 ملحق Rev 2

   مصدر واحد: النصّ تحفظه الإدارة في «واجهة الموقع» ويُقرأ من
   GET /api/public/legal — النقطة نفسها التي تقرأ منها صفحتا
   tanfs.net/privacy.html وterms.html. لا نسخة من النصّين في التطبيق
   (كانت هنا نسخة ثالثة مدفونة فأُزيلت): الحالتان (ب) و(ج) رسالةٌ ورابط.

   • الطلب «بسيط» بلا ترويسة مخصّصة (لا Content-Type ولا Authorization)
     فلا يحتاج المتصفح طلباً تمهيدياً، والنقطة تردّ 405 على OPTIONS.
     ولهذا لا يمرّ بـ api() (ترسل Content-Type مع كل جسم، وAuthorization مع الجلسة).
   • يُحفظ الردّ الناجح لمدة الجلسة (الذاكرة وsessionStorage)، ويحترم
     المتصفح Cache-Control: max-age=300 فوق ذلك — النقطة خلف حدّ 120
     طلباً في الدقيقة لكل عنوان، ومستخدمو الجوال يتشاركون العناوين.
   • نوم الخادم يُعالج بإعادة المحاولة الصامتة القائمة (withFirstLoadRetry).
   • العرض بقواعد صفحتي الموقع بالحرف: «## » عنوان فرعي، «- » بند،
     سطر فارغ فقرة، وما عداه نصّ. وكل حرف نصٌّ في React (لا innerHTML)،
     فـ<script> و<img onerror> يظهران حروفاً ولا يُنفَّذان.
   • أقل من 40 حرفاً = «لم يُنشر بعد» (عتبة صفحتي الموقع نفسها).
   ============================================================ */
const LEGAL = {
  privacy: { title: "سياسة الخصوصية", key: "privacy_text", site: "https://tanfs.net/privacy.html" },
  terms: { title: "شروط الاستخدام", key: "terms_text", site: "https://tanfs.net/terms.html" },
};
const LEGAL_MIN_CHARS = 40;
const LEGAL_CACHE_KEY = "tanfs.legal.v1";
let legalMemo = null;          // الردّ الناجح لهذه الجلسة
let legalInFlight = null;      // طلب واحد ولو فُتحت الشاشتان معاً

async function publicGet(path, timeoutMs = 15000) {
  const ctl = typeof AbortController === "function" ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), timeoutMs) : null;
  try {
    const res = await fetch(`${API_BASE}${path}`, { credentials: "omit", signal: ctl ? ctl.signal : undefined });
    let data = null;
    try { data = await res.json(); } catch {}
    return { ok: res.ok, offline: false, status: res.status, data: data || {} };
  } catch {
    return ctl && ctl.signal.aborted
      ? { ok: false, offline: false, timeout: true, status: 0, data: {} }
      : { ok: false, offline: true, status: 0, data: {} };
  } finally { clearTimeout(timer); }
}

function loadLegal({ force = false } = {}) {
  if (!force && legalMemo) return Promise.resolve(legalMemo);
  if (!force) {
    try {
      const saved = JSON.parse(window.sessionStorage.getItem(LEGAL_CACHE_KEY) || "null");
      if (saved && typeof saved === "object") { legalMemo = saved; return Promise.resolve(saved); }
    } catch {}
  }
  if (!legalInFlight) {
    legalInFlight = withFirstLoadRetry(() => publicGet("/api/public/legal"))
      .then((r) => {
        if (!r.ok || !r.data || typeof r.data !== "object") return null;
        legalMemo = r.data;
        try { window.sessionStorage.setItem(LEGAL_CACHE_KEY, JSON.stringify(r.data)); } catch {}
        return r.data;
      })
      .finally(() => { legalInFlight = null; });
  }
  return legalInFlight;
}

/** «## » عنوان، «- » بند، سطر فارغ فقرة — كصفحتي الموقع. نصّ React لا HTML. */
function LegalText({ text }) {
  const T = useT();
  const out = [];
  let list = null;
  const flush = () => { if (list) { out.push(<ul key={`u${out.length}`} className="list-disc pr-5 space-y-1">{list}</ul>); list = null; } };
  String(text).replace(/\r\n?/g, "\n").split("\n\n").forEach((block) => {
    block.split("\n").forEach((raw) => {
      const line = raw.trim();
      if (!line) return;
      if (line.indexOf("## ") === 0) { flush(); out.push(<h2 key={`h${out.length}`} className="text-sm font-bold pt-2" style={{ color: T.ink }}>{line.slice(3)}</h2>); }
      else if (line.indexOf("- ") === 0) { (list = list || []).push(<li key={`l${list ? list.length : 0}`}>{line.slice(2)}</li>); }
      else { flush(); out.push(<p key={`p${out.length}`}>{line}</p>); }
    });
  });
  flush();
  return <div className="space-y-3 text-xs leading-7" style={{ color: T.muted }} data-legal-body>{out}</div>;
}

function LegalScreen({ kind = "privacy", onBack }) {
  const T = useT();
  const doc = LEGAL[kind] || LEGAL.privacy;
  const [state, setState] = useState(() => (legalMemo ? { phase: "ready", data: legalMemo } : { phase: "loading" }));
  const load = (force) => {
    setState({ phase: "loading" });
    loadLegal({ force }).then((data) => setState(data ? { phase: "ready", data } : { phase: "error" }));
  };
  useEffect(() => { if (state.phase === "loading") load(false); }, []);
  useEffect(() => { try { window.scrollTo(0, 0); } catch {} }, []);

  const text = state.phase === "ready" ? state.data[doc.key] : null;
  const has = typeof text === "string" && text.trim().length >= LEGAL_MIN_CHARS;
  const when = state.phase === "ready" ? state.data[`${doc.key}_updated_at`] : null;
  let updated = "";
  if (has && typeof when === "string" && when) {
    try { updated = new Date(when).toLocaleDateString("ar-SA-u-nu-latn", { year: "numeric", month: "long", day: "numeric" }); } catch {}
  }
  const siteLink = (
    <a href={doc.site} target="_blank" rel="noopener noreferrer" data-legal-site
      className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl text-xs font-bold underline"
      style={{ color: T.primary, background: T.surfaceAlt }}>
      افتح {doc.title} على موقع تنفس بحرية
    </a>
  );

  return (
    <div className="space-y-4" data-legal={kind} data-legal-state={state.phase === "ready" ? (has ? "text" : "empty") : state.phase}>
      <div className="flex items-center gap-2">
        <button onClick={onBack} aria-label="رجوع" className="w-11 h-11 shrink-0 flex items-center justify-center rounded-full" style={{ background: T.surfaceAlt }}>
          <ChevronRight size={18} color={T.ink} />
        </button>
        <div className="min-w-0">
          <h1 className="text-base font-extrabold" style={{ color: T.ink }}>{doc.title}</h1>
          {updated && <p className="text-[11px] mt-0.5" style={{ color: T.muted }} data-legal-updated>آخر تحديث: {updated}</p>}
        </div>
      </div>

      {state.phase === "loading" && (
        <div className="rounded-2xl p-8 flex flex-col items-center gap-3" style={{ background: T.surface }} role="status">
          <Loader2 size={22} color={T.muted} className="animate-spin" />
          <p className="text-xs" style={{ color: T.muted }}>جارٍ تحميل {doc.title}…</p>
        </div>
      )}

      {state.phase === "ready" && has && (
        <div className="rounded-2xl p-5" style={{ background: T.surface }}><LegalText text={text} /></div>
      )}

      {state.phase === "ready" && !has && (
        <div className="rounded-2xl p-5 space-y-3 text-center" style={{ background: T.surface }} role="status">
          <Info size={22} color={T.muted} className="mx-auto" />
          <p className="text-sm font-bold" style={{ color: T.ink }}>لم يُنشر نصّ {doc.title} في التطبيق بعد.</p>
          <p className="text-xs leading-6" style={{ color: T.muted }}>النسخة الرسمية منشورة على موقعنا:</p>
          {siteLink}
        </div>
      )}

      {state.phase === "error" && (
        <div className="rounded-2xl p-5 space-y-3 text-center" style={{ background: T.surface }} role="alert">
          <AlertTriangle size={22} color={T.crisis} className="mx-auto" />
          <p className="text-sm font-bold" style={{ color: T.ink }}>تعذّر تحميل {doc.title} الآن.</p>
          <p className="text-xs leading-6" style={{ color: T.muted }}>تأكد من اتصالك ثم أعد المحاولة، أو افتح النسخة الرسمية على الموقع.</p>
          <div className="flex flex-wrap gap-2 justify-center">
            <button onClick={() => load(true)} className="min-h-[44px] px-5 rounded-xl text-sm font-bold" style={{ background: T.primary, color: "#fff" }} data-legal-retry>
              إعادة المحاولة
            </button>
            {siteLink}
          </div>
        </div>
      )}

      <button onClick={onBack} className="w-full min-h-[44px] py-3 rounded-xl text-sm font-bold" style={{ background: T.surfaceAlt, color: T.ink }}>
        رجوع
      </button>
    </div>
  );
}

/* ---------------------------------------------------------
   Profile & account settings — reached by tapping the avatar
   in the header. Combines identity info with the settings that
   used to live under More > الخصوصية والإعدادات.
--------------------------------------------------------- */
/* ---------------------------------------------------------
   Notifications — subscription/trial expiry reminders and
   completion confirmations for the person's own actions.
--------------------------------------------------------- */
function NotificationsScreen({ notifications, onMarkAllRead, onDelete, onClose }) {
  const T = useT();

  const KIND_COLOR = {
    warning: T.crisis,
    success: T.primary,
    info: T.accent,
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto" style={{ background: T.bg }}>
      <div className="max-w-md mx-auto p-4 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button onClick={onClose} aria-label="إغلاق التنبيهات" className="w-11 h-11 shrink-0 flex items-center justify-center rounded-full" style={{ background: T.surfaceAlt }}>
              <ChevronRight size={16} color={T.muted} />
            </button>
            <h2 className="text-base font-extrabold" style={{ color: T.ink }}>التنبيهات</h2>
          </div>
          {notifications.some((n) => !n.read) && (
            <button onClick={onMarkAllRead} className="text-xs font-bold" style={{ color: T.primary }}>
              تعليم الكل كمقروء
            </button>
          )}
        </div>

        {notifications.length === 0 ? (
          <div className="rounded-2xl p-8 text-center" style={{ background: T.surface }}>
            <Bell size={26} color={T.muted} className="mx-auto mb-2" />
            <p className="text-sm" style={{ color: T.muted }}>ما فيه تنبيهات حالياً.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {notifications.map((n) => (
              <div
                key={n.id}
                className="rounded-2xl p-4 flex items-start gap-3"
                style={{ background: n.read ? T.surface : T.accentSoft }}
              >
                <div className="w-2 h-2 rounded-full mt-1.5 shrink-0" style={{ background: n.read ? "transparent" : (KIND_COLOR[n.kind] || T.primary) }} />
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold" style={{ color: T.ink }}>{n.title}</span>
                    <span className="text-[10px]" style={{ color: T.muted }}>{n.date}</span>
                  </div>
                  <p className="text-xs mt-1 leading-6" style={{ color: T.muted }}>{n.message}</p>
                </div>
                <button onClick={() => onDelete(n.id)} className="shrink-0"><Trash2 size={13} color={T.muted} /></button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ProfileScreen({ user, onUpdateUser, pinEnabled, onSetPin, onDisablePin, remindersOn, onToggleReminders, reminderInfo, onDeleteAccount, onLogout, onClose, onOpenCrisis, subscription, invoices, onManageSubscription, onDownloadInvoice, profile, countries, photoUrl, onSaveProfile, onUploadPhoto, onExportData, onCancelSubscription, onReactivateSubscription, autorenew, onStopAutorenew, onStartAutorenew }) {
  const T = useT();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteErr, setDeleteErr] = useState("");
  const [exportOpen, setExportOpen] = useState(false);
  const [exportPassword, setExportPassword] = useState("");
  const [exportBusy, setExportBusy] = useState(false);
  const [exportMsg, setExportMsg] = useState("");
  const [subBusy, setSubBusy] = useState(false);
  const [subMsg, setSubMsg] = useState("");
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [confirmingStopRenewal, setConfirmingStopRenewal] = useState(false);
  /* KANAF-ORD-0038 §5-4: «يتجدد في» حين تكون موافقة تجديد تلقائي سارية، و«ينتهي في» حين لا تكون. */
  const renewsAutomatically = Boolean(autorenew && autorenew.active) && !(subscription && subscription.cancelAtPeriodEnd);
  const [newPin, setNewPin] = useState("");
  const [showPolicy, setShowPolicy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [downloading, setDownloading] = useState(null);
  const [invoiceErr, setInvoiceErr] = useState("");
  /* القيم الابتدائية من **الملف القادم من الخادم** لا من حالة
     المتصفح. وuser.ageRange لم يكن يأتي من أي مكان: لا /auth/me
     تُرجعه ولا مسار يحفظه — كان يعيش في حالة React ويموت معها. */
  const [ageRange, setAgeRange] = useState(profile?.ageRange || "");
  const [gender, setGender] = useState(profile?.gender || "");
  /* لا «SA» افتراضية تُحفظ (B-01): كانت تُكتب دولةً لكل من لم يختر دولة
     عند أول حفظ لأي حقل. الفارغ = غير محدد، ويبقى كذلك حتى يختار المستخدم. */
  const [country, setCountry] = useState(profile?.country || "");
  const [phoneNational, setPhoneNational] = useState(profile?.phone?.national || "");
  const [saving, setSaving] = useState(false);
  const [saveErr, setSaveErr] = useState("");
  const [photoErr, setPhotoErr] = useState("");
  const [photoBusy, setPhotoBusy] = useState(false);
  const fileInputRef = useRef(null);

  /* إعادة المزامنة حين يصل الملف من الخادم بعد أول رسم. */
  useEffect(() => {
    if (!profile) return;
    setAgeRange(profile.ageRange || "");
    setGender(profile.gender || "");
    setCountry(profile.country || "");
    setPhoneNational(profile.phone?.national || "");
  }, [profile]);

  /* «إلغاء» يعيد آخر قيم محفوظة — لا تبقى تعديلات غير محفوظة ظاهرة كأنها حقيقية. */
  const resetEdit = () => {
    setAgeRange(profile?.ageRange || "");
    setGender(profile?.gender || "");
    setCountry(profile?.country || "");
    setPhoneNational(profile?.phone?.national || "");
  };

  const dial = (countries || []).find((c) => c.code === country)?.dial || "";
  const isSaudi = country === "SA";

  if (showPolicy) {
    return (
      <div className="fixed inset-0 z-50 overflow-y-auto" style={{ background: T.bg }}>
        <div className="max-w-md mx-auto p-4 md:max-w-2xl">
          <LegalScreen kind={showPolicy} onBack={() => setShowPolicy(false)} />
        </div>
      </div>
    );
  }

  /* ⚠️ كان هذا يقرأ الملف base64 ويضعه في حالة React ولا شيء غير
     ذلك — فتختفي الصورة مع أول تحديث صفحة، ولا تصل اللوحة أبداً.
     الآن: تصغير ثم رفع حقيقي، والعرض من الخادم. */
  const handlePhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";           // حتى يعمل اختيار نفس الملف مرة ثانية
    if (!file) return;
    setPhotoErr("");
    setPhotoBusy(true);
    const r = await onUploadPhoto(file);
    setPhotoBusy(false);
    if (!r.ok) setPhotoErr(r.message);
  };

  const saveEdit = async () => {
    setSaveErr("");
    const patch = { ageRange: ageRange || null, gender: gender || null, country: country || null };
    const digits = String(phoneNational || "").replace(/\D/g, "");
    if (digits && !country) { setSaveErr("اختر الدولة قبل رقم الجوال."); return; }
    patch.phone = digits ? { dial, national: digits } : null;

    setSaving(true);
    const r = await onSaveProfile(patch);
    setSaving(false);
    if (r.ok) setEditing(false);
    else setSaveErr(r.message);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto" style={{ background: T.bg }}>
      <div className="max-w-md mx-auto p-4 space-y-4 md:max-w-2xl md:px-8 md:pt-6">
        <div className="flex items-center gap-2">
          <button onClick={onClose} aria-label="رجوع" className="w-11 h-11 shrink-0 flex items-center justify-center rounded-full" style={{ background: T.surfaceAlt }}>
            <ChevronRight size={16} color={T.muted} />
          </button>
          <h2 className="text-base font-extrabold" style={{ color: T.ink }}>الملف الشخصي والإعدادات</h2>
        </div>

        {/* Identity card */}
        <div className="rounded-2xl p-5 text-center" style={{ background: T.surface }}>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="w-20 h-20 mx-auto rounded-full flex items-center justify-center overflow-hidden"
            style={{ background: T.surfaceAlt, border: `2px dashed ${T.muted}` }}
          >
            {photoBusy
              ? <Loader2 size={20} color={T.muted} className="animate-spin" />
              : photoUrl
                ? <img src={photoUrl} alt="" className="w-full h-full object-cover" />
                : <User size={26} color={T.muted} />}
          </button>
          <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhoto} className="hidden" />
          {photoErr && <p className="text-[11px] mt-2" style={{ color: T.crisis }}>{photoErr}</p>}
          <p className="text-sm font-bold mt-3" style={{ color: T.ink }}>{user.name}</p>
          <p className="text-xs" style={{ color: T.muted }}>{user.email}</p>

          {!editing ? (
            <>
            <div className="flex items-center justify-center gap-2 mt-3">
              <span className="text-[11px] px-2.5 py-1 rounded-full" style={{ background: T.surfaceAlt, color: T.muted }}>
                {profile?.ageRange ? AGE_RANGE_LABELS[profile.ageRange] : "العمر غير محدد"}
              </span>
              <span className="text-[11px] px-2.5 py-1 rounded-full" style={{ background: T.surfaceAlt, color: T.muted }}>
                {profile?.gender === "male" ? "ذكر" : profile?.gender === "female" ? "أنثى" : "الجنس غير محدد"}
              </span>
              <button onClick={() => setEditing(true)} aria-label="تعديل الملف الشخصي" className="p-1.5 rounded-full md:w-11 md:h-11 md:flex md:items-center md:justify-center" style={{ background: T.surfaceAlt }}>
                <Pencil size={12} color={T.primary} />
              </button>
            </div>
            {(profile?.country || profile?.phone) && (
              <div className="flex items-center justify-center gap-2 mt-2 flex-wrap">
                {profile?.country && (
                  <span className="text-[11px] px-2.5 py-1 rounded-full" style={{ background: T.surfaceAlt, color: T.muted }}>
                    {(countries || []).find((c) => c.code === profile.country)?.name || profile.country}
                  </span>
                )}
                {profile?.phone?.e164 && (
                  <span className="text-[11px] px-2.5 py-1 rounded-full" dir="ltr"
                    style={{ background: T.surfaceAlt, color: T.muted }}>
                    {profile.phone.e164}
                  </span>
                )}
              </div>
            )}
            </>
          ) : (
            <div className="mt-4 text-right">
              <span className="text-xs font-semibold block mb-2" style={{ color: T.ink }}>الفئة العمرية</span>
              <div className="grid grid-cols-2 gap-2 mb-3">
                {AGE_RANGES.map((r) => (
                  <button key={r} onClick={() => setAgeRange(r)} className="py-2 rounded-lg text-xs font-bold" style={{ background: ageRange === r ? T.primary : T.surfaceAlt, color: ageRange === r ? "#fff" : T.muted }}>
                    {AGE_RANGE_LABELS[r]}
                  </button>
                ))}
              </div>
              <span className="text-xs font-semibold block mb-2" style={{ color: T.ink }}>الجنس</span>
              <div className="grid grid-cols-2 gap-2 mb-3">
                {[{ v: "male", l: "ذكر" }, { v: "female", l: "أنثى" }].map((g) => (
                  <button key={g.v} onClick={() => setGender(g.v)} className="py-2 rounded-lg text-xs font-bold" style={{ background: gender === g.v ? T.primary : T.surfaceAlt, color: gender === g.v ? "#fff" : T.muted }}>
                    {g.l}
                  </button>
                ))}
              </div>
              {/* ------------------------------------------------------
                  الدولة والجوال — حقلان جديدان في المرحلة 6.

                  القائمة تأتي من GET /api/countries، وهي **نفسها**
                  التي يتحقق بها الخادم. قائمة هنا وقائمة هناك
                  تختلفان يوماً، فيختار المستخدم دولة يرفضها الخادم.
                  والسعودية أولاً في البيانات لا في الترتيب هنا.
                  ------------------------------------------------------ */}
              <span className="text-xs font-semibold block mb-2" style={{ color: T.ink }}>الدولة</span>
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full py-2 px-3 rounded-lg text-xs font-bold mb-3 appearance-none"
                style={{ background: T.surfaceAlt, color: T.ink, border: `1px solid ${T.surfaceAlt}` }}
              >
                <option value="">غير محددة</option>
                {(countries || []).map((c) => (
                  <option key={c.code} value={c.code}>{c.name}</option>
                ))}
              </select>

              <span className="text-xs font-semibold block mb-2" style={{ color: T.ink }}>رقم الجوال</span>
              <div className="flex gap-2 mb-1" dir="ltr">
                {/* مفتاح الدولة يُعرض ولا يُكتب: يتبع الدولة المختارة
                    ويصل الخادم منفصلاً عن الرقم الوطني، فتُبنى صيغة
                    E.164 عند القراءة بلا نسخة ثانية مخزّنة. */}
                <span
                  className="py-2 px-3 rounded-lg text-xs font-bold flex items-center"
                  style={{ background: T.surfaceAlt, color: T.muted, minWidth: 62, justifyContent: "center" }}
                >
                  {dial ? `+${dial}` : "—"}
                </span>
                <input
                  value={phoneNational}
                  onChange={(e) => setPhoneNational(e.target.value.replace(/\D/g, "").slice(0, isSaudi ? 9 : 14))}
                  inputMode="numeric"
                  type="tel"
                  placeholder={isSaudi ? "5XXXXXXXX" : "رقم الجوال"}
                  className="flex-1 py-2 px-3 rounded-lg text-xs font-bold"
                  style={{ background: T.surfaceAlt, color: T.ink, border: `1px solid ${T.surfaceAlt}` }}
                />
              </div>
              <p className="text-[10px] mb-3" style={{ color: T.muted }}>
                {isSaudi
                  ? "تسع خانات تبدأ بـ5، بلا الصفر وبلا مفتاح الدولة."
                  : "الرقم بلا صفر بادئ وبلا مفتاح الدولة."}
              </p>

              {saveErr && (
                <p className="text-[11px] mb-2" style={{ color: T.crisis }}>{saveErr}</p>
              )}

              <div className="flex gap-2">
                <button onClick={saveEdit} disabled={saving} className="flex-1 py-2 rounded-lg text-xs font-bold disabled:opacity-60" style={{ background: T.accent, color: "#fff" }}>
                  {saving ? "جارٍ الحفظ…" : "حفظ"}
                </button>
                <button onClick={() => { resetEdit(); setEditing(false); setSaveErr(""); }} disabled={saving} className="px-4 py-2 rounded-lg text-xs font-bold" style={{ background: T.surfaceAlt, color: T.muted }}>إلغاء</button>
              </div>
            </div>
          )}
        </div>

        {/* KANAF-ORD-0022 أ-3: المساعدة العاجلة في أعلى الملف الشخصي، بنصّها — إضافة إلى زرّ الهيدر لا بديل عنه.
            وجهتها وجهته نفسها: تُغلق الملف وتفتح لوحة الأزمة (اللوحتان في الطبقة نفسها). */}
        {onOpenCrisis && (
          <button
            onClick={onOpenCrisis}
            data-testid="profile-crisis"
            className="w-full flex items-center justify-between px-4 rounded-2xl min-h-[52px]"
            style={{ background: T.crisisSoft }}
          >
            <span className="flex items-center gap-2 text-sm font-bold" style={{ color: T.crisis }}>
              <AlertTriangle size={18} color={T.crisis} /> أحتاج مساعدة عاجلة
            </span>
            <ChevronLeft size={16} color={T.crisis} />
          </button>
        )}

        {/* Subscription — وضع المتجر: لا يُرسم لغير المشترك (B3)، ويبقى للمشترك للقراءة والإنهاء (B4). */}
        {!(STORE_MODE && !subscription) && (
        <div data-testid="profile-subscription" className="rounded-2xl p-5" style={{ background: T.surface }}>
          <div className="flex items-center gap-2 mb-3">
            <Crown size={16} color={T.primary} />
            <span className="text-sm font-bold" style={{ color: T.ink }}>الاشتراك</span>
          </div>
          {subscription ? (
            <div>
              <div className="flex items-center justify-between p-3 rounded-xl mb-3" style={{ background: T.surfaceAlt }}>
                <div>
                  <div className="text-sm font-bold" style={{ color: T.ink }}>{subscription.label}</div>
                  <div className="text-[11px] mt-0.5" style={{ color: T.muted }}>
                    {STORE_MODE ? "بدأ في" : "اشتركت بتاريخ"} {new Date(subscription.startedAt).toLocaleDateString("ar-SA-u-ca-gregory-nu-latn")}
                  </div>
                  {subscription.renewalDate && (
                    <div className="text-[11px] mt-0.5" style={{ color: T.muted }}>
                      {subscription.cancelAtPeriodEnd ? "ينتهي في" : STORE_MODE ? "ساري حتى" : renewsAutomatically ? "يتجدد في" : "ينتهي في"}{" "}
                      {new Date(subscription.renewalDate).toLocaleDateString("ar-SA-u-ca-gregory-nu-latn")}
                    </div>
                  )}
                  {subscription.price && !STORE_MODE && (
                    <div className="text-[11px] mt-0.5" style={{ color: T.muted }}>
                      {Number(subscription.price).toFixed(2)} {subscription.currency === "SAR" ? "ريال" : subscription.currency}
                    </div>
                  )}
                </div>
                <span className="text-[10px] font-bold px-2 py-1 rounded-full whitespace-nowrap"
                  style={{ background: subscription.status === "past_due" ? T.crisisSoft : T.accentSoft,
                           color: subscription.status === "past_due" ? T.crisis : T.primaryDark }}>
                  {subscription.status === "canceling" ? "ينتهي بنهاية المدة"
                    : subscription.status === "past_due" ? "تعثّر سداد"
                    : subscription.status === "trialing" ? "تجربة" : "نشط"}
                </span>
              </div>
              {!STORE_MODE && (
                <button onClick={onManageSubscription} className="w-full py-2.5 rounded-lg text-xs font-bold" style={{ background: T.surfaceAlt, color: T.primary }}>
                  تغيير الباقة
                </button>
              )}
              {/* KANAF-ORD-0038 §5-2: التجديد التلقائي — حالته وبطاقته وإيقافه والعودة إليه.
                  منفصل عن «إنهاء الاشتراك بنهاية المدة» أدناه: الإيقاف يُلغي موافقة الخصم التلقائي ويُبقي
                  الاشتراك كما هو، والإنهاء يُنهي الاشتراك نفسه بنهاية مدته. */}
              {!STORE_MODE && autorenew && autorenew.available && (
                <AutorenewPanel
                  autorenew={autorenew} subscription={subscription} busy={subBusy}
                  confirming={confirmingStopRenewal} setConfirming={setConfirmingStopRenewal}
                  onStop={async () => {
                    setSubBusy(true); const r = await onStopAutorenew(); setSubBusy(false); setConfirmingStopRenewal(false);
                    setSubMsg(r?.ok ? "تم. أوقفنا التجديد التلقائي، واشتراكك مستمر لين نهاية مدته." : r?.offline ? "ما قدرنا نتصل — تأكد من اتصالك." : "ما قدرنا ننفّذ الطلب الحين.");
                  }}
                  onStart={async () => {
                    setSubBusy(true); const r = await onStartAutorenew(); setSubBusy(false);
                    setSubMsg(r?.ok ? "تم. فعّلنا التجديد التلقائي." : r?.offline ? "ما قدرنا نتصل — تأكد من اتصالك."
                      : r?.error === "consent_terms_changed" || r?.error === "consent_version_outdated" ? "تغيّرت شروط التجديد قبل التأكيد — راجع النص المحدَّث وأكّد من جديد." : "ما قدرنا ننفّذ الطلب الحين.");
                  }}
                />
              )}
              {/* إنهاء الاشتراك وإعادة تفعيله — KANAF-ORD-0001 R15-10.
                  الإنهاء لا يسترد مبلغاً: يعني أن الاشتراك يتوقف بنهاية المدة المدفوعة ويظل العضو مستفيداً حتى
                  ذلك اليوم، ولا يُجدَّد بعده ولو كان التجديد التلقائي مفعّلاً (الخادم لا يجدّد اشتراكاً «ينتهي بنهاية المدة»). */}
              {onCancelSubscription && subscription.status !== "canceling" && !confirmingCancel && (
                <button onClick={() => { setConfirmingCancel(true); setSubMsg(""); }} className="w-full py-2 mt-2 rounded-lg text-[11px] font-bold" style={{ background: "transparent", color: T.muted }}>
                  إنهاء الاشتراك بنهاية المدة
                </button>
              )}
              {confirmingCancel && (
                <div className="mt-2 p-3 rounded-xl" style={{ background: T.surfaceAlt }}>
                  <p className="text-[11px] leading-6 mb-2" style={{ color: T.ink }}>
                    {STORE_MODE ? "" : "هذا غير «إيقاف التجديد التلقائي». "}
                    الإنهاء يعني إن اشتراكك يتوقف بنهاية المدة المدفوعة
                    {subscription.renewalDate ? ` (${new Date(subscription.renewalDate).toLocaleDateString("ar-SA-u-ca-gregory-nu-latn")})` : ""}
                    وتظل تستفيد منه لين ذاك اليوم، وما يتجدّد ولا يُخصم شي بعده. الإنهاء ما يرجّع مبلغ مدفوع، وتقدر تتراجع عنه قبل نهاية المدة.
                  </p>
                  <div className="flex gap-2">
                    <button disabled={subBusy} onClick={async () => {
                      setSubBusy(true); const r = await onCancelSubscription(); setSubBusy(false);
                      setConfirmingCancel(false);
                      setSubMsg(r?.ok ? "تم. اشتراكك يتوقف بنهاية المدة." : r?.offline ? "ما قدرنا نتصل — تأكد من اتصالك." : "ما قدرنا ننفّذ الطلب الحين.");
                    }} className="flex-1 py-2 rounded-lg text-[11px] font-bold" style={{ background: T.crisisSoft, color: T.crisis }}>
                      {subBusy ? "جارٍ..." : "تأكيد الإنهاء"}
                    </button>
                    <button onClick={() => setConfirmingCancel(false)} className="px-3 py-2 rounded-lg text-[11px] font-bold" style={{ background: T.surface, color: T.muted }}>تراجع</button>
                  </div>
                </div>
              )}
              {onReactivateSubscription && subscription.status === "canceling" && (
                <button disabled={subBusy} onClick={async () => {
                  setSubBusy(true); const r = await onReactivateSubscription(); setSubBusy(false);
                  setSubMsg(r?.ok ? "تم. اشتراكك مستمر لين نهاية مدته." : r?.offline ? "ما قدرنا نتصل — تأكد من اتصالك." : "ما قدرنا ننفّذ الطلب الحين.");
                }} className="w-full py-2 mt-2 rounded-lg text-[11px] font-bold" style={{ background: T.accentSoft, color: T.primaryDark }}>
                  {subBusy ? "جارٍ..." : "التراجع عن الإنهاء"}
                </button>
              )}
              {subMsg && <p className="text-[11px] mt-2 text-center" style={{ color: T.muted }}>{subMsg}</p>}
            </div>
          ) : (
            <div>
              <p className="text-xs leading-6 mb-3" style={{ color: T.muted }}>ما عندك اشتراك نشط حالياً.</p>
              <button onClick={onManageSubscription} className="w-full py-2.5 rounded-lg text-xs font-bold md:min-h-[44px]" style={{ background: T.accent, color: "#fff" }}>
                اشترك الآن
              </button>
            </div>
          )}
        </div>
        )}

        {/* Billing / invoices — وضع المتجر: لا تُجلب ولا تُرسم (A9). */}
        {!STORE_MODE && (
        <div data-testid="invoices" className="rounded-2xl p-5" style={{ background: T.surface }}>
          <div className="flex items-center gap-2 mb-3">
            <Receipt size={16} color={T.primary} />
            <span className="text-sm font-bold" style={{ color: T.ink }}>الفواتير</span>
          </div>
          {invoices && invoices.length > 0 ? (
            <div className="space-y-2">
              {invoices.slice().reverse().map((inv) => (
                <div key={inv.id} className="flex items-center justify-between p-3 rounded-xl" style={{ background: T.surfaceAlt }}>
                  <div className="min-w-0">
                    <div className="text-xs font-bold" style={{ color: T.ink }}>{inv.plan}</div>
                    <div className="text-[11px] mt-0.5" style={{ color: T.muted }}>{inv.date}</div>
                    {inv.number && (
                      <div className="text-[10px] mt-0.5" style={{ color: T.muted }}>{inv.number}</div>
                    )}
                  </div>
                  <div className="text-left shrink-0 mr-2">
                    <div className="text-xs font-bold" style={{ color: T.primary }}>
                      {Number(inv.amount).toFixed(2)} {inv.currency === "SAR" || !inv.currency ? "ريال" : inv.currency}
                    </div>
                    <div className="text-[10px] mt-0.5" style={{ color: T.muted }}>{inv.status}</div>
                    {inv.hasPdf && onDownloadInvoice && (
                      <button
                        onClick={async () => {
                          setDownloading(inv.id);
                          const r = await onDownloadInvoice(inv.id, inv.number);
                          setDownloading(null);
                          if (!r.ok) setInvoiceErr("تعذّر فتح الفاتورة. حاول مرة ثانية.");
                        }}
                        disabled={downloading === inv.id}
                        className="text-[10px] font-bold mt-1 underline"
                        style={{ color: T.primary }}
                      >
                        {downloading === inv.id ? "جارٍ التحميل..." : "تحميل الفاتورة الضريبية"}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs leading-6" style={{ color: T.muted }}>ما فيه فواتير بعد.</p>
          )}
          {invoiceErr && <p className="text-[11px] mt-2" style={{ color: T.crisis }}>{invoiceErr}</p>}
        </div>
        )}

        {/* PIN lock */}
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <div className="flex items-center gap-2 mb-3">
            <KeyRound size={16} color={T.primary} />
            <span className="text-sm font-bold" style={{ color: T.ink }}>قفل الخصوصية برمز</span>
          </div>
          {pinEnabled ? (
            <div className="flex items-center justify-between">
              <span className="text-xs" style={{ color: T.muted }}>مفعّل حالياً</span>
              <button onClick={onDisablePin} className="text-xs font-bold px-3 py-1.5 rounded-lg md:min-h-[44px]" style={{ background: T.crisisSoft, color: T.crisis }}>تعطيل</button>
            </div>
          ) : (
            <div className="flex gap-2">
              <input
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                placeholder="4 أرقام"
                inputMode="numeric"
                aria-label="رمز من 4 أرقام"
                className="flex-1 min-w-0 text-sm p-2.5 rounded-lg outline-none text-center tracking-widest md:min-h-[44px]"
                style={{ background: T.surfaceAlt, color: T.ink }}
              />
              <button
                onClick={() => { if (newPin.length === 4) { onSetPin(newPin); setNewPin(""); } }}
                disabled={newPin.length !== 4}
                className="px-4 rounded-lg text-xs font-bold md:min-h-[44px]"
                style={{ background: T.accent, color: "#fff" }}
              >
                تفعيل
              </button>
            </div>
          )}
          <p className="text-[11px] mt-2" style={{ color: T.muted }}>يطلب التطبيق الرمز كل مرة تفتحه على هذا الجهاز. يحميك ممن يمسك جهازك، وما يشفّر بياناتك. لو نسيته سجّل خروجك وادخل من جديد.</p>
        </div>

        {/* Daily reminder */}
        <div className="rounded-2xl p-5 flex items-center justify-between" style={{ background: T.surface }}>
          <div className="flex items-center gap-2">
            <Bell size={16} color={T.primary} />
            <span className="text-sm font-bold" style={{ color: T.ink }}>تذكير التسجيل اليومي</span>
          </div>
          <button
            onClick={onToggleReminders}
            className="w-11 h-6 rounded-full relative transition md:before:content-[''] md:before:absolute md:before:-inset-y-2.5 md:before:inset-x-0"
            style={{ background: remindersOn ? T.primary : T.surfaceAlt }}
          >
            <span className="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all" style={{ right: remindersOn ? 2 : 26 }} />
          </button>
        </div>
        {/* ------------------------------------------------------------
            ⚠️ كان تحت هذا الزر: «ملاحظة: هذا تذكير محلي يعمل بس أثناء
            فتح الصفحة في هذا العرض التجريبي». والحقيقة كانت أقسى من
            الملاحظة: الزر يقلب حالة React ولا شيء غير ذلك — عمود
            users.reminders_on موجود منذ اليوم الأول ولم يكن يصله من
            هذا الزر شيء إطلاقاً.

            الآن التفضيل يُحفظ في القاعدة، والإرسال حقيقي عبر صندوق
            الإشعارات داخل التطبيق وWeb Push. والنص أدناه يقول حدّه
            بصدق بدل أن يَعِد بما لا نضمنه: وصول إشعار الجهاز يعتمد
            على إذن المتصفح وعلى إبقاء التطبيق مضافاً للشاشة الرئيسية
            في iOS.
            ------------------------------------------------------------ */}
        {remindersOn && (
          <p className="text-[11px] -mt-2 px-1 leading-5" style={{ color: T.muted }}>
            {/* بلا وقت معروف بعد (قبل رد الخادم) لا نعرض "20:00": الخادم يطبّق
                الوقت الافتراضي الذي يضبطه المالك (daily_reminder_time، R15-19). */}
            {reminderInfo?.localTime
              ? <>يوصلك تذكير كل يوم الساعة {reminderInfo.localTime} بتوقيتك، إذا ما سجّلت يومك.</>
              : <>يوصلك تذكير يومي في الوقت الافتراضي بتوقيتك، إذا ما سجّلت يومك.</>}
            ويظهر في صندوق الإشعارات داخل التطبيق دائماً؛ وإشعار الجهاز يحتاج إذن المتصفح.
          </p>
        )}

        {/* Policy, delete, logout */}
        <div className="rounded-2xl p-5 space-y-2" style={{ background: T.surface }}>
          <button onClick={() => setShowPolicy("privacy")} className="w-full flex items-center justify-between p-3 rounded-xl" style={{ background: T.surfaceAlt }}>
            <span className="text-sm" style={{ color: T.ink }}>سياسة الخصوصية</span>
            <ChevronLeft size={16} color={T.muted} />
          </button>
          {/* KANAF-ORD-0023 ملحق §2.4: «شروط الاستخدام» كانت غائبة هنا — بجوار «سياسة الخصوصية». */}
          <button onClick={() => setShowPolicy("terms")} className="w-full flex items-center justify-between p-3 rounded-xl" style={{ background: T.surfaceAlt }}>
            <span className="text-sm" style={{ color: T.ink }}>شروط الاستخدام</span>
            <ChevronLeft size={16} color={T.muted} />
          </button>
          {/* تنزيل نسخة من بياناتي — KANAF-ORD-0001 R15-03 */}
          {onExportData && (exportOpen ? (
            <div className="p-3 rounded-xl" style={{ background: T.surfaceAlt }}>
              <p className="text-xs leading-6 mb-2" style={{ color: T.ink }}>
                ننزّل لك ملف فيه بياناتك اللي عندنا (حسابك، تسجيلاتك، استبياناتك، رحلاتك ودفاترك، خططك، خطة الأمان، اشتراكك وفواتيرك).
                الملف فيه كتاباتك الخاصة، فاحفظه بمكان آمن. للتأكيد اكتب كلمة المرور.
              </p>
              <input type="password" autoComplete="current-password" value={exportPassword} onChange={(e) => setExportPassword(e.target.value)} placeholder="كلمة المرور" className="w-full text-sm p-2.5 rounded-lg outline-none mb-2" style={{ background: T.surface, color: T.ink }} />
              <div className="flex gap-2">
                <button disabled={exportBusy || !exportPassword} onClick={async () => {
                  setExportBusy(true); setExportMsg("");
                  const r = await onExportData(exportPassword);
                  setExportBusy(false);
                  if (r?.ok) { setExportPassword(""); setExportOpen(false); setExportMsg("تم تنزيل الملف."); return; }
                  setExportMsg(r?.error === "invalid_password" ? "كلمة المرور غير صحيحة."
                    : r?.error === "too_many_attempts" ? "محاولات كثيرة. جرّب بعد ساعة."
                    : r?.offline ? "ما قدرنا نتصل — تأكد من اتصالك." : "ما قدرنا نجهّز الملف الحين.");
                }} className="flex-1 py-2.5 rounded-lg text-xs font-bold" style={{ background: T.accent, color: "#fff" }}>{exportBusy ? "جارٍ التجهيز..." : "تنزيل"}</button>
                <button onClick={() => { setExportOpen(false); setExportPassword(""); }} className="px-4 py-2.5 rounded-lg text-xs font-bold" style={{ background: T.surface, color: T.muted }}>إلغاء</button>
              </div>
            </div>
          ) : (
            <button onClick={() => { setExportOpen(true); setExportMsg(""); }} className="w-full flex items-center justify-between p-3 rounded-xl" style={{ background: T.surfaceAlt }}>
              <span className="text-sm" style={{ color: T.ink }}>تنزيل نسخة من بياناتي</span>
              <ChevronLeft size={16} color={T.muted} />
            </button>
          ))}
          {exportMsg && <p className="text-[11px] text-center" style={{ color: T.muted }}>{exportMsg}</p>}
          {/* طلب حذف الحساب — KANAF-ORD-0001 R15-02.
              كان الزر يمسح المتصفح وحده والنص يَعِد بمسح كل شيء «فوراً بدون
              رجعة» والبيانات باقية في الخادم. الآن الطلب يمر بالخادم: الحساب
              يُقفل فوراً وتُلغى جلساته على كل الأجهزة. والنص لا يَعِد بأكثر
              مما يُنفَّذ: الحذف النهائي مرهون بسياسة الحذف والاحتفاظ. */}
          {confirmingDelete ? (
            <div className="p-3 rounded-xl" style={{ background: T.crisisSoft }}>
              <p className="text-xs leading-6 mb-2" style={{ color: T.crisis }}>
                طلب حذف الحساب: حسابك يُقفل فوراً وتطلع منه على كل الأجهزة، وتوقف التذكيرات والإشعارات، وما أحد يقدر يدخل له بعدها.
                وحذف بياناتك نهائياً من قاعدة البيانات يتم بعدها حسب سياسة الحذف والاحتفاظ، والطلب مسجّل عندنا.
                الفواتير والمدفوعات سجلات مالية قد نحتفظ فيها، والحذف ما يرجّع مبلغ اشتراك مدفوع.
              </p>
              {/* KANAF-ORD-0002 CONS-03: ما يحدث للمدة المدفوعة الباقية يُقال صراحة (السلوك نفسه لم يتغير —
                  القفل فوري؛ وأي تغيير فيه قرار D-01). */}
              {subscription?.currentPeriodEnd && new Date(subscription.currentPeriodEnd).getTime() > Date.now() && (
                <p data-testid="delete-paid-period" className="text-xs leading-6 mb-2 font-bold" style={{ color: T.crisis }}>
                  اشتراكك ساري حتى {new Date(subscription.currentPeriodEnd).toLocaleDateString("ar-SA-u-ca-gregory-nu-latn")}. بحذف الحساب يتوقف وصولك فوراً وتفقد المدة الباقية، ولا يُسترد مبلغها.
                </p>
              )}
              <p className="text-xs leading-6 mb-2" style={{ color: T.crisis }}>للتأكيد اكتب كلمة المرور:</p>
              <input type="password" autoComplete="current-password" value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} placeholder="كلمة المرور" className="w-full text-sm p-2.5 rounded-lg outline-none mb-2" style={{ background: T.surface, color: T.ink }} />
              {deleteErr && <p className="text-[11px] mb-2" style={{ color: T.crisis }}>{deleteErr}</p>}
              <div className="flex gap-2">
                <button disabled={deleteBusy || !deletePassword} onClick={async () => {
                  setDeleteBusy(true); setDeleteErr("");
                  const r = await onDeleteAccount(deletePassword);
                  setDeleteBusy(false);
                  if (r?.ok) return;
                  setDeleteErr(r?.error === "invalid_password" ? "كلمة المرور غير صحيحة."
                    : r?.error === "too_many_attempts" ? "محاولات كثيرة. جرّب بعد ربع ساعة."
                    : r?.offline ? "ما قدرنا نتصل — تأكد من اتصالك. حسابك ما زال كما هو."
                    : "ما قدرنا ننفّذ الطلب الحين. حسابك ما زال كما هو.");
                }} className="flex-1 py-2.5 rounded-lg text-xs font-bold" style={{ background: T.crisis, color: "#fff" }}>{deleteBusy ? "جارٍ..." : "تأكيد طلب الحذف"}</button>
                <button onClick={() => { setConfirmingDelete(false); setDeletePassword(""); setDeleteErr(""); }} className="px-4 py-2.5 rounded-lg text-xs font-bold" style={{ background: T.surfaceAlt, color: T.muted }}>تراجع</button>
              </div>
            </div>
          ) : (
            <button onClick={() => setConfirmingDelete(true)} className="w-full flex items-center justify-between p-3 rounded-xl" style={{ background: T.crisisSoft }}>
              <span className="text-sm" style={{ color: T.crisis }}>حذف الحساب</span>
              <Trash2 size={16} color={T.crisis} />
            </button>
          )}
        </div>

        <button onClick={onLogout} className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold" style={{ background: T.surfaceAlt, color: T.muted }}>
          <LogOut size={15} /> تسجيل الخروج
        </button>
      </div>
    </div>
  );
}


/* مسار الأمان لا يُحجب (KANAF-ORD-0003 N-01): شاشة القفل تحل محل التطبيق كله، فكان من فعّل الرمز
   لا يصل لوحة الأزمة إلا بعد فتح القفل. الزر هنا يفتح لوحة الأزمة نفسها **بالمحتوى العام وحده**:
   أرقام الطوارئ العامة وروابط الاتصال. لا خطة أمان ولا دائرة دعم ولا تنقّل إلى أي شاشة (لا تُمرَّر
   تلك الخصائص)، ولا جلب جديد لأي بيانات حساب. الإغلاق يعيد إلى القفل. إشارة الأزمة المجهولة تُرسل
   بلا انتظار عبر onCrisisSignal (المصدر manual_button من القائمة القائمة؛ مصدر جديد قرار D-21)،
   وفشلها لا يؤخر فتح اللوحة ولا يمنعه. */
/* قفل الخصوصية — KANAF-ORD-0053. كان الرمز في ذاكرة الصفحة وحدها فيزول بتحديثها، ونصّه يقول «قفل تجريبي».
   الآن: تجزئة مملّحة (PBKDF2) في هذا المتصفّح وحده، والتطبيق يُفتح مقفلاً حتى يُكتب الرمز. لا يصل الرمز
   الخادم. هو ستار لمن يمسك جهازك مفتوحاً، لا تشفير للبيانات — والنصّ تحت الحقل يقول ذلك. */
const PIN_KEY = "tanfs.pin.v1";
const PIN_ROUNDS = 150000;
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
async function pinHash(pin, salt) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(salt), iterations: PIN_ROUNDS }, key, 256));
}
function readPin() {
  try { const v = JSON.parse(localStorage.getItem(PIN_KEY)); return v && v.salt && v.hash ? v : null; } catch { return null; }
}
function clearPin() { try { localStorage.removeItem(PIN_KEY); } catch { /* تخزين محجوب: لا شيء محفوظ أصلاً */ } }
/** يحفظ الرمز ويعيد السجل، أو null إن منع المتصفّح التخزين — فلا نقول «مفعّل» وهو سيزول. */
async function savePin(pin) {
  try {
    const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
    const rec = { salt, hash: await pinHash(pin, salt) };
    localStorage.setItem(PIN_KEY, JSON.stringify(rec));
    return readPin();
  } catch { return null; }
}

function PinLockScreen({ pin, onUnlock, onForgot, onCrisisSignal }) {
  const T = useT();
  const [entry, setEntry] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const wrong = useRef(0);
  const [waitUntil, setWaitUntil] = useState(0);
  const [forgot, setForgot] = useState(false);
  const [crisis, setCrisis] = useState(false);
  const openCrisis = () => {
    setCrisis(true);
    try { onCrisisSignal && onCrisisSignal(); } catch {}
  };

  const submit = async () => {
    if (busy || entry.length !== 4) return;
    if (Date.now() < waitUntil) { setErr("محاولات كثيرة. انتظر نصف دقيقة ثم حاول."); return; }
    setBusy(true);
    let ok = false;
    try { ok = (await pinHash(entry, pin.salt)) === pin.hash; } catch { ok = false; }
    setBusy(false);
    if (ok) { onUnlock(); return; }
    wrong.current += 1; setEntry("");
    if (wrong.current % 5 === 0) { setWaitUntil(Date.now() + 30000); setErr("محاولات كثيرة. انتظر نصف دقيقة ثم حاول."); }
    else setErr("الرمز غير صحيح.");
  };

  return (
    <div dir="rtl" style={{ fontFamily: FONT, background: T.bg, minHeight: "100vh" }} className="flex flex-col items-center justify-center p-4">
      <KeyRound size={28} color={T.primary} className="mb-3" />
      <p className="text-sm mb-4" style={{ color: T.ink }}>أدخل رمز الخصوصية</p>
      <input
        value={entry}
        onChange={(e) => { setErr(""); setEntry(e.target.value.replace(/\D/g, "").slice(0, 4)); }}
        inputMode="numeric"
        aria-label="رمز الخصوصية"
        onKeyDown={(e) => e.key === "Enter" && submit()}
        type="password"
        className="w-32 text-center text-2xl p-3 rounded-xl outline-none tracking-widest"
        style={{ background: T.surfaceAlt, color: T.ink, border: err ? `2px solid ${T.crisis}` : "none" }}
        autoFocus
      />
      <button onClick={submit} className="mt-4 px-6 py-2 rounded-xl text-sm font-bold" style={{ background: T.accent, color: "#fff" }}>فتح</button>
      <p role="alert" className="text-xs mt-3" style={{ color: T.crisis, minHeight: 18 }}>{err}</p>
      {forgot ? (
        <div className="mt-2 text-center" style={{ maxWidth: 300 }}>
          <p className="text-xs leading-6 mb-2" style={{ color: T.muted }}>سجّل خروجك ثم ادخل ببريدك وكلمة مرورك، ويزول الرمز. بياناتك محفوظة في حسابك.</p>
          <button onClick={onForgot} className="px-4 py-2 rounded-xl text-xs font-bold" style={{ background: T.surfaceAlt, color: T.ink }}>تسجيل الخروج وإزالة الرمز</button>
        </div>
      ) : (
        <button onClick={() => setForgot(true)} className="mt-1 text-xs underline" style={{ color: T.muted, minHeight: 32 }}>نسيت الرمز؟</button>
      )}
      <button
        onClick={openCrisis}
        data-testid="pin-crisis-open"
        className="mt-10 flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold"
        style={{ background: T.crisisSoft, color: T.crisis, border: `1px solid ${T.crisis}` }}
      >
        <ShieldAlert size={16} /> أحتاج مساعدة عاجلة
      </button>
      {crisis && <CrisisPanel onClose={() => setCrisis(false)} safetyPlan={null} supportCircle={null} />}
    </div>
  );
}

/* ---------------------------------------------------------
   Contact us — حسابات التواصل من إعدادات الخادم، ونموذج يرسل
   POST /api/contact فيُكتب صفّاً في contact_messages تقرؤه شاشة
   «الرسائل» في اللوحة. (كان مكتوباً هنا «demo submission, no
   backend wired yet» — وهو ما جعل العطب يمرّ: التعليق كان صادقاً
   يوم كُتب، ولم يُراجَع يوم بُني الخادم.)
--------------------------------------------------------- */
/* ============================================================
   زر واتساب العائم.

   ------------------------------------------------------------
   الموضع — القيد الحقيقي في هذا المكوّن
   ------------------------------------------------------------
   التنقّل السفلي مثبَّت على bottom-0 بارتفاع ~68 بكسل، وتحته على
   أجهزة iOS شريط الإيماءة. فالزر يجلس فوقهما معاً:

     bottom = ارتفاع التنقّل + safe-area-inset-bottom + هامش

   وبدون env(safe-area-inset-bottom) يقع الزر تحت شريط الإيماءة
   على آيفون فلا يُضغط أصلاً. والحاوية بعرض max-w-md موسّطة، فالزر
   يُحسب بالنسبة إليها لا إلى نافذة المتصفّح — وإلا هرب إلى حافة
   الشاشة على سطح المكتب.

   ------------------------------------------------------------
   ومتى لا يظهر
   ------------------------------------------------------------
   حين يطفئه المسؤول، **وحين لا يكون هناك رقم**. والخادم يفرض
   الشرطين معاً ويرسل enabled واحدة، فلا تجتهد الواجهة.

   ولا يظهر فوق لوحة الأزمة ولا فوق الشاشات الملء: تلك تُرسم في
   z-50 وهذا في z-30، ولا يزاحم زر إجراء في أي شاشة لأنه في
   الزاوية اليمنى (justify-start = بداية السطر في صفحة dir=rtl؛ قيس فعلياً
   في Chromium بعرض 390 و1280 — e2e/e2e-b10-whatsapp-side.mjs، KANAF-ORD-0002 B-10)
   والأزرار الأساسية عريضة أسفل المحتوى لا معلّقة.
   ============================================================ */
function FloatingWhatsApp({ info }) {
  const T = useT();
  if (!info?.enabled || !info?.url) return null;
  return (
    <div
      className="fixed left-0 right-0 max-w-md mx-auto pointer-events-none z-30 md:max-w-3xl lg:max-w-4xl xl:max-w-5xl"
      style={{ bottom: "calc(68px + env(safe-area-inset-bottom, 0px) + 12px)" }}
    >
      <div className="flex justify-start px-4 md:px-8">
        <a
          href={info.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="تواصل معنا على واتساب"
          className="pointer-events-auto flex items-center gap-2 rounded-full shadow-lg"
          style={{
            background: T.surface,
            border: `1px solid ${T.surfaceAlt}`,
            padding: "10px 14px",
            /* 44 بكسل الحد الأدنى لمساحة اللمس المريحة. */
            minHeight: 44,
          }}
        >
          <WhatsAppLogo size={20} />
          <span className="text-xs font-bold" style={{ color: T.ink }}>تواصل معنا</span>
        </a>
      </div>
    </div>
  );
}

function ContactScreen({ onSubmitMessage, supportInfo }) {
  const T = useT();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  /* ------------------------------------------------------------
     الحسابان من الخادم لا من الكود.

     ⚠️ كانا مكتوبَين هنا بالاسم القديم للمشروع — @marsah_app و
     @marsah.app — قبل إعادة التسمية إلى كنف ثم تنفس. أي أن صفحة «تواصل
     معنا» كانت توجّه المستخدم إلى حسابات باسم لم يعد قائماً،
     وتغييرهما كان يحتاج بناءً ورفعاً يدوياً لكل حرف.

     صارا إعدادين في app_settings يعدّلهما المالك من اللوحة،
     والرابط يُبنى في الخادم من المعرّف بعد فحص محارفه — فلا يتحوّل
     إعداد إلى رابط لموقع آخر.

     وحتى تصل قيمة الخادم لا يُعرض شيء: عرض حساب قديم أسوأ من عدم
     عرض حساب.
     ------------------------------------------------------------ */
  const SOCIALS = [
    supportInfo?.social?.x && {
      label: "X", handle: supportInfo.social.x.handle, icon: XLogo,
      url: supportInfo.social.x.url, color: "#000000",
    },
    supportInfo?.social?.instagram && {
      label: "إنستقرام", handle: supportInfo.social.instagram.handle, icon: Instagram,
      url: supportInfo.social.instagram.url, color: "#E1306C",
    },
  ].filter(Boolean);

  /* ------------------------------------------------------------
     🔴 العطب الذي كان هنا — زر يقول «تم الإرسال» ولا يُرسل شيئاً
     ------------------------------------------------------------
     كانت هذه الدالة تضيف الرسالة إلى مصفوفة في ذاكرة المتصفح
     (setContactMessages) ثم تعرض «تم الإرسال ✓» فوراً. والمسار
     POST /api/contact موجود وسليم منذ المرحلة 4 ويكتب صفاً في
     contact_messages تقرؤه شاشة «الرسائل» في اللوحة — لكن أحداً
     لم يكن يناديه. فالمستخدم يكتب شكواه ويُطمأن، والدعم لا يرى
     حرفاً منها أبداً.

     وهذا أخطر من زر معطّل: المعطّل يدفع المستخدم لطريقة أخرى،
     والكاذب يجعله ينتظر رداً لن يأتي.

     الآن: لا تظهر «تم الإرسال» إلا بعد أن يؤكّد الخادم كتابة
     الصف. وأي فشل — شبكة أو خادم — يظهر نصاً صريحاً، والحقول
     تبقى معبّأة كما هي فلا يعيد المستخدم كتابة رسالته.
     ------------------------------------------------------------ */
  const submit = async () => {
    setErr("");
    if (!name.trim() || !email.includes("@") || !message.trim()) {
      setErr("تأكد من تعبئة الاسم والبريد والرسالة");
      return;
    }
    if (busy) return;
    setBusy(true);
    const r = await onSubmitMessage({
      name: name.trim(),
      email: email.trim(),
      message: message.trim(),
    });
    setBusy(false);
    if (!r || !r.ok) {
      setErr((r && r.message) || "تعذّر إرسال رسالتك. حاول مرة ثانية.");
      return;
    }
    setSent(true);
    setName(""); setEmail(""); setMessage("");
    setTimeout(() => setSent(false), 4000);
  };

  return (
    <div className="space-y-4">
      <Disclaimer />

      <div className="rounded-2xl p-5" style={{ background: T.surface }}>
        <h3 className="text-sm font-bold mb-3" style={{ color: T.ink }}>تابعنا</h3>
        <div className="grid grid-cols-2 gap-3">
          {SOCIALS.map((s) => {
            const Icon = s.icon;
            return (
              <a
                key={s.label}
                href={s.url}
                target="_blank"
                rel="noreferrer"
                className="flex flex-col items-center gap-2 p-4 rounded-xl"
                style={{ background: T.surfaceAlt }}
              >
                <Icon size={22} color={s.color} />
                <div className="text-xs font-bold" style={{ color: T.ink }}>{s.label}</div>
                <div className="text-[11px]" style={{ color: T.muted }}>{s.handle}</div>
              </a>
            );
          })}
        </div>
        {/* ⚠️ كان هنا: «الحسابات أعلاه أسماء افتراضية للعرض — استبدلها
            بروابط حساباتك الفعلية قبل النشر».

            وهو خامس نصّ كاذب في هذا الملف، وفاتني في الجولة الأولى:
            بحثت عن النصوص التي تدّعي ميزة غير مبنيّة، وهذا يفعل
            العكس — ينفي حقيقةً قائمة. والحسابان الآن يأتيان من
            app_settings ويعدّلهما المالك من اللوحة، فوصفهما
            بـ«افتراضية» يدفع المستخدم إلى تجاهل رابط صحيح.

            كشفه فحص المالك على الإنتاج، لا أي اختبار — وهذا بالضبط
            ما تنفع فيه الفتحة في متصفّح حقيقي. */}
      </div>

      <div className="rounded-2xl p-5" style={{ background: T.surface }}>
        <div className="flex items-center gap-2 mb-3">
          <MessageSquare size={16} color={T.primary} />
          <span className="text-sm font-bold" style={{ color: T.ink }}>تواصل معنا</span>
        </div>

        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="الاسم"
          className="w-full text-sm p-3 rounded-xl outline-none mb-2"
          style={{ background: T.surfaceAlt, color: T.ink }}
        />
        <input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="البريد الإلكتروني"
          type="email"
          className="w-full text-sm p-3 rounded-xl outline-none mb-2"
          style={{ background: T.surfaceAlt, color: T.ink }}
        />
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="رسالتك..."
          rows={4}
          className="w-full text-sm p-3 rounded-xl outline-none resize-none mb-3"
          style={{ background: T.surfaceAlt, color: T.ink }}
        />

        {err && <p className="text-xs mb-2" style={{ color: T.crisis }}>{err}</p>}

        <button
          onClick={submit}
          disabled={busy}
          className="w-full py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2"
          style={{ background: sent ? T.primary : T.accent, color: "#fff", opacity: busy ? 0.7 : 1 }}
        >
          {busy ? <Loader2 size={16} className="animate-spin" /> : sent ? <Check size={16} /> : <Send size={16} />}
          {busy ? "جارٍ الإرسال…" : sent ? "تم الإرسال ✓" : "إرسال الرسالة"}
        </button>

        {/* ⚠️ كان هنا: «رسالتك تصل الآن للوحة تحكم الإدارة داخل هذا
            العرض التجريبي (مخزّنة بالذاكرة، تختفي بإغلاق الصفحة)».
            ولم يعد صحيحاً منذ المرحلة 4: /api/contact يكتب صفاً في
            contact_messages، وللوحة شاشة «الرسائل» تقرؤه. ملاحظة
            تُقلّل من قيمة ميزة مبنيّة ليست أهون من ملاحظة تدّعي
            ميزة غير مبنيّة — كلتاهما تصف النظام بغير ما هو عليه. */}
        <p className="text-[11px] mt-3 leading-5" style={{ color: T.muted }}>
          رسالتك تُحفظ وتصل فريق تنفس.
          {supportInfo?.supportEmail ? ` وتقدر تراسلنا مباشرة على ${supportInfo.supportEmail}.` : ""}
          {supportInfo?.supportHours ? ` أوقات الرد: ${supportInfo.supportHours}.` : ""}
        </p>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------
   "More" menu — groups secondary screens
--------------------------------------------------------- */
function ToolsHubScreen({ onNavigate }) {
  const T = useT();
  const items = [
    { id: "cbt-tools", label: "أدوات تنفس", icon: RotateCcw, d: "تمارين عملية تختارها حسب حاجتك الآن" },
    { id: "notebooks", label: "دفاتر تنفس", icon: NotebookPen, d: "مساحات موجهة تساعدك تبدأ الكتابة" },
    { id: "journal", label: "اليوميات", icon: PenLine, d: "كتابة حرة وأنماط المحفزات" },
    { id: "breathe", label: "تمرين التنفس", icon: Wind, d: "4-7-8 تفاعلي" },
    { id: "screening", label: "الاستبيانات", icon: ClipboardList, d: "مقاييس فرز نفسي عند الحاجة" },
    { id: "library", label: "مكتبة تثقيفية", icon: BookOpen, d: "بطاقات قصيرة عن الأعراض الشائعة" },
  ];
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-extrabold" style={{ color: T.ink }}>الأدوات</h2>
        <p className="text-xs mt-1 leading-6" style={{ color: T.muted }}>اختر حسب اللي تحتاجه الحين.</p>
      </div>
      <div className="space-y-3 md:space-y-0 md:grid md:grid-cols-2 md:gap-3">
        {items.map((it) => {
          const Icon = it.icon;
          return (
            <button key={it.id} onClick={() => onNavigate(it.id)} className="w-full flex items-center justify-between p-4 rounded-2xl" style={{ background: T.surface }}>
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl" style={{ background: T.surfaceAlt }}><Icon size={17} color={T.primary} /></div>
                <div className="text-right">
                  <div className="text-sm font-bold" style={{ color: T.ink }}>{it.label}</div>
                  <div className="text-[11px]" style={{ color: T.muted }}>{it.d}</div>
                </div>
              </div>
              <ChevronLeft size={16} color={T.muted} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

function AccountHubScreen({ onNavigate }) {
  const T = useT();
  const items = [
    { id: "between-sessions", label: "بين الجلسات", icon: ListChecks, d: "واجبات ونقاط للجلسة القادمة مع مختصك" },
    { id: "guide", label: "دليل الأخصائي والمشاركة", icon: Share2, d: "أسئلة تسألها + ملخص جاهز" },
    { id: "support-circle", label: "دائرة الدعم", icon: Users, d: "أشخاص موثوقين للتواصل السريع" },
    { id: "safety-plan", label: "خطة الأمان الشخصية", icon: MapPin, d: "علاماتك، ما يساعدك، ومكانك الآمن" },
    { id: "contact", label: "تواصل معنا", icon: MessageSquare, d: "إكس، إنستقرام، ونموذج تواصل" },
  ];
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-extrabold" style={{ color: T.ink }}>حسابي</h2>
        <p className="text-xs mt-1 leading-6" style={{ color: T.muted }}>الخصوصية، المختص، والدعم — كل شي يخص حسابك من مكان وحد.</p>
      </div>
      <div className="space-y-3 md:space-y-0 md:grid md:grid-cols-2 md:gap-3">
        {items.map((it) => {
          const Icon = it.icon;
          return (
            <button key={it.id} onClick={() => onNavigate(it.id)} className="w-full flex items-center justify-between p-4 rounded-2xl" style={{ background: T.surface }}>
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl" style={{ background: T.surfaceAlt }}><Icon size={17} color={T.primary} /></div>
                <div className="text-right">
                  <div className="text-sm font-bold" style={{ color: T.ink }}>{it.label}</div>
                  <div className="text-[11px]" style={{ color: T.muted }}>{it.d}</div>
                </div>
              </div>
              <ChevronLeft size={16} color={T.muted} />
            </button>
          );
        })}
      </div>
      <p data-testid="account-footer" className="text-[11px] text-center leading-5" style={{ color: T.muted }}>
        {STORE_MODE
          ? "حذف الحساب موجود بالملف الشخصي — اضغط أيقونة المستخدم بأعلى الشاشة."
          : "الاشتراك والفواتير وحذف الحساب موجودين بالملف الشخصي — اضغط أيقونة المستخدم بأعلى الشاشة."}
      </p>
    </div>
  );
}


/* ===========================================================
   «بوصلة تنفس» — Weekly Compass (Phase 1: core engine + data model)
   A rule-based (NOT free-text-LLM-generated) weekly insight
   system. Every insight must trace back to structured facts;
   see `sourceFacts` on each candidate below. The whole engine
   works with zero AI calls — a model may only polish wording
   later (Phase 3), never invent facts or causal claims.

   CONTENT REVIEW STATUS: needs_clinical_review — thresholds and
   wording below are original, conservative defaults; no licensed
   clinical reviewer is credited on this project.

   INFRA NOTE: same prototype limitation as «أدوات تنفس» — no
   real backend/database/RLS here. `weeklyCompassReports` lives in
   React state for the current session. The shape mirrors the
   spec's schema (status, schema_version, generator_version,
   report_payload, timestamps) so it maps to a real table without
   redesign.
=========================================================== */

const COMPASS_CONTENT_VERSION = "1.0.0";
const COMPASS_GENERATOR_VERSION = "1.0.0";
const COMPASS_CONTENT_REVIEW_STATUS = "needs_clinical_review";

// Central, reviewable operational thresholds — never scattered
// "magic numbers" in components, per spec section 6.
const COMPASS_CONFIG = {
  MIN_CHECKINS_INSUFFICIENT: 3,   // 0-3 -> insufficient, collecting state only
  MIN_CHECKINS_MINIMAL: 5,        // 4-5 -> conservative "ملاحظة أولية" summary
  // 6-7 -> descriptive within-week trends allowed
  MIN_OCCURRENCES_FOR_PATTERN: 2, // never declare a pattern from a single day
  BASELINE_MARGIN: 1,             // a day must be >=1pt above/below personal baseline to count as "better/harder"
  EMERGING_WEEKS: 2,              // same insightId qualifying in >=2 weeks -> "emerging"
  REPEATED_WEEKS: 3,              // same insightId qualifying in >=3 weeks -> "repeated"
  LOW_CONFIDENCE_THRESHOLD: 7,    // next-step confidence below this -> suggest shrinking
};

/* ---------- Week-cycle definition (reused from the weekly plan) ---------- */
// Per spec section 2.2: Compass must use the SAME week cycle as the
// weekly plan when one exists (activePlan.startedAt + CYCLE_MS), so a
// user never sees two different definitions of "this week". All
// timestamps here are plain JS Date arithmetic, which already resolves
// in the browser's local timezone — never forced to UTC.
function getCompassPeriod(activePlan, weekOffset = 0) {
  if (activePlan?.startedAt) {
    const start = activePlan.startedAt + weekOffset * CYCLE_MS;
    return { start, end: start + CYCLE_MS };
  }
  // Fallback when no plan exists yet: rolling 7 days ending at the next
  // local midnight, so "today" is always included.
  const nextMidnight = new Date();
  nextMidnight.setHours(24, 0, 0, 0);
  const end = nextMidnight.getTime() + weekOffset * CYCLE_MS;
  return { start: end - CYCLE_MS, end };
}

function compassPeriodKey(period) {
  return `${period.start}`; // stable id for a given week's period
}

/* ---------- 1. DataEligibility ---------- */
function getEligibleLogs(logs, period) {
  return logs.filter((l) => l.ts >= period.start && l.ts < period.end);
}

function getDataCompleteness(checkinCount) {
  if (checkinCount <= COMPASS_CONFIG.MIN_CHECKINS_INSUFFICIENT) return "insufficient";
  if (checkinCount <= COMPASS_CONFIG.MIN_CHECKINS_MINIMAL) return "minimal";
  return "full";
}

/* ---------- 2. WeeklyAggregator — every metric independent, always ---------- */
function aggregateMetric(periodLogs, key) {
  const vals = periodLogs.map((l) => l[key]).filter((v) => typeof v === "number");
  if (!vals.length) return null;
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
  return {
    avg: Math.round(avg * 10) / 10,
    min: Math.min(...vals),
    max: Math.max(...vals),
    count: vals.length,
    // Trend compares first vs last logged day in the period — a
    // descriptive within-week direction, never a "verdict".
    trend: vals.length >= 2 ? Math.round((vals[vals.length - 1] - vals[0]) * 10) / 10 : 0,
  };
}

function trendLabel(trend) {
  if (trend === null || trend === undefined) return "لا توجد بيانات كافية";
  if (Math.abs(trend) < 1) return "شبه ثابت خلال الأسبوع";
  return trend > 0 ? "اتجه للارتفاع خلال الأسبوع" : "اتجه للانخفاض خلال الأسبوع";
}

/* ---------- 3. PatternCandidates — tags/tools linked to better or harder days ---------- */
// Uses a personal baseline (this week's own average), never a
// cross-user comparison. Requires >= MIN_OCCURRENCES_FOR_PATTERN
// distinct days, per spec section 6.
function findTagPatterns(periodLogs, metricKey, direction) {
  if (periodLogs.length < COMPASS_CONFIG.MIN_CHECKINS_MINIMAL) return [];
  const stats = aggregateMetric(periodLogs, metricKey);
  if (!stats) return [];
  const baseline = stats.avg;
  const qualifies = (v) =>
    direction === "better" ? v >= baseline + COMPASS_CONFIG.BASELINE_MARGIN : v <= baseline - COMPASS_CONFIG.BASELINE_MARGIN;

  const tagDays = {}; // tag -> [{date, ts, value}]
  periodLogs.forEach((l) => {
    const v = l[metricKey];
    if (typeof v !== "number" || !qualifies(v)) return;
    (l.tags || []).forEach((tag) => {
      if (!tagDays[tag]) tagDays[tag] = [];
      tagDays[tag].push({ date: l.date, ts: l.ts, value: v });
    });
  });

  return Object.entries(tagDays)
    .filter(([, days]) => days.length >= COMPASS_CONFIG.MIN_OCCURRENCES_FOR_PATTERN)
    .map(([tag, days]) => ({
      kind: "tag_metric",
      tag,
      metric: metricKey,
      direction,
      days,
      sourceFacts: days.map((d) => ({ type: "daily_log", entityId: d.ts, date: d.date, metric: metricKey, value: d.value, tagId: tag })),
    }));
}

// Sleep/energy co-occurrence — an explicit example from the spec.
function findSleepEnergyCooccurrence(periodLogs, direction) {
  if (periodLogs.length < COMPASS_CONFIG.MIN_CHECKINS_MINIMAL) return null;
  const sleepStats = aggregateMetric(periodLogs, "sleep");
  const energyStats = aggregateMetric(periodLogs, "energy");
  if (!sleepStats || !energyStats) return null;
  const qualifies = (v, baseline) =>
    direction === "better" ? v >= baseline + COMPASS_CONFIG.BASELINE_MARGIN : v <= baseline - COMPASS_CONFIG.BASELINE_MARGIN;

  const days = periodLogs.filter(
    (l) => typeof l.sleep === "number" && typeof l.energy === "number" &&
      qualifies(l.sleep, sleepStats.avg) && qualifies(l.energy, energyStats.avg)
  );
  if (days.length < COMPASS_CONFIG.MIN_OCCURRENCES_FOR_PATTERN) return null;
  return {
    kind: "sleep_energy_cooccurrence",
    direction,
    days: days.map((d) => ({ date: d.date, ts: d.ts })),
    sourceFacts: days.flatMap((d) => [
      { type: "daily_log", entityId: d.ts, date: d.date, metric: "sleep", value: d.sleep },
      { type: "daily_log", entityId: d.ts, date: d.date, metric: "energy", value: d.energy },
    ]),
  };
}

// Tools/activities the user explicitly rated helpful — never inferred
// from mere completion (spec section 10).
function findHelpfulTools(cbtSessions, period) {
  return (cbtSessions || []).filter(
    (s) => s.status === "completed" && s.completedAt >= period.start && s.completedAt < period.end &&
      s.helpfulness !== null && s.helpfulness !== undefined && s.helpfulness >= 2 // "مفيد" or "مفيد جداً"
  );
}

/* ---------- Stable insight IDs (for cross-week level tracking) ---------- */
function candidateInsightId(c) {
  if (c.kind === "tag_metric") return `tag:${c.tag}:${c.metric}:${c.direction}`;
  if (c.kind === "sleep_energy_cooccurrence") return `sleep_energy:${c.direction}`;
  return `unknown:${c.kind}`;
}

/* ---------- 5. InsightRanker ---------- */
// Looks at prior reports (same user) to see how many *qualifying*
// weeks produced the same insightId, and assigns a level:
// descriptive (this week only) -> emerging (>=2 weeks) -> repeated (>=3 weeks).
// Never labeled "repeated pattern over time" on fewer than 3 qualifying weeks.
function levelForInsight(insightId, priorReports) {
  const qualifyingWeeks = (priorReports || []).filter(
    (r) => r.status !== "insufficient" && (r.reportPayload?.insightIds || []).includes(insightId)
  ).length + 1; // +1 for the current week itself
  if (qualifyingWeeks >= COMPASS_CONFIG.REPEATED_WEEKS) return "repeated";
  if (qualifyingWeeks >= COMPASS_CONFIG.EMERGING_WEEKS) return "emerging";
  return "descriptive";
}

// Insights the user explicitly told us don't reflect their experience
// must never resurface — silently, without arguing, without a
// "stronger worded" reappearance next week (spec section 5, card 4).
function rejectedInsightIds(feedbackHistory) {
  return new Set((feedbackHistory || []).filter((f) => f.reflection === "no").map((f) => f.insightId));
}

function rankCandidates(candidates, priorReports, feedbackHistory) {
  // Prefer more days of evidence, then prefer candidates with a longer
  // cross-week history (repeated > emerging > descriptive).
  const levelWeight = { repeated: 3, emerging: 2, descriptive: 1 };
  const rejected = rejectedInsightIds(feedbackHistory);
  return candidates
    .map((c) => {
      const insightId = candidateInsightId(c);
      const level = levelForInsight(insightId, priorReports);
      return { ...c, insightId, level };
    })
    .filter((c) => !rejected.has(c.insightId))
    .sort((a, b) => (levelWeight[b.level] - levelWeight[a.level]) || (b.days.length - a.days.length));
}

/* ---------- 6. CopyRenderer — reviewed templates only, no free generation ---------- */
const METRIC_LABELS_AR = { mood: "المزاج", sleep: "النوم", energy: "الطاقة" };
const LEVEL_PREFIX = { descriptive: "ظهر هذا الأسبوع", emerging: "بدأ يظهر", repeated: "تكرر في الأسابيع الأخيرة" };

function renderInsightCopy(candidate) {
  const prefix = LEVEL_PREFIX[candidate.level];
  if (candidate.kind === "tag_metric") {
    const metricLabel = METRIC_LABELS_AR[candidate.metric];
    const dirWord = candidate.direction === "better" ? "أعلى" : "أقل";
    return `${prefix}: وسم "${candidate.tag}" ظهر في ${candidate.days.length} من الأيام اللي كان فيها ${metricLabel} ${dirWord} من متوسط أسبوعك.`;
  }
  if (candidate.kind === "sleep_energy_cooccurrence") {
    const dirWord = candidate.direction === "better" ? "أعلى" : "أقل";
    return `${prefix}: النوم والطاقة كانا ${dirWord} من متوسط أسبوعك معاً في ${candidate.days.length} أيام — قد يكون هناك ارتباط، وهذا مو دليل إن أحدهما سبب الآخر.`;
  }
  return null;
}

// Structured summary for "ناقش بوصلة أسبوعك مع سند" — only the already
// reviewed/templated insight text and aggregate stats, per spec section
// 7-8. Never the raw daily-log rows, tag list, or journal content.
function buildCompassSandContext(report) {
  const p = report?.reportPayload;
  if (!p) return "";
  const lines = ["[ملخص بوصلة تنفس لهذا الأسبوع — بيانات مُجمَّعة ومُراجَعة فقط]"];
  if (p.moodStats) lines.push(`متوسط المزاج: ${p.moodStats.avg}/10 (${trendLabel(p.moodStats.trend)})`);
  if (p.sleepStats) lines.push(`متوسط النوم: ${p.sleepStats.avg}/10 (${trendLabel(p.sleepStats.trend)})`);
  if (p.energyStats) lines.push(`متوسط الطاقة: ${p.energyStats.avg}/10 (${trendLabel(p.energyStats.trend)})`);
  if (p.topOverall) lines.push(`الملاحظة الأبرز: ${renderInsightCopy(p.topOverall)}`);
  if (p.helpfulTools?.length) {
    const names = [...new Set(p.helpfulTools.map((t) => CBT_TOOL_MAP[t.toolType]?.title).filter(Boolean))];
    lines.push(`أدوات قيّمها المستخدم كمفيدة هذا الأسبوع: ${names.join("، ")}`);
  }
  return lines.join("\n");
}

/* ---------- 7. NextStepSelector — suggests, never auto-picks ---------- */
function suggestNextStepText(topDifficultInsight, topHelpfulInsight) {
  if (topHelpfulInsight?.kind === "tag_metric") {
    return `أخصص وقت لـ"${topHelpfulInsight.tag}" مرتين هذا الأسبوع`;
  }
  if (topDifficultInsight?.kind === "tag_metric") {
    return `أستخدم "افحص الفكرة" أو "حلّها خطوة بخطوة" لما يظهر وسم "${topDifficultInsight.tag}"`;
  }
  if (topDifficultInsight?.kind === "sleep_energy_cooccurrence") {
    return `أجرّب أثبّت وقت نوم ثابت 3 ليالٍ هذا الأسبوع`;
  }
  return "";
}

/* ---------- Orchestrator: builds one full report ---------- */
function countPlanStepsExecuted(planHistory, activePlan, period) {
  const plans = [...(planHistory || [])];
  if (activePlan?.checkIn) plans.push(activePlan);
  let count = 0;
  plans.forEach((plan) => {
    if (!plan.checkIn || !plan.startedAt) return;
    // We don't store an exact check-in timestamp, so we use the end of
    // that plan's own 7-day cycle as a reasonable proxy for when the
    // check-in happened.
    const checkinApproxTs = plan.startedAt + CYCLE_MS;
    if (checkinApproxTs >= period.start && checkinApproxTs < period.end && plan.checkIn.commitment >= 2) {
      count += (plan.focus_areas || []).length;
    }
  });
  return count;
}

function buildCompassReport({ logs, cbtSessions, activePlan, planHistory, priorReports, feedbackHistory, weekOffset = 0 }) {
  const period = getCompassPeriod(activePlan, weekOffset);
  const periodLogs = getEligibleLogs(logs, period);
  const checkinCount = periodLogs.length;
  const dataCompleteness = getDataCompleteness(checkinCount);

  const base = {
    periodStart: period.start,
    periodEnd: period.end,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    checkinCount,
    dataCompleteness,
    schemaVersion: 1,
    generatorVersion: COMPASS_GENERATOR_VERSION,
    sourceDataUpdatedAt: Date.now(),
    generatedAt: Date.now(),
  };

  if (dataCompleteness === "insufficient") {
    return { ...base, status: "insufficient", reportPayload: null };
  }

  const moodStats = aggregateMetric(periodLogs, "mood");
  const sleepStats = aggregateMetric(periodLogs, "sleep");
  const energyStats = aggregateMetric(periodLogs, "energy");

  const helpfulCandidates = [
    ...findTagPatterns(periodLogs, "mood", "better"),
    ...findTagPatterns(periodLogs, "energy", "better"),
    ...(findSleepEnergyCooccurrence(periodLogs, "better") ? [findSleepEnergyCooccurrence(periodLogs, "better")] : []),
  ];
  const difficultCandidates = [
    ...findTagPatterns(periodLogs, "mood", "worse"),
    ...findTagPatterns(periodLogs, "energy", "worse"),
    ...(findSleepEnergyCooccurrence(periodLogs, "worse") ? [findSleepEnergyCooccurrence(periodLogs, "worse")] : []),
  ];

  const rankedHelpful = rankCandidates(helpfulCandidates, priorReports, feedbackHistory);
  const rankedDifficult = rankCandidates(difficultCandidates, priorReports, feedbackHistory);

  const topHelpful = rankedHelpful[0] || null;
  const topDifficult = rankedDifficult[0] || null;
  // "Insight worth noticing" (card 4) picks the single strongest signal
  // across both directions — prefers a longer cross-week history.
  const levelWeight = { repeated: 3, emerging: 2, descriptive: 1 };
  const topOverall = [topHelpful, topDifficult].filter(Boolean).sort((a, b) => levelWeight[b.level] - levelWeight[a.level])[0] || null;

  const helpfulTools = findHelpfulTools(cbtSessions, period);

  const insightIds = [topHelpful, topDifficult].filter(Boolean).map((c) => c.insightId);

  const reportPayload = {
    moodStats, sleepStats, energyStats,
    toolsCompletedCount: (cbtSessions || []).filter((s) => s.status === "completed" && s.completedAt >= period.start && s.completedAt < period.end).length,
    planStepsExecuted: countPlanStepsExecuted(planHistory, activePlan, period),
    helpfulTools: helpfulTools.map((s) => ({ toolType: s.toolType, sessionId: s.id, helpfulness: s.helpfulness })),
    topHelpful, topDifficult, topOverall,
    insightIds,
    eligibleCards: {
      snapshot: true,
      helped: dataCompleteness !== "insufficient" && !!topHelpful,
      harder: dataCompleteness !== "insufficient" && !!topDifficult,
      insight: dataCompleteness !== "insufficient" && !!topOverall,
      mostHelpful: helpfulTools.length > 0,
      nextStep: dataCompleteness !== "insufficient",
    },
    nextStepSuggestion: suggestNextStepText(topDifficult, topHelpful),
  };

  return { ...base, status: "ready", reportPayload };
}

// Presentation-layer entitlement filter — the engine above always
// computes the FULL picture (so it stays correct and testable); this
// function only limits what's shown, per spec section 12. Never tied
// to a hard-coded plan name — driven by the same `hasPlusAccess` flag
// used everywhere else in the app (server-derived `subscribed`).
function applyCompassEntitlements(report, hasPlusAccess) {
  if (!report || report.status !== "ready" || hasPlusAccess) return report;
  const p = report.reportPayload;
  const cappedOverall = p.topOverall && p.topOverall.level !== "descriptive"
    ? { ...p.topOverall, level: "descriptive" }
    : p.topOverall;
  return {
    ...report,
    reportPayload: {
      ...p,
      topHelpful: null,
      topDifficult: null,
      helpfulTools: [],
      topOverall: cappedOverall,
      eligibleCards: { ...p.eligibleCards, helped: false, harder: false, mostHelpful: false },
    },
  };
}

/* ---------------------------------------------------------
   Weekly Compass — UI (Phase 1: eligibility states + Card 1)
--------------------------------------------------------- */
function CompassMetricBar({ label, stats }) {
  const T = useT();
  if (!stats) {
    return (
      <div className="mb-3">
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs font-bold" style={{ color: T.ink }}>{label}</span>
          <span className="text-[11px]" style={{ color: T.muted }}>بيانات غير مسجلة</span>
        </div>
        <div className="h-2 rounded-full" style={{ background: T.surfaceAlt }} />
      </div>
    );
  }
  const pct = Math.round((stats.avg / 10) * 100);
  return (
    <div className="mb-3">
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs font-bold" style={{ color: T.ink }}>{label}</span>
        <span className="text-[11px]" style={{ color: T.muted }}>{stats.avg}/10 — {trendLabel(stats.trend)}</span>
      </div>
      {/* Pattern hatching (not color alone) marks the fill, for users who can't rely on color. */}
      <div className="h-2 rounded-full overflow-hidden" style={{ background: T.surfaceAlt }}>
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: T.primary }} />
      </div>
      <span className="sr-only">{label}: متوسط {stats.avg} من 10 بناءً على {stats.count} تسجيلات، {trendLabel(stats.trend)}.</span>
    </div>
  );
}

function CompassSnapshotCard({ report, cyclesLabel }) {
  const T = useT();
  const p = report.reportPayload;
  return (
    <div className="rounded-2xl p-5" style={{ background: T.surface }}>
      <div className="flex items-center gap-2 mb-4">
        <Compass size={17} color={T.primary} />
        <h3 className="text-sm font-bold" style={{ color: T.ink }}>صورة أسبوعك</h3>
      </div>
      <p className="text-xs mb-4" style={{ color: T.muted }}>
        سجّلت متابعتك {report.checkinCount} من {cyclesLabel} أيام هذا الأسبوع.
      </p>
      <CompassMetricBar label="المزاج" stats={p.moodStats} />
      <CompassMetricBar label="النوم" stats={p.sleepStats} />
      <CompassMetricBar label="الطاقة" stats={p.energyStats} />
      <div className="grid grid-cols-2 gap-2 mt-3">
        <div className="p-3 rounded-xl text-center" style={{ background: T.surfaceAlt }}>
          <div className="text-lg font-extrabold" style={{ color: T.primary }}>{p.toolsCompletedCount}</div>
          <div className="text-[10px]" style={{ color: T.muted }}>أدوات تنفس مكتملة</div>
        </div>
        <div className="p-3 rounded-xl text-center" style={{ background: T.surfaceAlt }}>
          <div className="text-lg font-extrabold" style={{ color: T.primary }}>{p.planStepsExecuted}</div>
          <div className="text-[10px]" style={{ color: T.muted }}>خطوات خطة منفذة</div>
        </div>
      </div>
      <p className="text-[10px] mt-3 leading-5" style={{ color: T.muted }}>هذي بياناتك المسجلة كما هي — بدون أي وصف تشخيصي.</p>
    </div>
  );
}

function CompassCollectingState({ checkinCount, onGoToTracking }) {
  const T = useT();
  const needed = COMPASS_CONFIG.MIN_CHECKINS_INSUFFICIENT + 1;
  return (
    <div className="rounded-2xl p-6 text-center" style={{ background: T.surface }}>
      <Compass size={28} color={T.muted} className="mx-auto mb-3" />
      <p className="text-sm leading-6" style={{ color: T.ink }}>
        نحتاج إلى مزيد من الأيام حتى نعطيك صورة مفيدة. سجّل متابعتك في أربعة
        أيام على الأقل خلال الأسبوع، وسنجهز لك بوصلة أكثر وضوحاً.
      </p>
      <p className="text-xs mt-3" style={{ color: T.muted }}>سجّلت {checkinCount} من {needed} أيام</p>
      <div className="flex gap-1 mt-2 justify-center">
        {Array.from({ length: needed }).map((_, i) => (
          <div key={i} className="w-6 h-1.5 rounded-full" style={{ background: i < checkinCount ? T.primary : T.surfaceAlt }} />
        ))}
      </div>
      <button onClick={onGoToTracking} className="w-full mt-4 py-2.5 rounded-xl text-sm font-bold" style={{ background: T.accent, color: "#fff" }}>
        روح لصفحة المتابعة
      </button>
    </div>
  );
}

function CompassHelpedCard({ topHelpful }) {
  const T = useT();
  if (!topHelpful) return null;
  return (
    <div className="rounded-2xl p-5" style={{ background: T.surface }}>
      <div className="flex items-center gap-2 mb-2">
        <ThumbsUp size={16} color={T.primary} />
        <h3 className="text-sm font-bold" style={{ color: T.ink }}>ما الذي ساعدك؟</h3>
      </div>
      <p className="text-xs leading-6" style={{ color: T.ink }}>{renderInsightCopy(topHelpful)}</p>
    </div>
  );
}

function CompassHarderCard({ topDifficult }) {
  const T = useT();
  if (!topDifficult) return null;
  return (
    <div className="rounded-2xl p-5" style={{ background: T.surface }}>
      <div className="flex items-center gap-2 mb-2">
        <TrendingDown size={16} color={T.accent} />
        <h3 className="text-sm font-bold" style={{ color: T.ink }}>ما الذي كان أصعب؟</h3>
      </div>
      <p className="text-xs leading-6" style={{ color: T.ink }}>{renderInsightCopy(topDifficult)}</p>
    </div>
  );
}

function CompassInsightCard({ topOverall, dataReady, existingFeedback, onSubmitFeedback }) {
  const T = useT();
  const [reflection, setReflection] = useState(existingFeedback?.reflection || null);

  const submit = (r) => {
    setReflection(r);
    onSubmitFeedback(topOverall.insightId, r);
  };

  return (
    <div className="rounded-2xl p-5" style={{ background: T.surface, border: `1.5px solid ${T.primary}` }}>
      <div className="flex items-center gap-2 mb-3">
        <Compass size={16} color={T.primary} />
        <h3 className="text-sm font-bold" style={{ color: T.ink }}>ملاحظة تستحق الانتباه</h3>
      </div>
      {topOverall ? (
        <>
          <p className="text-xs leading-6 mb-3" style={{ color: T.ink }}>{renderInsightCopy(topOverall)}</p>
          <p className="text-xs font-bold mb-2" style={{ color: T.ink }}>هل تشعر أن هذه الملاحظة تعكس تجربتك؟</p>
          <div className="grid grid-cols-3 gap-2">
            {[{ v: "yes", l: "نعم" }, { v: "partly", l: "إلى حد ما" }, { v: "no", l: "لا تعكس تجربتي" }].map((o) => (
              <button
                key={o.v}
                onClick={() => submit(o.v)}
                className="py-2 rounded-lg text-xs font-bold"
                style={{ background: reflection === o.v ? T.primary : T.surfaceAlt, color: reflection === o.v ? "#fff" : T.muted }}
              >
                {o.l}
              </button>
            ))}
          </div>
          {reflection && <p className="text-[11px] mt-2" style={{ color: T.muted }}>شكراً على ردك. يبقى على شاشتك الآن فقط، وما ينحفظ عندنا.</p>}
        </>
      ) : (
        <p className="text-xs leading-6" style={{ color: T.muted }}>
          لا توجد بيانات كافية لاستخلاص ملاحظة موثوقة في هذا الجزء هذا الأسبوع، وهذا طبيعي.
        </p>
      )}
    </div>
  );
}

function CompassMostHelpfulCard({ helpfulTools }) {
  const T = useT();
  if (!helpfulTools || helpfulTools.length === 0) return null;

  const maxHelpfulness = Math.max(...helpfulTools.map((t) => t.helpfulness));
  const topTools = [...new Set(helpfulTools.filter((t) => t.helpfulness === maxHelpfulness).map((t) => CBT_TOOL_MAP[t.toolType]?.title).filter(Boolean))];

  const text = topTools.length > 1
    ? `قيّمت ${topTools.length === 2 ? "أداتين" : "عدة أدوات"} بأنهما مفيدتان هذا الأسبوع: ${topTools.join("، ")}.`
    : `قيّمت "${topTools[0]}" بأنها الأداة الأكثر فائدة هذا الأسبوع.`;

  return (
    <div className="rounded-2xl p-5" style={{ background: T.surface }}>
      <div className="flex items-center gap-2 mb-2">
        <Zap size={16} color={T.primary} />
        <h3 className="text-sm font-bold" style={{ color: T.ink }}>ما الذي أفادك أكثر؟</h3>
      </div>
      <p className="text-xs leading-6" style={{ color: T.ink }}>{text}</p>
    </div>
  );
}

function CompassNextStepCard({ suggestion, onAddToPlan }) {
  const T = useT();
  const [text, setText] = useState(suggestion || "");
  const [repeatCount, setRepeatCount] = useState("");
  const [context, setContext] = useState("");
  const [confidence, setConfidence] = useState(7);
  const [added, setAdded] = useState(false);

  if (!suggestion && !text) {
    return (
      <div className="rounded-2xl p-5" style={{ background: T.surface }}>
        <div className="flex items-center gap-2 mb-2">
          <Footprints size={16} color={T.primary} />
          <h3 className="text-sm font-bold" style={{ color: T.ink }}>خطوتك القادمة</h3>
        </div>
        <p className="text-xs leading-6" style={{ color: T.muted }}>
          لا توجد بيانات كافية لاقتراح خطوة محددة هذا الأسبوع، وهذا طبيعي.
        </p>
      </div>
    );
  }

  const submit = () => {
    if (!text.trim()) return;
    const fullText = [text.trim(), repeatCount.trim(), context.trim()].filter(Boolean).join(" — ");
    onAddToPlan({ text: fullText, confidence });
    setAdded(true);
  };

  return (
    <div className="rounded-2xl p-5" style={{ background: T.surface }}>
      <div className="flex items-center gap-2 mb-3">
        <Footprints size={16} color={T.primary} />
        <h3 className="text-sm font-bold" style={{ color: T.ink }}>خطوتك القادمة</h3>
      </div>
      <p className="text-xs mb-2" style={{ color: T.muted }}>ما الخطوة الصغيرة التي ترغب في أخذها معك إلى الأسبوع القادم؟</p>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} className="w-full text-sm p-3 rounded-xl outline-none resize-none mb-2" style={{ background: T.surfaceAlt, color: T.ink }} />
      <div className="grid grid-cols-2 gap-2 mb-2">
        <input value={repeatCount} onChange={(e) => setRepeatCount(e.target.value)} placeholder="عدد الأيام/التكرار" className="text-xs p-2.5 rounded-lg outline-none" style={{ background: T.surfaceAlt, color: T.ink }} />
        <input value={context} onChange={(e) => setContext(e.target.value)} placeholder="الوقت أو السياق" className="text-xs p-2.5 rounded-lg outline-none" style={{ background: T.surfaceAlt, color: T.ink }} />
      </div>
      <p className="text-xs mb-1" style={{ color: T.muted }}>قد ايش ثقتك بتنفيذها؟</p>
      <input type="range" min={0} max={10} value={confidence} aria-label="ثقتك بالتنفيذ" onChange={(e) => setConfidence(Number(e.target.value))} className="w-full" style={{ accentColor: T.primary }} />
      <div className="text-center text-xs font-bold mt-1 mb-2" style={{ color: T.primary }}>{confidence}/10</div>
      {confidence < COMPASS_CONFIG.LOW_CONFIDENCE_THRESHOLD && (
        <p className="text-[11px] mb-2 leading-5" style={{ color: T.accent }}>ثقتك أقل من 7 — ممكن يفيدك تصغّر الخطوة أو تغيّر توقيتها. مو إلزامي.</p>
      )}
      <button onClick={submit} disabled={added} className="w-full py-2.5 rounded-lg text-sm font-bold" style={{ background: added ? T.surfaceAlt : T.accent, color: added ? T.muted : "#fff" }}>
        {added ? "تمت الإضافة ✓" : "أضفها إلى خطتي"}
      </button>
    </div>
  );
}

function CompassArchiveScreen({ reports, onSelectWeek, onBack }) {
  const T = useT();
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <button onClick={onBack} aria-label="رجوع" className="w-11 h-11 shrink-0 flex items-center justify-center rounded-full" style={{ background: T.surfaceAlt }}>
          <ChevronRight size={16} color={T.muted} />
        </button>
        <h2 className="text-sm font-extrabold" style={{ color: T.ink }}>بوصلاتك السابقة</h2>
      </div>
      {reports.length === 0 ? (
        <div className="rounded-2xl p-8 text-center" style={{ background: T.surface }}>
          <Compass size={26} color={T.muted} className="mx-auto mb-2" />
          <p className="text-sm" style={{ color: T.muted }}>ما فيه بوصلات سابقة مؤهلة بعد.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {reports.map((r) => (
            <button
              key={r.periodStart}
              onClick={() => onSelectWeek(r.weekOffset)}
              className="w-full text-right rounded-2xl p-4"
              style={{ background: T.surface }}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-sm font-bold" style={{ color: T.ink }}>
                  {new Date(r.periodStart).toLocaleDateString("ar-SA-u-nu-latn")} — {new Date(r.periodEnd - DAY_MS).toLocaleDateString("ar-SA-u-nu-latn")}
                </span>
                <ChevronLeft size={14} color={T.muted} />
              </div>
              <p className="text-[11px]" style={{ color: T.muted }}>
                {r.reportPayload?.topOverall ? renderInsightCopy(r.reportPayload.topOverall) : "بدون ملاحظة بارزة هذا الأسبوع"}
              </p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function WeeklyCompassScreen({ report, onGoToTracking, onCrisis, isCurrentWeekPreview, feedbackForReport, onSubmitFeedback, onAddNextStepToPlan, onDiscussWithSand, hasPlusAccess, onRequirePlus, onOpenArchive, isHistorical, onBackFromHistorical, onOpen, wasRegenerated }) {
  const T = useT();

  useEffect(() => {
    onOpen && onOpen();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!report || report.status === "insufficient") {
    return (
      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-extrabold" style={{ color: T.ink }}>بوصلة أسبوعك</h2>
          <p className="text-xs mt-1 leading-6" style={{ color: T.muted }}>
            افهم ما أثّر عليك، واكتشف ما ساعدك، واختر خطوتك القادمة.
          </p>
        </div>
        <button onClick={onCrisis} className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold" style={{ background: T.crisisSoft, color: T.crisis }}>
          <AlertTriangle size={13} /> أحتاج مساعدة عاجلة
        </button>
        <CompassCollectingState checkinCount={report?.checkinCount || 0} onGoToTracking={onGoToTracking} />
      </div>
    );
  }

  const p = report.reportPayload;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-extrabold" style={{ color: T.ink }}>بوصلة أسبوعك</h2>
          <p className="text-xs mt-1 leading-6" style={{ color: T.muted }}>
            افهم ما أثّر عليك، واكتشف ما ساعدك، واختر خطوتك القادمة.
          </p>
        </div>
        {isHistorical ? (
          <button onClick={onBackFromHistorical} aria-label="رجوع" className="w-11 h-11 shrink-0 flex items-center justify-center rounded-full" style={{ background: T.surfaceAlt }}>
            <ChevronRight size={16} color={T.muted} />
          </button>
        ) : hasPlusAccess && onOpenArchive ? (
          <button onClick={onOpenArchive} className="text-[11px] font-bold px-2.5 py-1.5 rounded-lg shrink-0" style={{ background: T.surfaceAlt, color: T.primary }}>
            بوصلاتك السابقة
          </button>
        ) : null}
      </div>

      {isCurrentWeekPreview && (
        <div className="rounded-2xl p-3" style={{ background: T.accentSoft }}>
          <p className="text-[11px] font-bold" style={{ color: T.primaryDark }}>حتى الآن — الأسبوع لسا ما خلص، هذي معاينة مو تقرير نهائي.</p>
        </div>
      )}

      {wasRegenerated && (
        <div className="rounded-2xl p-3" style={{ background: T.accentSoft }}>
          <p className="text-[11px] font-bold" style={{ color: T.primaryDark }}>تم تحديث البوصلة بناءً على تعديلاتك.</p>
        </div>
      )}

      <button onClick={onCrisis} className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold" style={{ background: T.crisisSoft, color: T.crisis }}>
        <AlertTriangle size={13} /> أحتاج مساعدة عاجلة
      </button>

      <CompassSnapshotCard report={report} cyclesLabel="7" />
      <CompassHelpedCard topHelpful={p.topHelpful} />
      <CompassHarderCard topDifficult={p.topDifficult} />
      <CompassInsightCard topOverall={p.topOverall} existingFeedback={feedbackForReport} onSubmitFeedback={onSubmitFeedback} />
      <CompassMostHelpfulCard helpfulTools={p.helpfulTools} />
      <CompassNextStepCard suggestion={p.nextStepSuggestion} onAddToPlan={onAddNextStepToPlan} />

      <button
        onClick={() => { if (!hasPlusAccess) { onRequirePlus && onRequirePlus(); return; } onDiscussWithSand(); }}
        className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold"
        style={{ background: T.surfaceAlt, color: T.primary }}
      >
        <MessageCircle size={15} /> ناقش بوصلة أسبوعك مع سند
        {!hasPlusAccess && <Crown size={13} />}
      </button>

      <div className="rounded-2xl p-3" style={{ background: T.accentSoft }}>
        <p className="text-[11px] leading-5" style={{ color: T.primaryDark }}>
          هذه ملاحظات مبنية على ما سجلته في تنفس. قد تساعدك على رؤية أنماط
          تستحق الانتباه، لكنها لا تثبت السبب ولا تمثل تشخيصاً نفسياً.
        </p>
      </div>

      {!hasPlusAccess && !STORE_MODE && (
        <div data-testid="compass-plus-upsell" className="rounded-2xl p-4" style={{ background: T.surface }}>
          <div className="flex items-center gap-2 mb-2">
            <Crown size={15} color={T.primary} />
            <span className="text-xs font-bold" style={{ color: T.ink }}>تنفس+</span>
          </div>
          <p className="text-xs leading-6 mb-3" style={{ color: T.muted }}>
            اكتشف الأنماط المتكررة، وقارن أسابيعك، وناقش بوصلتك مع سند عبر تنفس+.
          </p>
          <button onClick={onRequirePlus} className="w-full py-2.5 rounded-lg text-xs font-bold" style={{ background: T.accent, color: "#fff" }}>
            استكشف تنفس+
          </button>
        </div>
      )}
    </div>
  );
}

/* ===========================================================
   «رحلات تنفس» — Journeys engine (Phase A: core engine)

   ENGINEERING DECISION LOG (per spec section 3.11):
   - Content storage: this project has no CMS/DB, so per the spec's
     own instruction ("إذا لم يوجد، استخدم ملفات تعريف immutable")
     journeys are defined as immutable in-file objects (JOURNEYS
     below), versioned via `content_version`. A real deployment
     moves this to reviewed content files or a CMS with the same
     schema — see docs/marsah-journeys.md.
   - Week/timezone source of truth: reused from the weekly plan
     (CYCLE_MS) and Weekly Compass (getCompassPeriod) — journeys use
     the browser's local timezone the same way, no new definition.
   - ⚠️ هذا التعليق كان يقول إن الحجب "بلا فرض من الخادم لأنه لا
     يوجد خادم". صار يوجد خادم، وتغيّر ذلك في المرحلة 4:
     JOURNEY_LAUNCH_CONFIG حُذف، وقرار الظهور والطبقة والمراجعة
     السريرية يأتي من /api/content/catalog. والأهم أن الفرض صار
     حقيقياً على مستوى الخادم: بدء رحلة موقوفة يُرفض بـ403 حتى لو
     نودي المسار مباشرة، فالحجب لم يعد إخفاء زر.
     يبقى غير مطبَّق: RLS، والتزامن المتفائل، وطابور العمل دون
     اتصال، والنشر التدريجي — ولا تُحاكى هنا.
   - Idempotency: enrollment/day-completion actions here are
     idempotent in the sense that repeated calls with the same
     state produce the same result (guarded in-function), not via
     a database idempotency-key table, which doesn't exist here.

   CONTENT REVIEW STATUS: every journey below is `review_required`.
   None are `approved` — there is no licensed clinical reviewer
   credited on this project. This gate is enforced in code (see
   `canEnrollInJourney`), not just documented.
=========================================================== */

const JOURNEY_CONTENT_VERSION = "1.0.0";

const JOURNEY_CATEGORIES = [
  { id: "energy", label: "الطاقة والنشاط" },
  { id: "anxiety_thinking", label: "القلق والتفكير" },
  { id: "sleep", label: "النوم" },
  { id: "emotions_self", label: "المشاعر والذات" },
  { id: "relationships", label: "العلاقات والتواصل" },
  { id: "change_direction", label: "التغيير والاتجاه" },
  { id: "help_maintenance", label: "طلب المساعدة والمحافظة على التقدم" },
];

// The 14 required daily-unit types the engine must support (spec section 6).
const JOURNEY_UNIT_TYPES = [
  "knowledge", "reflection", "structured_choice", "self_rating",
  "cbt_tool_practice", "internal_exercise", "audio", "action_step",
  "optional_reminder", "review_previous", "summary_card",
  "refer_to_sand", "add_to_plan", "safety_redirect",
];

const ENROLLMENT_STATUS = {
  NOT_STARTED: "not_started", ACTIVE: "active", PAUSED: "paused",
  COMPLETED: "completed", STOPPED: "stopped_by_user",
  SUSPENDED: "suspended_for_safety", ARCHIVED: "archived",
};

const DAY_STATUS = {
  NOT_STARTED: "not_started", IN_PROGRESS: "in_progress",
  COMPLETED: "completed", SKIPPED_OPTIONAL: "skipped_optional",
};

// Legal state transitions — enforced by `transitionEnrollment()` below,
// not just documented (spec section 6, "آلة حالات التسجيل الإلزامية").
const ENROLLMENT_TRANSITIONS = {
  not_started: ["active"],
  active: ["paused", "completed", "stopped_by_user", "suspended_for_safety"],
  paused: ["active", "stopped_by_user", "suspended_for_safety"],
  completed: ["archived"],
  stopped_by_user: ["archived"],
  suspended_for_safety: ["archived"], // never auto-returns to active
  archived: [],
};

function transitionEnrollment(enrollment, toStatus) {
  const allowed = ENROLLMENT_TRANSITIONS[enrollment.status] || [];
  if (!allowed.includes(toStatus)) {
    return { ok: false, error: `انتقال غير مسموح: ${enrollment.status} → ${toStatus}` };
  }
  return {
    ok: true,
    enrollment: { ...enrollment, status: toStatus, updatedAt: Date.now(), ...(toStatus === "completed" ? { completedAt: Date.now() } : {}) },
  };
}

// Simple per-journey launch setting — plays the "kill switch" role the
// spec asks for, without a full feature-flag platform (section 3.7).
// Flipping `enabled: false` immediately hides a journey from the
// catalog and blocks new enrollments; existing enrollments' data is
// never touched by this flag (spec acceptance criterion #23).
/* JOURNEY_LAUNCH_CONFIG حُذف — القرار انتقل إلى الخادم.
   ما كان هنا: ست وعشرون سطراً { enabled: true } مكتوبة يدوياً،
   تعديلها يحتاج بناءً ورفعاً يدوياً لإيقاف رحلة واحدة.
   البديل: journeyGate() أعلى الملف، يقرأ /api/content/catalog. */


/* ---------- Content validator — refuses to "publish" a broken definition ---------- */
const REQUIRED_DAY_FIELDS = ["opening", "learning", "reflection", "practice", "daily_action", "check_out", "safety_and_referral"];

function validateJourneyDefinition(journey) {
  const errors = [];
  if (!journey.journey_key) errors.push("journey_key مفقود");
  if (!journey.name || !journey.description) errors.push("الاسم أو الوصف مفقود");
  if (!journey.days || journey.days.length !== journey.duration_days) {
    errors.push(`عدد الأيام (${journey.days?.length}) لا يطابق duration_days (${journey.duration_days})`);
  }
  (journey.days || []).forEach((day, i) => {
    REQUIRED_DAY_FIELDS.forEach((field) => {
      if (day[field] === undefined || day[field] === null) errors.push(`اليوم ${i + 1}: حقل "${field}" مفقود`);
    });
    if (day.practice?.type === "cbt_tool_practice" && !CBT_TOOL_MAP[day.practice.toolId]) {
      errors.push(`اليوم ${i + 1}: أداة تنفس "${day.practice.toolId}" غير موجودة — مرجع مكسور`);
    }
  });
  if (journey.clinical_review_status === "approved" && !journey.reviewer_id) {
    errors.push("لا يمكن اعتماد محتوى بدون reviewer_id فعلي");
  }
  return { valid: errors.length === 0, errors };
}

/* ---------- Preflight — server-equivalent checks, run before every enrollment ---------- */
// Suggests at most ONE journey, built only from Compass's already-
// computed structured insight (never raw logs/journals, never a new
// AI call). Per spec section 9: suggestion is offered, never
// auto-launched, and the user must explicitly confirm.
// Same conservative, single-suggestion pattern as suggestJourneyFromCompass.
function suggestNotebookFromCompass(compassReport) {
  const insight = compassReport?.reportPayload?.topOverall;
  if (!insight || insight.direction !== "worse") return null;
  return { templateKey: "need_right_now", copy: 'لاحظنا نمط يستاهل انتباه بتسجيلاتك الأخيرة. هل ترغب تكتب بدفتر "ما الذي أحتاجه الآن؟"؟' };
}

function suggestJourneyFromCompass(compassReport) {
  const insight = compassReport?.reportPayload?.topOverall;
  if (!insight) return null;
  if (insight.kind === "sleep_energy_cooccurrence") return { journeyKey: "balanced_sleep", reasonMetric: "sleep_energy" };
  if (insight.kind === "tag_metric" && insight.metric === "energy" && insight.direction === "worse") {
    return { journeyKey: "reactivate_your_day", reasonMetric: "energy" };
  }
  if (insight.kind === "tag_metric" && (insight.tag?.includes("قلق") || insight.tag?.includes("توتر"))) {
    return { journeyKey: "organize_daily_anxiety", reasonMetric: "anxiety_tag" };
  }
  return null;
}

const JOURNEY_SUGGESTION_COPY = {
  energy: "ظهر انخفاض الطاقة في عدد من تسجيلاتك الأخيرة. هل ترغب في استكشاف رحلة استعادة النشاط؟",
  sleep_energy: "ظهر ارتباط بين نومك وطاقتك بتسجيلاتك الأخيرة. هل ترغب في استكشاف رحلة نوم أكثر اتزاناً؟",
  anxiety_tag: "لاحظنا وسم متكرر يرتبط بالقلق بتسجيلاتك الأخيرة. هل ترغب في استكشاف رحلة تنظيم القلق اليومي؟",
};

function canEnrollInJourney({ journey, enrollments, hasPlusAccess, safetySuspendedJourneyKeys }) {
  const reasons = [];
  if (!journey) return { allowed: false, reasons: ["الرحلة غير موجودة"] };
  // الحالات الثلاث من الخادم الآن. الترتيب مقصود: "غير متاحة" قبل
  // "قيد المراجعة" قبل "تحتاج اشتراك" — فلا يُعرض جدار دفع لمحتوى
  // أوقفه مسؤول أصلاً.
  if (!isJourneyPublished(journey)) reasons.push("هذي الرحلة غير متاحة حالياً");
  else if (journeyReviewStatus(journey) !== "approved") reasons.push("محتوى هذي الرحلة قيد المراجعة السريرية ولسا ما نُشر للعموم");
  if (journeyTier(journey) === "plus" && !hasPlusAccess) reasons.push(STORE_MODE ? "هذي الرحلة غير متاحة لحسابك حالياً" : "هذي الرحلة تحتاج اشتراك تنفس+");
  if (journey.type === "primary") {
    const activePrimary = (enrollments || []).find((e) => e.type === "primary" && [ENROLLMENT_STATUS.ACTIVE, ENROLLMENT_STATUS.PAUSED].includes(e.status));
    if (activePrimary && activePrimary.journeyKey !== journey.journey_key) reasons.push("عندك رحلة رئيسية نشطة بالفعل — أوقفها مؤقتاً أول");
  }
  if ((safetySuspendedJourneyKeys || []).includes(journey.journey_key)) reasons.push("هذي الرحلة موقوفة مؤقتاً لأسباب تتعلق بسلامتك");
  return { allowed: reasons.length === 0, reasons };
}

/* ---------- Pacing engine ---------- */
// `daily` mode: the next day becomes available after a full local day
// has passed since the previous day was completed — never tied to a
// fixed calendar start date (spec section 7, last bullet). No penalty
// for gaps; the user simply resumes at the next sequential day.
function getNextAvailableAt(enrollment) {
  const lastCompletedDay = [...(enrollment.dayStates || [])].reverse().find((d) => d.status === DAY_STATUS.COMPLETED);
  if (!lastCompletedDay?.completedAt) return enrollment.startedAt || Date.now();
  const nextLocalMidnight = new Date(lastCompletedDay.completedAt);
  nextLocalMidnight.setHours(24, 0, 0, 0);
  return nextLocalMidnight.getTime();
}

function getCurrentDayNumber(enrollment) {
  const completedCount = (enrollment.dayStates || []).filter((d) => d.status === DAY_STATUS.COMPLETED).length;
  return Math.min(completedCount + 1, enrollment.totalDays || completedCount + 1);
}

function isNextDayAvailable(enrollment, journey) {
  if (journey.pacing_mode === "self_paced") return true;
  return Date.now() >= getNextAvailableAt(enrollment);
}

/* ---------------------------------------------------------
   Journey content — original Arabic wording expanding the
   spec's day-by-day outlines into the full required structure.
   ALL journeys below: clinical_review_status = "review_required".
--------------------------------------------------------- */
const JOURNEY_REACTIVATE = {
  journey_key: "reactivate_your_day",
  name: "استعادة النشاط",
  description: "خطوات صغيرة تساعدك تكسر دائرة الخمول وترجع لأنشطة تعطيك طاقة أو معنى.",
  category: "energy",
  type: "primary",
  duration_days: 7,
  expected_daily_minutes: "5-10",
  target_audience: "بالغين (18 سنة فأكثر) يحسّون بخمول أو انخفاض طاقة عام",
  contraindications: "ليست بديلاً عن تقييم اكتئاب متوسط إلى شديد أو خطر فعلي — عند ظهور هذي المؤشرات، وجّه لمختص أو مسار الأمان بدل الاستمرار بالرحلة وحدها",
  release_status: "review_required",
  subscription_tier: "free",
  pacing_mode: "daily",
  goals: ["تعلّم إن انتظار الدافعية مو شرط للبدء", "تجربة أنشطة صغيرة من المتعة والإنجاز والتواصل والعناية"],
  linked_cbt_tools: ["understand_cycle", "activate_day", "check_thought"],
  customization_rules: { allow_step_shrink: true, allow_skip_optional: true },
  integration_points: { sand: true, compass: true, plan: true },
  completion_rules: "تكتمل الرحلة بعد اليوم السابع، بغض النظر عن تخطي أي خطوة اختيارية",
  content_version: "1.0.0",
  clinical_review_status: "review_required",
  reviewer_id: null,
  reviewed_at: null,
  content_provenance: "original_marsa",
  license_status: "original",
  cautions: [
    "هذي الرحلة دعم ذاتي، مو علاج للاكتئاب.",
    "لو مزاجك منخفض بشدة ومستمر، أو صار يعطّل يومك، راجع مختص. ولو حسّيت بخطر على نفسك اضغط «أحتاج مساعدة عاجلة».",
  ],
  days: [
    {
      day_number: 1, title: "افهم دائرة الخمول",
      opening: "أهلاً بأول يوم من رحلة استعادة النشاط. اليوم بنفهم مع بعض كيف تشتغل دائرة الخمول.",
      learning: "قلة النشاط تقلل الطاقة، وانخفاض الطاقة يقلل الرغبة بالنشاط أكثر — دائرة تغذي نفسها. الخروج منها ما يبدأ بانتظار الدافعية، يبدأ بخطوة صغيرة قبل ما تحس بالاستعداد الكامل.",
      reflection: { questions: ["وش النشاط اللي لاحظت إنك ابتعدت عنه بالفترة الأخيرة؟"], required: [true] },
      practice: { type: "cbt_tool_practice", toolId: "understand_cycle", instructions: "افتح أداة \"افهم الحلقة\" وطبّقها على موقف قريب لاحظت فيه إنك تجنبت نشاط أو انسحبت." },
      daily_action: { text: "لاحظ نشاط واحد بس توقفت عنه، بدون أي التزام بعمل شي حياله اليوم.", editable: true, optional: false },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 2, title: "أصغر خطوة ممكنة",
      opening: "أمس لاحظت نشاط توقفت عنه. اليوم بنصغّره لدرجة يصير سهل تبدأه.",
      learning: "تصغير الخطوة يقلل حاجز البدء. مو لازم تسوي النشاط كامل — أول خمس دقائق منه تكفي تكسر الجمود.",
      reflection: { questions: ["وش أصغر نسخة ممكنة من هذا النشاط؟"], required: [true] },
      practice: { type: "cbt_tool_practice", toolId: "activate_day", instructions: "افتح \"نشّط يومك\" واختر نشاط بخمس دقائق." },
      daily_action: { text: "حدد وش، ومتى، ووين بتسوي النشاط المصغّر.", editable: true, optional: false },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 3, title: "متعة أم إنجاز؟",
      opening: "خطوة أمس فتحت الباب. اليوم نوسّع الخيارات بين المتعة والإنجاز.",
      learning: "بعض الأنشطة تعطيك متعة لحظية، وبعضها يعطيك إحساس إنجاز — وكلاهما مهم لطاقتك، مو بس نوع واحد.",
      reflection: { questions: ["وش نشاط يعطيك متعة؟", "وش نشاط يعطيك إحساس إنجاز؟"], required: [true, true] },
      practice: { type: "internal_exercise", instructions: "اختر نشاط واحد من كل فئة (متعة، إنجاز)." },
      daily_action: { text: "نفّذ النشاط الأسهل بينهم، وسجّل طاقتك قبله وبعده من 0 إلى 10.", editable: true, optional: false },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 4, title: "الفكرة التي تمنع البداية",
      opening: "أحياناً اللي يوقفنا مو التعب بس، فكرة صغيرة بالراس.",
      learning: "أفكار زي \"ما بيفيد\" أو \"ما عندي طاقة\" تزيد التوقف. مو لازم تصدقها عشان تجربها.",
      reflection: { questions: ["وش الفكرة اللي جتك قبل ما تأجل نشاط؟"], required: [true] },
      practice: { type: "cbt_tool_practice", toolId: "check_thought", instructions: "افتح \"افحص الفكرة\" بمستواها السريع لهذي الفكرة." },
      daily_action: { text: "اكتب فكرة متوازنة، وابدأ بالنشاط لمدة دقيقتين بس.", editable: true, optional: false },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 5, title: "تواصل صغير",
      opening: "التواصل جزء من الطاقة، وما يحتاج مجهود كبير.",
      learning: "التواصل ما يتطلب لقاء طويل أو مناسبة كبيرة — رسالة قصيرة لشخص تثق فيه تكفي تبدأ.",
      reflection: { questions: ["مين شخص تحس بالأمان تتواصل معه؟"], required: [true] },
      practice: { type: "structured_choice", instructions: "اختر طريقة تواصل منخفضة الجهد: رسالة، صوتية قصيرة، أو اتصال سريع." },
      daily_action: { text: "ابعث رسالة أو اتصال قصير لهذا الشخص.", editable: true, optional: true },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 6, title: "اكتشف ما نفعك",
      opening: "ستة أيام مرّت. وقت نراجع وش فعلاً نفعك.",
      learning: "مو كل نشاط جربته بينفع بنفس الدرجة — التركيز على اللي نفع فعلاً أهم من تكرار كل شي.",
      reflection: { questions: ["أي نشاط من الأيام الماضية حسّيت إنه أفادك أكثر؟"], required: [true] },
      practice: { type: "review_previous", instructions: "راجع الأنشطة اللي جربتها هالأسبوع وفائدتها." },
      daily_action: { text: "اختر نشاط يستاهل التكرار، وصغّر أي عائق يقف بوجهه.", editable: true, optional: false },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 7, title: "خطتك للاستمرار",
      opening: "وصلت لآخر يوم. اليوم نحوّل اللي تعلمته لخطة تكمّل فيها.",
      learning: "الاستمرارية أهم من الكمال — هدف بسيط تقدر تكرره أفضل من خطة معقدة تتعثر فيها بسرعة.",
      reflection: { questions: ["قارن حالك بين بداية الرحلة ونهايتها — وش تغيّر؟"], required: [true] },
      practice: { type: "summary_card", instructions: "مراجعة شاملة لأيام الرحلة." },
      daily_action: { text: "اختر نشاط إلى ثلاثة أنشطة تبيها بجدولك الأسبوعي.", editable: true, optional: false },
      check_out: { type: "self_rating" },
      safety_and_referral: { silent: false, text: "لو حسيت إن الخمول مستمر بقوة أو يأثر على حياتك اليومية بشكل كبير، يفيدك تتواصل مع مختص." },
    },
  ],
};

const JOURNEY_BREAK_LOOP = {
  journey_key: "break_the_thought_loop",
  name: "الخروج من دوامة التفكير",
  description: "تساعدك على ملاحظة الاجترار والانتقال من التفكير المتكرر إلى فهم أو فعل مفيد.",
  category: "anxiety_thinking",
  type: "primary",
  duration_days: 7,
  expected_daily_minutes: "5-10",
  target_audience: "بالغين (18 سنة فأكثر) يلاحظون تفكير متكرر لا ينتهي بقرار",
  contraindications: "ليست بديلاً عن تقييم الوسواس القهري أو الصدمة — عند أفكار قهرية أو صور صادمة أو خطر، وجّه لتقييم متخصص بدل الاستمرار",
  release_status: "review_required",
  subscription_tier: "plus",
  pacing_mode: "daily",
  goals: ["ملاحظة الفرق بين التفكير المنتج للقرار والتفكير المكرر", "تعلّم أخذ مسافة من الأفكار بدل مجادلتها قسراً"],
  linked_cbt_tools: ["understand_cycle", "solve_problem", "check_thought"],
  customization_rules: { allow_step_shrink: true, allow_skip_optional: true },
  integration_points: { sand: true, compass: true, plan: true },
  completion_rules: "تكتمل الرحلة بعد اليوم السابع، بغض النظر عن تخطي أي خطوة اختيارية",
  content_version: "1.0.0",
  clinical_review_status: "review_required",
  reviewer_id: null,
  reviewed_at: null,
  content_provenance: "original_marsa",
  license_status: "original",
  cautions: [
    "هذي الرحلة ما تغني عن تقييم الوسواس القهري أو الصدمة.",
    "لو عندك أفكار قهرية أو صور صادمة تتكرر عليك، راجع مختص. ولو حسّيت بخطر اضغط «أحتاج مساعدة عاجلة».",
  ],
  days: [
    {
      day_number: 1, title: "متى يصبح التفكير دوامة؟",
      opening: "أهلاً بأول يوم من رحلة الخروج من دوامة التفكير.",
      learning: "فيه فرق بين تفكير ينتج قرار أو فهم جديد، وتفكير يعيد نفس السؤال بدون ما يوصلك لشي — هذا الثاني هو الاجترار.",
      reflection: { questions: ["وش الموقف اللي انشغلت فيه فكرياً اليوم أو أمس؟"], required: [true] },
      practice: { type: "internal_exercise", instructions: "سجّل الموقف، الفكرة اللي جتك، وقد ايش استمريت منشغل فيها." },
      daily_action: { text: "اكتب الموقف والفكرة ومدة الانشغال التقريبية بها.", editable: true, optional: false },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 2, title: "اكتشف محفزات الدوامة",
      opening: "أمس لاحظت موقف. اليوم نبحث عن الأنماط اللي تسبقه.",
      learning: "فيه أوقات ومواقف ومشاعر معينة تكون سبب شائع تبدأ بعدها الدوامة — معرفتها يسهّل ملاحظتها بدري.",
      reflection: { questions: ["وش الوقت أو الموقف اللي يسبق دوامة التفكير عندك غالباً؟"], required: [true] },
      practice: { type: "internal_exercise", instructions: "ابنِ خريطة بسيطة: محفز ← فكرة ← شعور ← سلوك." },
      daily_action: { text: "دوّن خريطتك الشخصية للمحفز والفكرة والشعور والسلوك.", editable: true, optional: false },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 3, title: "هل توجد مشكلة قابلة للحل؟",
      opening: "مو كل تفكير متكرر نفس الشي — بعضه مشكلة عملية، وبعضه سؤال بدون إجابة الآن.",
      learning: "التمييز بين مشكلة تقدر تتحرك تجاهها الآن، وسؤال افتراضي ما له حل فوري، أول خطوة تكسر الدوامة.",
      reflection: { questions: ["الفكرة اللي تدور بذهنك — فيها خطوة عملية تقدر تسويها، أو هي أقرب لسؤال بدون إجابة الآن؟"], required: [true] },
      practice: { type: "cbt_tool_practice", toolId: "solve_problem", instructions: "لو كانت مشكلة عملية، افتح \"حلّها خطوة بخطوة\". لو كانت افتراضية، احفظها وانتقل للاحتواء." },
      daily_action: { text: "حدد: مشكلة عملية أو سؤال افتراضي — واكتب قرارك.", editable: true, optional: false },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 4, title: "عد إلى الحاضر",
      opening: "تغيير التركيز عن الفكرة مو إنكار للمشكلة — هو استراحة مؤقتة.",
      learning: "تغيير بؤرة انتباهك للحظة ما يعني تجاهل المشكلة، بس يعطيك مساحة تفكر بوضوح أكثر بعدها.",
      reflection: { questions: ["وش شي حولك الحين تقدر تلاحظه بحواسك؟ (اختياري)"], required: [false] },
      practice: { type: "internal_exercise", instructions: "تأريض حسي قصير — لاحظ خمسة أشياء حولك." },
      daily_action: { text: "اختر نشاط حسي أو حركي بسيط لمدة خمس دقائق.", editable: true, optional: false },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 5, title: "خذ مسافة من الفكرة",
      opening: "الفكرة حدث ذهني يمر بذهنك — مو حقيقة مؤكدة تلقائياً.",
      learning: "بدل ما تجادل الفكرة أو تحاول تثبت خطأها، جرّب بس تلاحظها كحدث عابر: \"تأتيني الآن فكرة إني أفشل\" بدل \"أنا أفشل\".",
      reflection: { questions: ["جرّب تعيد صياغة فكرة متكررة عندك بنفس الأسلوب."], required: [true] },
      practice: { type: "internal_exercise", instructions: "أعد صياغة الفكرة بإضافة \"تأتيني الآن فكرة إن...\" بدايتها." },
      daily_action: { text: "اكتب الفكرة بصياغتها الجديدة.", editable: true, optional: false },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 6, title: "موعد للتفكير المقصود",
      opening: "لو فكرة معينة تلح عليك بإلحاح، خصص لها وقت بدل ما تحاربها طول اليوم.",
      learning: "تخصيص وقت قصير ومحدد للعودة للموضوع (لو لزم) يقلل الحاجة تفكر فيه بقية اليوم.",
      reflection: { questions: ["وش وقت قصير بيومك تقدر تخصصه لو احتجت ترجع للموضوع؟"], required: [true] },
      practice: { type: "structured_choice", instructions: "اختر وقت محدد قصير (5-10 دقائق) بيومك لو احتجت ترجع للفكرة." },
      daily_action: { text: "دوّن الفكرة لو جتك خارج وقتها، وارجع لنشاطك الحالي.", editable: true, optional: true },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 7, title: "خطة الخروج من الدوامة",
      opening: "وصلت لآخر يوم. اليوم نبني خطتك للتعرف على الدوامة والخروج منها بسرعة أكبر.",
      learning: "معرفة علاماتك المبكرة، وأداتين تعود لهما، أفضل من محاولة تتذكر كل شي من الصفر كل مرة.",
      reflection: { questions: ["قارن حالك بين بداية الرحلة ونهايتها — وش تغيّر؟"], required: [true] },
      practice: { type: "summary_card", instructions: "مراجعة شاملة لأيام الرحلة." },
      daily_action: { text: "حدد علاماتك المبكرة، واختر أداتين ترجع لهما، ومتى تتحول الفكرة لمشكلة عملية.", editable: true, optional: false },
      check_out: { type: "self_rating" },
      safety_and_referral: { silent: false, text: "لو استمرت الدوامة بقوة أو صاحبتها أفكار قهرية أو صور مزعجة متكررة، يفيدك تتواصل مع مختص." },
    },
  ],
};

const JOURNEY_ORGANIZE_ANXIETY = {
  journey_key: "organize_daily_anxiety",
  name: "تنظيم القلق اليومي",
  description: "تساعدك على ترتيب القلق، والتمييز بين ما يمكنك فعله وما يحتاج إلى احتواء.",
  category: "anxiety_thinking",
  type: "primary",
  duration_days: 7,
  expected_daily_minutes: "5-10",
  target_audience: "بالغين (18 سنة فأكثر) يحسّون بقلق يومي متكرر",
  contraindications: "ليست علاجاً لنوبات الهلع أو الوسواس القهري أو اضطراب ما بعد الصدمة — لا تطلب من المستخدم مواجهة خوف خطر أو موقف غير آمن",
  release_status: "review_required",
  subscription_tier: "plus",
  pacing_mode: "daily",
  goals: ["فهم دورة القلق (فكرة مستقبلية → توتر → بحث عن يقين → راحة مؤقتة)", "التمييز بين قلق قابل للحل وقلق افتراضي يحتاج احتواء"],
  linked_cbt_tools: ["understand_cycle", "solve_problem", "check_thought"],
  customization_rules: { allow_step_shrink: true, allow_skip_optional: true },
  integration_points: { sand: true, compass: true, plan: true },
  completion_rules: "تكتمل الرحلة بعد اليوم السابع، بغض النظر عن تخطي أي خطوة اختيارية",
  content_version: "1.0.0",
  clinical_review_status: "review_required",
  reviewer_id: null,
  reviewed_at: null,
  content_provenance: "original_marsa",
  license_status: "original",
  cautions: [
    "هذي الرحلة مو علاج لنوبات الهلع أو الوسواس أو اضطراب ما بعد الصدمة.",
    "ما نطلب منك تواجه خوف خطر أو موقف غير آمن.",
  ],
  days: [
    {
      day_number: 1, title: "افهم دورة القلق",
      opening: "أهلاً بأول يوم من رحلة تنظيم القلق اليومي.",
      learning: "دورة القلق الشائعة: فكرة مستقبلية ← توتر ← بحث عن يقين أو تجنب ← راحة مؤقتة ← قلق متجدد. فهمها أول خطوة لكسرها.",
      reflection: { questions: ["وش فكرة مستقبلية تسبب لك توتر متكرر هالفترة؟"], required: [true] },
      practice: { type: "cbt_tool_practice", toolId: "understand_cycle", instructions: "افتح \"افهم الحلقة\" وطبّقها على موقف قلق قريب." },
      daily_action: { text: "لاحظ مرة واحدة اليوم متى دخلت بدورة القلق هذي.", editable: true, optional: false },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 2, title: "قابل للحل أم افتراضي؟",
      opening: "مو كل قلق يحتاج حل فوري — بعضه يحتاج احتواء بس.",
      learning: "سؤال بسيط يفرز نوع القلق: فيه خطوة عملية تقدر تسويها خلال 7 أيام؟",
      reflection: { questions: ["فيه خطوة عملية تقدر تسويها بخصوص هالقلق خلال 7 أيام؟"], required: [true] },
      practice: { type: "cbt_tool_practice", toolId: "solve_problem", instructions: "لو نعم، افتح \"حلّها خطوة بخطوة\". لو لا، احفظ القلق لوقت مخصص (يوم 4)." },
      daily_action: { text: "دوّن قرارك: قابل للحل الآن، أو يحتاج احتواء.", editable: true, optional: false },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 3, title: "هدّئ الجسد أولاً",
      opening: "أحياناً الجسد يحتاج يهدأ قبل ما العقل يقدر يفكر بوضوح.",
      learning: "تمرين تنفس أو تأريض بسيط يقلل التوتر الجسدي، وهذا يسهّل باقي خطوات اليوم.",
      reflection: { questions: [], required: [] },
      practice: { type: "audio", instructions: "جرّب تمرين التنفس الموجود بالتطبيق." },
      daily_action: { text: "سجّل توترك قبل التمرين وبعده من 0 إلى 10 (الانخفاض مو شرط نجاح).", editable: true, optional: false },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 4, title: "وقت مخصص للقلق",
      opening: "بدل ما تحارب القلق طول اليوم، خصص له وقت محدد.",
      learning: "اختيار وقت نهاري قصير (مو قبل النوم مباشرة) للقلق يقلل انتشاره على باقي يومك — بدون ما يكون قمع أو منع للتفكير.",
      reflection: { questions: ["وش وقت نهاري مناسب تخصصه للقلق؟"], required: [true] },
      practice: { type: "structured_choice", instructions: "اختر وقت قصير نهاري محدد (مو قبل النوم)." },
      daily_action: { text: "دوّن القلق اللي جاك اليوم، وأجّل مناقشته للوقت المحدد.", editable: true, optional: false },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 5, title: "افحص التوقع",
      opening: "القلق غالباً توقع لأسوأ سيناريو — يستاهل نفس فحص أي فكرة ثانية.",
      learning: "فحص التوقع القلق يساعدك تلقى احتمال أكثر توازناً، وخطوة احتياطية واقعية لو صار.",
      reflection: { questions: ["وش التوقع القلق اللي يدور بذهنك؟"], required: [true] },
      practice: { type: "cbt_tool_practice", toolId: "check_thought", instructions: "افتح \"افحص الفكرة\" لهذا التوقع." },
      daily_action: { text: "اكتب احتمال متوازن وخطوة احتياطية واقعية.", editable: true, optional: false },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 6, title: "خطوة تحت سيطرتك",
      opening: "التركيز على اللي تقدر تتحكم فيه يقلل الشعور بالعجز.",
      learning: "اختيار فعل صغير بنطاق سيطرتك أفضل من طلب طمأنة متكرر من الآخرين — وهذا مو تمرين تعرّض سريري، بس خطوة عملية بسيطة.",
      reflection: { questions: ["وش فعل صغير بنطاق سيطرتك تقدر تسويه اليوم؟"], required: [true] },
      practice: { type: "internal_exercise", instructions: "اختر فعل واحد صغير بنطاق سيطرتك بدل طلب الطمأنة." },
      daily_action: { text: "نفّذ الفعل اللي اخترته.", editable: true, optional: false },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 7, title: "خريطة التعامل مع القلق",
      opening: "وصلت لآخر يوم. اليوم نبني خريطتك الشخصية للتعامل مع القلق.",
      learning: "خريطة بسيطة توضح: وش أسوي لو قابل للحل؟ وش أسوي لو افتراضي؟ متى أستخدم التهدئة؟ ومتى أطلب مختص؟",
      reflection: { questions: ["قارن حالك بين بداية الرحلة ونهايتها — وش تغيّر؟"], required: [true] },
      practice: { type: "summary_card", instructions: "مراجعة شاملة لأيام الرحلة." },
      daily_action: { text: "أكمل خريطتك: قابل للحل / افتراضي / وقت التهدئة / وقت طلب مختص.", editable: true, optional: false },
      check_out: { type: "self_rating" },
      safety_and_referral: { silent: false, text: "لو القلق مستمر بشدة أو يأثر على حياتك اليومية بشكل كبير، يفيدك تتواصل مع مختص." },
    },
  ],
};

const JOURNEY_BALANCED_SLEEP = {
  journey_key: "balanced_sleep",
  name: "نوم أكثر اتزاناً",
  description: "تساعدك على فهم عادات نومك وبناء روتين أكثر اتساقاً وهدوءاً.",
  category: "sleep",
  type: "primary",
  duration_days: 10,
  expected_daily_minutes: "5-10",
  target_audience: "بالغين (18 سنة فأكثر) يبون يحسّنون روتين نومهم",
  contraindications: "ما تنفّذ قيود نوم (sleep restriction) أو علاج CBT-I كامل بدون بروتوكول سريري — عند انخفاض الحاجة للنوم مع طاقة مرتفعة غير معتادة، سلوك اندفاعي، شخير شديد/اختناق، أو نعاس خطر، وجّه لتقييم طبي",
  release_status: "review_required",
  subscription_tier: "plus",
  pacing_mode: "daily",
  goals: ["فهم نمط نومك الحالي بدون تشخيص ذاتي للأرق", "بناء روتين نوم أكثر اتساقاً بخطوات صغيرة قابلة للاستمرار"],
  linked_cbt_tools: [],
  customization_rules: { allow_step_shrink: true, allow_skip_optional: true },
  integration_points: { sand: true, compass: true, plan: true },
  completion_rules: "تكتمل الرحلة بعد اليوم العاشر، بغض النظر عن تخطي أي خطوة اختيارية",
  content_version: "1.0.0",
  clinical_review_status: "review_required",
  reviewer_id: null,
  reviewed_at: null,
  content_provenance: "original_marsa",
  license_status: "original",
  cautions: [
    "لا تقلّل ساعات نومك عمداً كطريقة علاج إلا بإشراف مختص.",
    "راجع طبيب لو صرت تحتاج نوم أقل بكثير مع طاقة أو اندفاع غير معتاد، أو عندك شخير شديد أو اختناق، أو نعاس خطير وقت القيادة.",
  ],
  days: [
    {
      day_number: 1, title: "افهم نمط نومك",
      opening: "أهلاً بأول يوم من رحلة نوم أكثر اتزاناً.",
      learning: "قبل أي تغيير، نراجع نمط نومك الحالي كما هو — بدون أي تشخيص ذاتي للأرق.",
      reflection: { questions: ["وش وقت نومك واستيقاظك التقريبي آخر أسبوع؟"], required: [true] },
      practice: { type: "review_previous", instructions: "راجع تسجيلات نومك الأخيرة بالتطبيق إن وُجدت." },
      daily_action: { text: "دوّن وقت نومك واستيقاظك الفعلي الليلة.", editable: true, optional: false },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 2, title: "إيقاع يومك",
      opening: "نومك الليلة يتأثر بإيقاع نهارك كامل.",
      learning: "ثبات وقت الاستيقاظ، والتعرض للضوء، والنشاط بالنهار، كلها تساعد جسمك يعرف متى ينام ومتى يصحى.",
      reflection: { questions: [], required: [] },
      practice: { type: "structured_choice", instructions: "اختر خطوة واحدة تدعم إيقاعك: وقت استيقاظ ثابت، ضوء صباحي، أو نشاط نهاري." },
      daily_action: { text: "نفّذ الخطوة اللي اخترتها اليوم.", editable: true, optional: false },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 3, title: "روتين التهدئة",
      opening: "روتين هادئ قبل النوم يرسل لجسمك إشارة إنه وقت الراحة قرّب.",
      learning: "روتين قصير من 20 إلى 40 دقيقة قبل النوم يكفي — بدون إلزام أو مثالية.",
      reflection: { questions: ["وش نشاط هادئ تحب تسويه قبل النوم؟"], required: [true] },
      practice: { type: "internal_exercise", instructions: "صمّم روتين قصير قبل النوم يناسب وقتك." },
      daily_action: { text: "جرّب روتينك الجديد الليلة.", editable: true, optional: false },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 4, title: "بيئة النوم",
      opening: "المكان اللي تنام فيه يأثر على جودة نومك بقد ما يأثر روتينك.",
      learning: "الضوء، الضوضاء، الحرارة، الراحة، والخصوصية كلها عوامل تستاهل مراجعة — تعديل واحد بس يكفي نبدأ فيه.",
      reflection: { questions: ["وش شي بغرفة نومك تحب تعدّله؟"], required: [true] },
      practice: { type: "internal_exercise", instructions: "راجع الضوء والضوضاء والحرارة والراحة والخصوصية بغرفتك." },
      daily_action: { text: "اختر تعديل واحد بس ونفّذه.", editable: true, optional: false },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 5, title: "المنبهات والعادات المسائية",
      opening: "بعض العادات المسائية تأثر على النوم أكثر مما نتوقع.",
      learning: "الكافيين، الوجبات الثقيلة، النيكوتين، والنشاط المتأخر — معلومة عامة تثقيفية، مو نصيحة طبية شخصية.",
      reflection: { questions: [], required: [] },
      practice: { type: "knowledge", instructions: "راجع عاداتك المسائية بخصوص الكافيين والوجبات والنشاط." },
      daily_action: { text: "لاحظ عادة مسائية واحدة تقدر تعدّلها (اختياري).", editable: true, optional: true },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 6, title: "الشاشات والانتقال للنوم",
      opening: "الشاشات جزء من حياتنا — الهدف حد واقعي، مو حظر كامل.",
      learning: "حد واقعي لاستخدام الشاشات قبل النوم أسهل تلتزم فيه من قرار حظر كامل.",
      reflection: { questions: ["وش حد واقعي تقدر تلتزم فيه لاستخدام الشاشات قبل النوم؟"], required: [true] },
      practice: { type: "structured_choice", instructions: "اختر حد واقعي لاستخدام الشاشات قبل النوم." },
      daily_action: { text: "جرّب الحد اللي اخترته الليلة.", editable: true, optional: false },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 7, title: "القلق قبل النوم",
      opening: "أفكار الغد كثير توقفنا عن النوم بسهولة.",
      learning: "تدوين الأمور اللي لازم تسويها بكرة، أو تخصيص وقت قلق مبكر بالنهار، يقلل من ازدحام هالأفكار وقت النوم.",
      reflection: { questions: [], required: [] },
      practice: { type: "internal_exercise", instructions: "دوّن أمور الغد القابلة للفعل قبل النوم." },
      daily_action: { text: "جرّب تدوين قائمة الغد أو تمرين تهدئة قصير الليلة.", editable: true, optional: false },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 8, title: "لا تحوّل النوم إلى اختبار",
      opening: "مراقبة الساعة والضغط على نفسك تنام أحياناً تخلّيك أكثر يقظة.",
      learning: "لو ما قدرت تنام، اترك محاولة \"إجبار\" النوم، وسوّ نشاط هادئ لين تحس بنعاس حقيقي — بدون أي بروتوكول حرمان نوم.",
      reflection: { questions: [], required: [] },
      practice: { type: "knowledge", instructions: "تعرّف على فكرة \"عدم تحويل النوم لاختبار\"." },
      daily_action: { text: "لو صار تعذر بالنوم، جهّز نشاط هادئ بديل بدل مراقبة الساعة (اختياري).", editable: true, optional: true },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 9, title: "ماذا أفعل بعد ليلة صعبة؟",
      opening: "ليلة نوم صعبة تصير أحياناً — المهم كيف تتعامل مع اليوم اللي بعدها.",
      learning: "خطة نهار مرنة بدون تعويضات كبيرة غير مدروسة (زي نوم نهاري طويل جداً) تساعدك ترجع لإيقاعك أسرع.",
      reflection: { questions: [], required: [] },
      practice: { type: "internal_exercise", instructions: "خطط ليوم مرن بعد ليلة نوم صعبة." },
      daily_action: { text: "دوّن خطتك المرنة ليوم بعد نوم قليل.", editable: true, optional: false },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: false, text: "لو بتقود أو تسوي مهمة تحتاج تركيز عالي وأنت شديد النعاس، خذ راحة قبل ما تكمل — سلامتك أهم." },
    },
    {
      day_number: 10, title: "خطة نومك الشخصية",
      opening: "وصلت لآخر يوم. اليوم نجمع كل شي بخطة تكمّل فيها.",
      learning: "عادتين أو ثلاث قابلتين للاستمرار أفضل من قائمة طويلة تتعثر فيها بسرعة.",
      reflection: { questions: ["قارن نومك بين بداية الرحلة ونهايتها — وش تغيّر؟"], required: [true] },
      practice: { type: "summary_card", instructions: "مراجعة شاملة لأيام الرحلة." },
      daily_action: { text: "اختر عادتين إلى ثلاث تبيها تستمر عليها.", editable: true, optional: false },
      check_out: { type: "self_rating" },
      safety_and_referral: { silent: false, text: "لو مشاكل نومك مستمرة وتأثر بشكل كبير على حياتك اليومية، يفيدك تراجع مختص نوم أو طبيب." },
    },
  ],
};

const JOURNEY_INNER_CRITIC = {
  journey_key: "inner_critic",
  name: "التعامل مع الناقد الداخلي",
  description: "تساعدك على ملاحظة النقد الذاتي وبناء استجابة أكثر توازناً واحتراماً.",
  category: "emotions_self",
  type: "primary",
  duration_days: 7,
  expected_daily_minutes: "5-10",
  target_audience: "بالغين (18 سنة فأكثر) يلاحظون نقد ذاتي متكرر ومزعج",
  contraindications: "ليست بديلاً عن دعم متخصص عند عار شديد مرتبط بصدمة أو إيذاء النفس — وجّه لمختص عند ظهور هذي المؤشرات",
  release_status: "review_required",
  subscription_tier: "plus",
  pacing_mode: "daily",
  goals: ["ملاحظة صوت الناقد الداخلي والفرق بين الحقيقة والحكم العام", "بناء استجابة أكثر توازناً واحتراماً للذات"],
  linked_cbt_tools: ["check_thought"],
  customization_rules: { allow_step_shrink: true, allow_skip_optional: true },
  integration_points: { sand: true, compass: true, plan: true },
  completion_rules: "تكتمل الرحلة بعد اليوم السابع، بغض النظر عن تخطي أي خطوة اختيارية",
  content_version: "1.0.0",
  clinical_review_status: "review_required",
  reviewer_id: null, reviewed_at: null,
  content_provenance: "original_marsa", license_status: "original",
  cautions: [
    "ما نطلب منك تقنع نفسك بعبارات إيجابية ما تصدّقها.",
    "لو تحس بعار شديد مرتبط بصدمة، راجع مختص. ولو فكرت تؤذي نفسك اضغط «أحتاج مساعدة عاجلة» الآن.",
  ],
  days: [
    {
      day_number: 1, title: "تعرّف إلى صوت الناقد",
      opening: "أهلاً بأول يوم من رحلة التعامل مع الناقد الداخلي.",
      learning: "كلنا عندنا صوت داخلي ينتقدنا أحياناً. أول خطوة نلاحظه، مو نتجاهله ولا نصدقه بشكل تلقائي.",
      reflection: { questions: ["وش العبارة اللي قلتها لنفسك مؤخراً؟", "وش السياق اللي ظهرت فيه؟"], required: [true, true] },
      practice: { type: "internal_exercise", instructions: "سجّل العبارة النقدية والموقف اللي ظهرت فيه بالضبط." },
      daily_action: { text: "اكتب العبارة والسياق بدون أي تعديل أو تلطيف.", editable: true, optional: false },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 2, title: "ما الذي يشغله؟",
      opening: "الناقد الداخلي عادة يظهر بمحفزات معينة.",
      learning: "خطأ، مقارنة بالآخرين، خوف من الرفض، أو توقعات عالية من النفس — كلها محفزات شائعة. ما نحاول نعرف أصل طفولي أو صدمة، بس نلاحظ النمط الحالي.",
      reflection: { questions: ["أي محفز من هذي يشبه موقفك: خطأ، مقارنة، رفض، أو توقعات عالية؟"], required: [true] },
      practice: { type: "internal_exercise", instructions: "حدد المحفز الأقرب لموقفك من الخيارات الأربعة." },
      daily_action: { text: "اكتب كيف ظهر هذا المحفز اليوم أو بالأيام الأخيرة.", editable: true, optional: false },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 3, title: "أثر النقد عليك",
      opening: "النقد الداخلي ما يبقى بالفكرة بس — له أثر على مشاعرك وتصرفاتك.",
      learning: "خريطة بسيطة (فكرة ← شعور ← سلوك ← نتيجة) تساعدك تشوف أثر النقد بوضوح أكثر.",
      reflection: { questions: ["بعد العبارة النقدية، وش الشعور اللي جاك؟ ووش سويت بعده؟"], required: [true] },
      practice: { type: "internal_exercise", instructions: "ابنِ خريطة: الفكرة النقدية ← الشعور ← السلوك ← النتيجة." },
      daily_action: { text: "دوّن خريطتك.", editable: true, optional: false },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 4, title: "افحص الحكم",
      opening: "مو كل شي يقوله الناقد حقيقة — بعضه حكم عام غير دقيق.",
      learning: "الفرق بين حقيقة محددة («تأخرت اليوم») وحكم عام على الذات («أنا فاشل دايماً») مهم جداً.",
      reflection: { questions: ["أي جزء من عبارتك النقدية حقيقة محددة، وأي جزء حكم عام؟"], required: [true] },
      practice: { type: "cbt_tool_practice", toolId: "check_thought", instructions: "افتح \"افحص الفكرة\" وطبّقها على العبارة النقدية." },
      daily_action: { text: "اكتب الحقيقة المحددة منفصلة عن الحكم العام.", editable: true, optional: false },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 5, title: "ماذا ستقول لشخص تحبه؟",
      opening: "أحياناً أسهل نكون رحماء مع الآخرين أكثر من أنفسنا.",
      learning: "لو صديق تحبه قال نفس العبارة عن نفسه، وش كنت بترد عليه؟ هذا الرد يقدر يصير نموذج لردك على نفسك.",
      reflection: { questions: ["وش كنت بتقول لصديق تحبه لو قال هذي العبارة عن نفسه؟"], required: [true] },
      practice: { type: "internal_exercise", instructions: "اكتب رد يحفظ المسؤولية بدون إهانة الذات." },
      daily_action: { text: "اكتب ردك الكامل.", editable: true, optional: false },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 6, title: "لغة تحفز بدل أن تهدم",
      opening: "طريقة صياغة الفكرة تأثر على استجابتك لها.",
      learning: "\"أنا فاشل\" حكم عام يهدم. \"تأخرت هالمرة، وأقدر أظبط وقتي المرة الجاية\" وصف لموقف مع خطوة تصحيح — نفس الحقيقة، صياغة مختلفة.",
      reflection: { questions: ["حوّل عبارتك النقدية لوصف موقف مع خطوة تصحيح."], required: [true] },
      practice: { type: "internal_exercise", instructions: "أعد صياغة العبارة النقدية بأسلوب وصفي مع خطوة تصحيح." },
      daily_action: { text: "اكتب الصياغة الجديدة.", editable: true, optional: false },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 7, title: "ردك الشخصي على الناقد",
      opening: "وصلت لآخر يوم. اليوم نبني بطاقتك الشخصية للرد على الناقد.",
      learning: "بطاقة بسيطة بأربع خطوات: ألاحظ النقد، أحدد الحقيقة، أختار خطوة، وأعامل نفسي باحترام.",
      reflection: { questions: ["قارن حالك بين بداية الرحلة ونهايتها — وش تغيّر؟"], required: [true] },
      practice: { type: "summary_card", instructions: "مراجعة شاملة لأيام الرحلة." },
      daily_action: { text: "اكتب بطاقتك الشخصية بأربع خطواتها.", editable: true, optional: false },
      check_out: { type: "self_rating" },
      safety_and_referral: { silent: false, text: "لو النقد الذاتي مستمر بقوة أو مرتبط بعار شديد أو صدمة، يفيدك تتواصل مع مختص." },
    },
  ],
};

const JOURNEY_SOLVE_PROBLEM = {
  journey_key: "solve_problem_step_by_step",
  name: "حل المشكلات خطوة بخطوة",
  description: "تساعدك على فصل المشكلة عن القلق وتحويلها إلى خطوات يمكن تنفيذها.",
  category: "decisions_problems",
  type: "primary",
  duration_days: 7,
  expected_daily_minutes: "5-10",
  target_audience: "بالغين (18 سنة فأكثر) يواجهون مشكلة عملية محددة",
  contraindications: "غير مخصصة لمشاكل طبية أو قانونية أو مالية عالية المخاطر تحتاج مختص مباشر",
  release_status: "review_required",
  subscription_tier: "plus",
  pacing_mode: "daily",
  goals: ["تعلّم فصل المشكلة عن القلق المصاحب لها", "بناء قالب شخصي لحل المشكلات يقدر يعود له لاحقاً"],
  linked_cbt_tools: ["solve_problem"],
  customization_rules: { allow_step_shrink: true, allow_skip_optional: true },
  integration_points: { sand: true, compass: true, plan: true },
  completion_rules: "تكتمل الرحلة بعد اليوم السابع، بغض النظر عن تخطي أي خطوة اختيارية",
  content_version: "1.0.0",
  clinical_review_status: "review_required",
  reviewer_id: null, reviewed_at: null,
  content_provenance: "original_marsa", license_status: "original",
  cautions: ["هذي الرحلة تعلّم مهارة عامة لحل المشكلات، ما تصلح لقرارات طبية أو قانونية أو مالية عالية المخاطر."],
  days: [
    {
      day_number: 1, title: "حدد المشكلة بدقة",
      opening: "أهلاً بأول يوم من رحلة حل المشكلات خطوة بخطوة.",
      learning: "صياغة المشكلة بدقة أول خطوة لحلها — بدل ما تبقى إحساس عام بالضيق، نحولها لجملة واضحة وقابلة للملاحظة.",
      reflection: { questions: ["وش المشكلة اللي تشغلك بالضبط؟"], required: [true] },
      practice: { type: "internal_exercise", instructions: "اكتب المشكلة بصياغة واضحة وقابلة للملاحظة، بعيداً عن التعميم." },
      daily_action: { text: "اكتب صياغة المشكلة النهائية.", editable: true, optional: false },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 2, title: "ما الذي يقع ضمن سيطرتك؟",
      opening: "مو كل جزء من المشكلة تقدر تتحكم فيه.",
      learning: "فصل الجزء اللي بيدك عن الجزء اللي مو بيدك يوفر طاقة كبيرة ويقلل الإحباط.",
      reflection: { questions: ["أي جزء من هذي المشكلة يقع ضمن قدرتك على التأثير؟"], required: [true] },
      practice: { type: "internal_exercise", instructions: "حدد الجزء اللي تقدر تأثر فيه فعلاً." },
      daily_action: { text: "اكتب الجزء اللي بيدك.", editable: true, optional: false },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 3, title: "حدد نتيجة واقعية",
      opening: "معرفة وش تبي تصل له يوجّه باقي الرحلة.",
      learning: "نتيجة واقعية ومحددة أسهل تتحرك تجاهها من هدف غامض أو مثالي.",
      reflection: { questions: ["وش النتيجة الواقعية اللي تبي توصل لها؟"], required: [true] },
      practice: { type: "internal_exercise", instructions: "اكتب نتيجة واقعية ومحددة." },
      daily_action: { text: "اكتب النتيجة اللي حددتها.", editable: true, optional: false },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 4, title: "ولّد عدة خيارات دون تقييم مبكر",
      opening: "كثرة الخيارات تفتح مجال أوسع من الحل الأول اللي يجيك بذهنك.",
      learning: "بهذي الخطوة، الكمية أهم من الكمال — لا تقيّم أي خيار الحين، بس اكتب كل شي يخطر لك.",
      reflection: { questions: [], required: [] },
      practice: { type: "cbt_tool_practice", toolId: "solve_problem", instructions: "افتح \"حلّها خطوة بخطوة\" وابدأ بمرحلة توليد الخيارات." },
      daily_action: { text: "اكتب أكبر عدد ممكن من الخيارات بدون تقييم.", editable: true, optional: false },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 5, title: "قارن الفوائد والعوائق والجهد",
      opening: "الحين وقت نقيّم الخيارات اللي جمعناها أمس.",
      learning: "لكل خيار: وش الفائدة، وش العائق، وقد ايش الجهد المطلوب. هذي المقارنة تسهّل الاختيار.",
      reflection: { questions: [], required: [] },
      practice: { type: "review_previous", instructions: "راجع الخيارات اللي كتبتها أمس، وقيّم كل واحد." },
      daily_action: { text: "اكتب أي خيار يناسب ظروفك الآن.", editable: true, optional: false },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 6, title: "نفّذ الخطوة الأولى وراجعها",
      opening: "الخطة بدون تنفيذ تبقى بس فكرة.",
      learning: "خطوة أولى صغيرة ومحددة تحوّل الخيار اللي اخترته لفعل حقيقي.",
      reflection: { questions: ["ماذا؟ متى؟ وين بتنفذ خطوتك الأولى؟"], required: [true] },
      practice: { type: "internal_exercise", instructions: "حدد الخطوة الأولى بدقة، ونفّذها لو قدرت." },
      daily_action: { text: "اكتب كيف كانت الخطوة الأولى (أو خطتك لتنفيذها).", editable: true, optional: false },
      check_out: { type: "helpfulness" },
      safety_and_referral: { silent: true, text: null },
    },
    {
      day_number: 7, title: "أنشئ قالبك الشخصي لحل المشكلات",
      opening: "وصلت لآخر يوم. اليوم نبني قالبك الشخصي تقدر ترجع له لأي مشكلة جاية.",
      learning: "نفس الخطوات اللي مريت فيها (حدد المشكلة، سيطرتك، النتيجة، الخيارات، المقارنة، التنفيذ) تصلح لأي مشكلة تانية.",
      reflection: { questions: ["قارن حالك بين بداية الرحلة ونهايتها — وش تغيّر؟"], required: [true] },
      practice: { type: "summary_card", instructions: "مراجعة شاملة لأيام الرحلة." },
      daily_action: { text: "اكتب قالبك الشخصي المختصر لحل المشكلات.", editable: true, optional: false },
      check_out: { type: "self_rating" },
      safety_and_referral: { silent: false, text: "لو المشكلة معقدة أو خارج سيطرتك بشكل كبير، يفيدك تستشير مختص مناسب." },
    },
  ],
};

const JOURNEY_UNDERSTAND_EMOTIONS = {
  journey_key: "understand_your_emotions",
  name: "افهم مشاعرك",
  description: "تساعدك على توسيع مفرداتك العاطفية وفهم ما تحاول مشاعرك الإشارة إليه.",
  category: "emotions_self",
  type: "primary", duration_days: 7, expected_minutes: "5-10",
  expected_daily_minutes: "5-10",
  target_audience: "بالغين (18 سنة فأكثر) يبون يفهمون مشاعرهم بوضوح أكثر",
  contraindications: "لا تُفسَّر المشاعر بوصفها حقيقة مؤكدة يجب اتباعها، ولا خطأ يجب التخلص منه",
  release_status: "review_required", subscription_tier: "plus", pacing_mode: "daily",
  goals: ["توسيع مفردات المشاعر بدل الاكتفاء بكلمات عامة", "فهم الفرق بين الشعور والاحتياج والتصرف"],
  linked_cbt_tools: ["understand_cycle"],
  customization_rules: { allow_step_shrink: true, allow_skip_optional: true },
  integration_points: { sand: true, compass: true, plan: true },
  completion_rules: "تكتمل الرحلة بعد اليوم السابع، بغض النظر عن تخطي أي خطوة اختيارية",
  content_version: "1.0.0", clinical_review_status: "review_required", reviewer_id: null, reviewed_at: null,
  content_provenance: "original_marsa", license_status: "original",
  cautions: ["مشاعرك معلومة تستاهل الانتباه: مو أمر لازم تتبعه، ولا خطأ لازم تتخلص منه."],
  days: [
    { day_number: 1, title: "وسّع مفردات المشاعر", opening: "أهلاً بأول يوم من رحلة افهم مشاعرك.", learning: "أحياناً نقول \"تعبان\" أو \"مضايق\" بس، بينما فيه كلمات أدق تصف نفس الإحساس بشكل أوضح.", reflection: { questions: ["وش الشعور اللي تحس فيه الآن؟ جرّب تدقق بالكلمة أكثر من المعتاد."], required: [true] }, practice: { type: "feelings_list", instructions: "اختر من قائمة المشاعر أقرب كلمة لإحساسك الحالي." }, daily_action: { text: "اكتب الكلمة اللي اخترتها ولماذا هي أدق من الكلمة العامة اللي كنت بتستخدمها.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 2, title: "لاحظ إشارات الجسد", opening: "المشاعر ما تبقى بالذهن بس — لها إشارات بالجسم.", learning: "شد بالعضلات، خفقان، ثقل، أو حرارة — كلها طرق يتكلم فيها جسمك عن مشاعرك.", reflection: { questions: ["وين تحس هذا الشعور بجسدك؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "امسح جسدك بهدوء من فوق لتحت ولاحظ أي إشارة." }, daily_action: { text: "اكتب الإشارة الجسدية اللي لاحظتها.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 3, title: "ما الموقف والفكرة المصاحبان؟", opening: "كل شعور عادة له موقف وفكرة مرتبطة فيه.", learning: "معرفة الموقف والفكرة يساعدك تفهم من وين جا الشعور، بدل ما يظل غامض.", reflection: { questions: ["وش الموقف اللي سبق هذا الشعور؟", "وش الفكرة اللي مرّت بذهنك؟"], required: [true, true] }, practice: { type: "internal_exercise", instructions: "اربط الشعور بالموقف والفكرة اللي سبقته." }, daily_action: { text: "اكتب الموقف والفكرة.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 4, title: "ماذا تحاول المشاعر أن تشير إليه؟", opening: "المشاعر غالباً رسائل، مو أعداء.", learning: "الخوف قد يشير لخطر محتمل، والحزن لخسارة، والغضب لحد اتخرق — بدون ما يكون هذا تفسير مؤكد دايماً.", reflection: { questions: ["وش ممكن يكون هذا الشعور يحاول يقول لك إياه؟ (تأمّل، مو قاعدة ثابتة)"], required: [false] }, practice: { type: "internal_exercise", instructions: "تأمّل بهدوء بالرسالة المحتملة وراء الشعور." }, daily_action: { text: "اكتب أي احتمال خطر لك ببالك (اختياري).", editable: true, optional: true }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 5, title: "فرّق بين الشعور والتصرف", opening: "تحس بشي ما يعني لازم تتصرف فيه فوراً.", learning: "الشعور والتصرف اثنين منفصلين — تقدر تحس بغضب مثلاً وتختار كيف تتصرف بهدوء.", reflection: { questions: ["وش كان تصرفك المعتاد وقت هذا الشعور؟ وهل هو الوحيد الممكن؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "اكتب تصرفك المعتاد، وتصرف بديل ممكن." }, daily_action: { text: "اكتب البديل اللي فكرت فيه.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 6, title: "ما الاحتياج أو القيمة الموجودة؟", opening: "خلف كل شعور غالباً احتياج أو قيمة تهمك.", learning: "معرفة الاحتياج (زي الأمان، التقدير، الراحة) يوجّهك لخطوة أنسب من مجرد رد فعل.", reflection: { questions: ["وش الاحتياج أو القيمة اللي يمثلها هذا الشعور بالنسبة لك؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "حدد الاحتياج أو القيمة الأقرب." }, daily_action: { text: "اكتب الاحتياج اللي حددته.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 7, title: "أنشئ خريطتك الشخصية", opening: "وصلت لآخر يوم. اليوم نجمع كل شي بخريطة شخصية.", learning: "خريطة بسيطة تربط الشعور بالموقف والاحتياج والاستجابة المفيدة تسهّل عليك المرات الجاية.", reflection: { questions: ["قارن حالك بين بداية الرحلة ونهايتها — وش تغيّر؟"], required: [true] }, practice: { type: "summary_card", instructions: "مراجعة شاملة لأيام الرحلة." }, daily_action: { text: "اكتب خريطتك الشخصية المختصرة.", editable: true, optional: false }, check_out: { type: "self_rating" }, safety_and_referral: { silent: false, text: "لو مشاعرك تحس إنها زايدة عليك بشكل مستمر، يفيدك تتواصل مع مختص." } },
  ],
};

const JOURNEY_STRONG_EMOTIONS = {
  journey_key: "handling_strong_emotions",
  name: "التعامل مع المشاعر القوية",
  description: "يساعدك تتعرف على موجة الانفعال القوي، وتتوقف قبل ما تتصرف باندفاع.",
  category: "emotions_self",
  type: "primary", duration_days: 7, expected_daily_minutes: "5-10",
  target_audience: "بالغين (18 سنة فأكثر) يمرون بموجات انفعال قوية أحياناً",
  contraindications: "ليست بروتوكولاً علاجياً كاملاً ولا بديلاً عن علاج DBT حقيقي — لا تُستخدم أثناء أزمة إيذاء النفس، استخدم مسار الأمان مباشرة بدل الرحلة بهذي الحالة",
  release_status: "review_required", subscription_tier: "plus", pacing_mode: "daily",
  goals: ["التعرف على موجة الانفعال قبل ما تتصاعد", "بناء حقيبة تهدئة شخصية آمنة"],
  linked_cbt_tools: ["understand_cycle"],
  customization_rules: { allow_step_shrink: true, allow_skip_optional: true },
  integration_points: { sand: true, compass: true, plan: true },
  completion_rules: "تكتمل الرحلة بعد اليوم السابع، بغض النظر عن تخطي أي خطوة اختيارية",
  content_version: "1.0.0", clinical_review_status: "review_required", reviewer_id: null, reviewed_at: null,
  content_provenance: "original_marsa", license_status: "original",
  cautions: ["لا تستخدم هذي الرحلة كبديل لعلاج معتمد (مثل DBT).", "لو تمر بأزمة الآن أو تفكر تؤذي نفسك، اضغط «أحتاج مساعدة عاجلة» قبل أي رحلة."],
  days: [
    { day_number: 1, title: "تعرّف إلى موجة الانفعال", opening: "أهلاً بأول يوم من رحلة التعامل مع المشاعر القوية.", learning: "الانفعالات القوية غالباً تجي كموجة: تبدأ، تصعد، توصل لذروة، وبعدين تهبط — حتى لو ما سويت شي.", reflection: { questions: ["وش آخر موقف حسّيت فيه بموجة انفعال قوي؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "تذكّر آخر موجة انفعال ولاحظ كيف بدأت وتصاعدت." }, daily_action: { text: "اكتب وصف الموجة اللي تذكرتها.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 2, title: "توقف، لاحظ، ثم اختر", opening: "بين الشعور والتصرف فيه مساحة صغيرة تقدر تستخدمها.", learning: "توقف لحظة، لاحظ وش يصير بداخلك، وبعدين اختر تصرفك — بدل رد فعل تلقائي.", reflection: { questions: [], required: [] }, practice: { type: "internal_exercise", instructions: "جرّب تمرين: توقف، لاحظ، اختر — بموقف اليوم." }, daily_action: { text: "اكتب كيف كانت التجربة (اختياري).", editable: true, optional: true }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 3, title: "تأريض الجسد والحواس", opening: "لما الانفعال يكون قوي، الجسد والحواس تساعدك ترجع للحاضر.", learning: "تمرين تأريض بسيط (لاحظ 5 أشياء تشوفها، 4 تسمعها، 3 تلمسها) يهدّي الجهاز العصبي بسرعة.", reflection: { questions: [], required: [] }, practice: { type: "internal_exercise", instructions: "جرّب تمرين تأريض حسي بسيط." }, daily_action: { text: "سجّل كيف حسّيت بعد التمرين (اختياري).", editable: true, optional: true }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 4, title: "اسمح بالمشاعر دون تصرف اندفاعي", opening: "تقدر تحس بشي قوي بدون ما تضطر تتصرف فيه فوراً.", learning: "السماح للمشاعر إنها توجد وتمر، بدل قمعها أو التصرف فيها فوراً، مهارة تحتاج تمرين.", reflection: { questions: ["وش تصرف اندفاعي اعتدت تسويه وقت انفعال قوي؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "لاحظ التصرف الاندفاعي المعتاد بدون حكم على نفسك." }, daily_action: { text: "اكتب التصرف اللي لاحظته.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 5, title: "افحص الاندفاع والنتائج", opening: "قبل ما تتصرف باندفاع، تقدر تفحص وش بيصير قصير المدى وطويل المدى.", learning: "سؤال بسيط: وش نتيجة هذا التصرف بعد ساعة؟ وبعد أسبوع؟ يساعدك تشوف الصورة كاملة.", reflection: { questions: ["وش نتيجة هذا الاندفاع بعد ساعة؟ وبعد أسبوع؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "قارن النتيجة قصيرة وطويلة المدى للتصرف الاندفاعي." }, daily_action: { text: "اكتب المقارنة.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 6, title: "جهز حقيبة تهدئة شخصية", opening: "أفضل وقت تجهز فيه أدواتك هو قبل ما تحتاجها.", learning: "حقيبة تهدئة شخصية (أشياء، أصوات، أو أفعال تهدّيك) جاهزة تسهّل عليك وقت الموجة القادمة.", reflection: { questions: ["وش 3 أشياء تهدّيك عادة؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "اكتب قائمة حقيبة التهدئة الشخصية." }, daily_action: { text: "اكتب قائمتك.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 7, title: "خطة التعامل مع الموجة القادمة", opening: "وصلت لآخر يوم. اليوم نبني خطتك للموجة القادمة.", learning: "خطة بسيطة: وش أسوي أول ما ألاحظ الموجة، وش بأستخدم من حقيبتي، ومتى أطلب مساعدة.", reflection: { questions: ["قارن حالك بين بداية الرحلة ونهايتها — وش تغيّر؟"], required: [true] }, practice: { type: "summary_card", instructions: "مراجعة شاملة لأيام الرحلة." }, daily_action: { text: "اكتب خطتك الكاملة، بما فيها متى تطلب المساعدة.", editable: true, optional: false }, check_out: { type: "self_rating" }, safety_and_referral: { silent: false, text: "لو الموجات الانفعالية قوية ومتكررة أو مصحوبة بأفكار إيذاء النفس، تواصل مع مختص أو استخدم مسار الأمان بالتطبيق فوراً." } },
  ],
};

const JOURNEY_START_DESPITE_PROCRASTINATION = {
  journey_key: "start_despite_procrastination",
  name: "ابدأ رغم التسويف",
  description: "يساعدك تفهم دائرة التسويف وتبدأ بخطوات صغيرة بدون انتظار الشعور بالاستعداد الكامل.",
  category: "change_direction",
  type: "primary", duration_days: 7, expected_daily_minutes: "5-10",
  target_audience: "بالغين (18 سنة فأكثر) يواجهون تسويف متكرر بمهمة معينة",
  contraindications: "ليست بديلاً عن تقييم اضطراب انتباه أو تنظيم تنفيذي إن كان التسويف شديداً وواسع الأثر",
  release_status: "review_required", subscription_tier: "plus", pacing_mode: "daily",
  goals: ["فهم دائرة التسويف والراحة المؤقتة", "بناء خطة بدء تتكرر على مهمة حقيقية"],
  linked_cbt_tools: ["understand_cycle", "check_thought", "activate_day"],
  customization_rules: { allow_step_shrink: true, allow_skip_optional: true },
  integration_points: { sand: true, compass: true, plan: true },
  completion_rules: "تكتمل الرحلة بعد اليوم السابع، بغض النظر عن تخطي أي خطوة اختيارية",
  content_version: "1.0.0", clinical_review_status: "review_required", reviewer_id: null, reviewed_at: null,
  content_provenance: "original_marsa", license_status: "original",
  cautions: [],
  days: [
    { day_number: 1, title: "افهم دائرة التسويف", opening: "أهلاً بأول يوم من رحلة ابدأ رغم التسويف.", learning: "التسويف يعطي راحة مؤقتة، بس القلق يرجع أقوى بعدين — دائرة تتكرر لو ما فهمناها.", reflection: { questions: ["وش المهمة اللي تسوّف فيها هالفترة؟"], required: [true] }, practice: { type: "cbt_tool_practice", toolId: "understand_cycle", instructions: "افتح \"افهم الحلقة\" وطبّقها على مهمة تسوّف فيها." }, daily_action: { text: "اكتب المهمة اللي اخترتها للرحلة كاملة.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 2, title: "حدد أصغر بداية مرئية", opening: "البداية الكبيرة تخوّف. البداية الصغيرة أسهل تبدأها.", learning: "\"أصغر بداية مرئية\" يعني خطوة تقدر تشوف نتيجتها خلال دقائق، مو المشروع كامل.", reflection: { questions: ["وش أصغر بداية مرئية لهذي المهمة؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "صغّر المهمة لأصغر بداية ممكنة." }, daily_action: { text: "اكتب البداية المصغّرة.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 3, title: "استخدم وقتاً قصيراً محدداً", opening: "وقت قصير ومحدد أسهل تلتزم فيه من التزام مفتوح.", learning: "خصص 10 أو 15 دقيقة بس للمهمة — تقدر توقف بعدها لو ما تبي تكمل.", reflection: { questions: [], required: [] }, practice: { type: "internal_exercise", instructions: "خصص وقت قصير محدد للعمل على المهمة." }, daily_action: { text: "اكتب كم دقيقة اشتغلت وكيف كانت التجربة.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 4, title: "افحص أفكار الكمال والخوف من الخطأ", opening: "أحياناً اللي يوقفنا مو المهمة نفسها، فكرة الكمال أو الخوف من الخطأ.", learning: "فكرة زي \"لازم أسويها صح من أول مرة\" تزيد التسويف. فحصها يخفف الضغط.", reflection: { questions: ["وش فكرة الكمال أو الخوف اللي توقفك عن البدء؟"], required: [true] }, practice: { type: "cbt_tool_practice", toolId: "check_thought", instructions: "افتح \"افحص الفكرة\" لهذي الفكرة." }, daily_action: { text: "اكتب فكرة متوازنة بديلة.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 5, title: "عدّل البيئة وقلل الاحتكاك", opening: "بيئتك تأثر على سهولة البدء بقد ما تأثر إرادتك.", learning: "تقليل خطوات البدء (فتح الملف مسبقاً، ترتيب المكان) يقلل \"الاحتكاك\" ويسهّل البدء.", reflection: { questions: ["وش تعديل بسيط بالبيئة يقلل عوائق البدء؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "اختر تعديل واحد بالبيئة يقلل الاحتكاك." }, daily_action: { text: "نفّذ التعديل ودوّنه.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 6, title: "راجع ما ساعدك دون لوم", opening: "خمسة أيام مرّت. وقت نراجع بدون لوم للنفس.", learning: "التركيز على اللي نفع فعلاً أهم من جلد الذات على اللي ما اشتغل.", reflection: { questions: ["أي خطوة من الأيام الماضية ساعدتك أكثر؟"], required: [true] }, practice: { type: "review_previous", instructions: "راجع أيامك الماضية بدون حكم على نفسك." }, daily_action: { text: "اكتب اللي ساعدك أكثر.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 7, title: "أنشئ خطة بدء تتكرر", opening: "وصلت لآخر يوم. اليوم نبني خطة بدء تقدر تستخدمها بأي مهمة تانية.", learning: "نفس الخطوات (أصغر بداية، وقت قصير، تقليل الاحتكاك) تصلح لأي مهمة تسوّف فيها لاحقاً.", reflection: { questions: ["قارن حالك بين بداية الرحلة ونهايتها — وش تغيّر؟"], required: [true] }, practice: { type: "summary_card", instructions: "مراجعة شاملة لأيام الرحلة." }, daily_action: { text: "اكتب خطة البدء الشخصية اللي تقدر تكررها.", editable: true, optional: false }, check_out: { type: "self_rating" }, safety_and_referral: { silent: false, text: "لو التسويف واسع الأثر على حياتك اليومية بشكل كبير ومستمر، يفيدك تراجع مختص." } },
  ],
};

const JOURNEY_CLEARER_BOUNDARIES = {
  journey_key: "clearer_boundaries",
  name: "حدود أكثر وضوحاً",
  description: "يساعدك تحدد وتوصل حدودك الشخصية باحترام ووضوح، بدون مواجهة إلزامية.",
  category: "relationships_boundaries",
  type: "primary", duration_days: 10, expected_daily_minutes: "5-10",
  target_audience: "بالغين (18 سنة فأكثر) يبون يوضحون حدودهم بعلاقاتهم",
  contraindications: "عند وجود عنف أو سيطرة أو تهديد، لا تُستخدم الرحلة كمواجهة إلزامية — التوجيه لموارد السلامة أولوية",
  release_status: "review_required", subscription_tier: "plus", pacing_mode: "daily",
  goals: ["فهم الفرق بين الطلب والحد والتهديد", "بناء خطة حدود شخصية قابلة للتطبيق"],
  linked_cbt_tools: ["check_thought"],
  customization_rules: { allow_step_shrink: true, allow_skip_optional: true },
  integration_points: { sand: true, compass: true, plan: true },
  completion_rules: "تكتمل الرحلة بعد اليوم العاشر، بغض النظر عن تخطي أي خطوة اختيارية",
  content_version: "1.0.0", clinical_review_status: "review_required", reviewer_id: null, reviewed_at: null,
  content_provenance: "original_marsa", license_status: "original",
  cautions: ["عند وجود عنف أو سيطرة أو تهديد بعلاقتك، لا تواجه الشخص بطريقة قد تزيد الخطر — انتقل لموارد السلامة والدعم بدل هذي الرحلة."],
  days: [
    { day_number: 1, title: "ما الحدود وما الذي ليست عليه؟", opening: "أهلاً بأول يوم من رحلة حدود أكثر وضوحاً.", learning: "الحدود مو عقاب أو قطيعة — هي وضوح حول وش تقبله ووش لا يناسبك.", reflection: { questions: ["وش موقف حسّيت فيه إن حدك اتخرق مؤخراً؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "تأمّل بالفرق بين الحد والعقاب." }, daily_action: { text: "اكتب الموقف اللي فكرت فيه.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 2, title: "اكتشف احتياجاتك وحدود طاقتك", opening: "معرفة احتياجاتك أول خطوة لتحديد حدودك.", learning: "طاقتك، وقتك، وراحتك النفسية كلها موارد محدودة تستاهل حماية.", reflection: { questions: ["وش المجال اللي طاقتك فيه محدودة هالفترة؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "حدد مجال واحد تحتاج فيه حد أوضح." }, daily_action: { text: "اكتب المجال اللي حددته.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 3, title: "فرّق بين الطلب والحد والتهديد", opening: "الثلاثة مختلفين، وخلطهم يصعّب التواصل.", learning: "الطلب: \"ممكن تسوي كذا؟\". الحد: \"أنا ما بسوي كذا\". التهديد: يتضمن عاقبة على الطرف الثاني. الحدود الصحية أقرب للنوع الثاني.", reflection: { questions: ["حاول تصوغ موقفك كحد (مو طلب ولا تهديد)."], required: [true] }, practice: { type: "internal_exercise", instructions: "صغ نفس الموقف بثلاث طرق: طلب، حد، تهديد — ولاحظ الفرق." }, daily_action: { text: "اكتب صياغة الحد اللي وصلت لها.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 4, title: "تعامل مع الذنب المتوقع", opening: "غالباً تحس بذنب أول ما تحدد حد — وهذا متوقع ومو دليل إنك غلطان.", learning: "الذنب المؤقت وقت وضع حد صحي شي طبيعي، ما يعني إنك سويت شي خطأ.", reflection: { questions: ["وش الفكرة اللي تسبب لك ذنب وقت تحدد حد؟"], required: [true] }, practice: { type: "cbt_tool_practice", toolId: "check_thought", instructions: "افتح \"افحص الفكرة\" لفكرة الذنب هذي." }, daily_action: { text: "اكتب فكرة متوازنة بديلة.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 5, title: "استخدم صيغة «سأفعل / لن أستطيع»", opening: "التركيز على تصرفك أنت أسهل من محاولة التحكم بتصرف الطرف الثاني.", learning: "\"أنا بسوي كذا\" أو \"أنا ما بقدر أسوي كذا\" أوضح وأهدأ من محاولة تغيير سلوك الآخر مباشرة.", reflection: { questions: ["صغ حدك بصيغة \"سأفعل / لن أستطيع\"."], required: [true] }, practice: { type: "internal_exercise", instructions: "أعد صياغة الحد بصيغة تركّز على تصرفك أنت." }, daily_action: { text: "اكتب الصياغة النهائية.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 6, title: "تدرّب على موقف منخفض المخاطر", opening: "أفضل تجرب مهارة جديدة بموقف بسيط قبل الموقف الأصعب.", learning: "اختيار موقف منخفض المخاطر يبني ثقتك قبل ما تواجه موقف أهم.", reflection: { questions: [], required: [] }, practice: { type: "internal_exercise", instructions: "اختر موقف بسيط تتدرب فيه على قول حدك." }, daily_action: { text: "اكتب كيف كانت التجربة (اختياري).", editable: true, optional: true }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 7, title: "قل «لا» باحترام ووضوح", opening: "قول \"لا\" ما يحتاج تبرير طويل ولا اعتذار زايد.", learning: "\"لا\" واضحة ومحترمة كافية — بدون ما تحتاج تدافع عنها بشكل مبالغ فيه.", reflection: { questions: [], required: [] }, practice: { type: "internal_exercise", instructions: "تدرب على صياغة \"لا\" واضحة ومحترمة." }, daily_action: { text: "اكتب صياغتك.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 8, title: "تعامل مع الضغط أو التفاوض", opening: "أحياناً الطرف الثاني يحاول يضغط أو يفاوض على حدك.", learning: "تكرار حدك بهدوء (بدون تصعيد ولا تراجع كامل) طريقة فعالة للتعامل مع الضغط.", reflection: { questions: ["كيف بترد لو حد ضغط عليك تتراجع عن حدك؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "جهّز رد هادئ لو حصل ضغط أو تفاوض." }, daily_action: { text: "اكتب ردك المُجهَّز.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 9, title: "راجع الأمان", opening: "قبل ما تطبق حد بعلاقة معينة، وقفة مهمة حول الأمان.", learning: "لو فيه عنف أو سيطرة أو تهديد بالعلاقة، وضع الحد بنفسك قد يزيد الخطر — الأمان أولوية دايماً.", reflection: { questions: ["هل تحس إن العلاقة اللي بتطبق فيها الحد آمنة؟"], required: [true] }, practice: { type: "safety_redirect", instructions: "لو في أي شك بالأمان، توقف هنا وراجع موارد الدعم بدل المتابعة وحدك." }, daily_action: { text: "اكتب تقييمك للأمان بصدق.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: false, text: "لو في أي مؤشر عنف أو سيطرة أو تهديد، لا تواجه الشخص بمفردك — تواصل مع جهة دعم موثوقة أو مختص فوراً." } },
    { day_number: 10, title: "اكتب خطة حدودك الشخصية", opening: "وصلت لآخر يوم. اليوم نجمع كل شي بخطة قابلة للتطبيق.", learning: "خطة حدود واضحة تشمل: الحد نفسه، صياغته، والرد المُجهَّز لو صار ضغط.", reflection: { questions: ["قارن حالك بين بداية الرحلة ونهايتها — وش تغيّر؟"], required: [true] }, practice: { type: "summary_card", instructions: "مراجعة شاملة لأيام الرحلة." }, daily_action: { text: "اكتب خطة حدودك الشخصية الكاملة.", editable: true, optional: false }, check_out: { type: "self_rating" }, safety_and_referral: { silent: false, text: "لو وضع حدودك يتضمن أي خطر حقيقي عليك، تواصل مع مختص أو جهة دعم قبل أي خطوة." } },
  ],
};

const JOURNEY_COMMUNICATE_BETTER = {
  journey_key: "communicate_better",
  name: "تواصل بصورة أفضل",
  description: "يساعدك تبني محادثة أوضح: تصف الموقف، تسمّي احتياجك، وتطلب طلب واضح.",
  category: "relationships_boundaries",
  type: "primary", duration_days: 7, expected_daily_minutes: "5-10",
  target_audience: "بالغين (18 سنة فأكثر) يبون يحسّنون طريقة تواصلهم بعلاقاتهم",
  contraindications: "ليست بديلاً عن علاج زوجي أو أسري عند وجود نزاع عميق أو متكرر",
  release_status: "review_required", subscription_tier: "plus", pacing_mode: "daily",
  goals: ["وصف الموقف بدون اتهام أو تفسير نوايا", "بناء طلب واضح وقابل للإجابة"],
  linked_cbt_tools: [],
  customization_rules: { allow_step_shrink: true, allow_skip_optional: true },
  integration_points: { sand: true, compass: true, plan: true },
  completion_rules: "تكتمل الرحلة بعد اليوم السابع، بغض النظر عن تخطي أي خطوة اختيارية",
  content_version: "1.0.0", clinical_review_status: "review_required", reviewer_id: null, reviewed_at: null,
  content_provenance: "original_marsa", license_status: "original",
  cautions: [],
  days: [
    { day_number: 1, title: "حدد هدف المحادثة", opening: "أهلاً بأول يوم من رحلة تواصل بصورة أفضل.", learning: "قبل أي محادثة صعبة، معرفة هدفك منها يوجّه كل شي بعدها.", reflection: { questions: ["وش المحادثة اللي تحتاج تسويها، ووش هدفك منها؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "حدد المحادثة وهدفها بوضوح." }, daily_action: { text: "اكتب هدفك من هذي المحادثة.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 2, title: "صف ما حدث دون اتهام", opening: "وصف الموقف بحياد أسهل يسمعه الطرف الثاني من وصف فيه اتهام.", learning: "\"تأخرت 20 دقيقة\" وصف. \"أنت ما تحترم وقتي\" اتهام وتفسير نوايا. الفرق مهم.", reflection: { questions: ["صف الموقف بحياد، بدون اتهام أو تفسير نوايا."], required: [true] }, practice: { type: "internal_exercise", instructions: "أعد صياغة الموقف بوصف حيادي." }, daily_action: { text: "اكتب الوصف الحيادي.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 3, title: "سمِّ شعورك واحتياجك", opening: "التعبير عن شعورك واحتياجك يوضح موقفك بدون ما يكون هجوم.", learning: "\"حسّيت بالإهمال، واحتجت أشعر إني أولوية\" أوضح من \"أنت دايماً تهملني\".", reflection: { questions: ["وش شعورك واحتياجك بهذا الموقف؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "اكتب شعورك واحتياجك بصيغة \"حسّيت... واحتجت...\"." }, daily_action: { text: "اكتب الصياغة.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 4, title: "اطلب طلباً واضحاً وقابلاً للإجابة", opening: "طلب محدد أسهل يُلبّى من طلب غامض.", learning: "\"ممكن تخبرني لو بتتأخر؟\" طلب واضح. \"لازم تتغير\" طلب غامض صعب التنفيذ.", reflection: { questions: ["وش الطلب المحدد اللي تبي تطلبه؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "صغ طلبك بشكل محدد وقابل للتنفيذ." }, daily_action: { text: "اكتب طلبك النهائي.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 5, title: "استمع واعكس ما فهمته", opening: "التواصل الجيد اتجاهين — الاستماع بنفس أهمية الكلام.", learning: "إعادة ما فهمته للطرف الثاني (\"يعني تقصد كذا؟\") يقلل سوء الفهم بشكل كبير.", reflection: { questions: [], required: [] }, practice: { type: "internal_exercise", instructions: "تدرب على إعادة صياغة ما تسمعه من الطرف الثاني." }, daily_action: { text: "اكتب كيف تخطط تطبق هذا بمحادثتك (اختياري).", editable: true, optional: true }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 6, title: "خذ توقفاً آمناً عند التصعيد", opening: "أحياناً أفضل شي تسويه بمحادثة متصاعدة هو توقف مؤقت.", learning: "\"أبي نوقف الحديث شوي ونرجع له بعدين\" جملة تحمي المحادثة من التصعيد.", reflection: { questions: ["وش جملة توقف تقدر تستخدمها لو المحادثة تصاعدت؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "جهّز جملة توقف آمنة لو صار تصعيد." }, daily_action: { text: "اكتب جملتك.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 7, title: "اكتب سيناريو محادثة حقيقية", opening: "وصلت لآخر يوم. اليوم نجمع كل شي بسيناريو لمحادثة حقيقية.", learning: "دمج الوصف الحيادي والشعور والاحتياج والطلب الواضح بسيناريو واحد يجهّزك فعلياً.", reflection: { questions: ["قارن حالك بين بداية الرحلة ونهايتها — وش تغيّر؟"], required: [true] }, practice: { type: "summary_card", instructions: "مراجعة شاملة لأيام الرحلة." }, daily_action: { text: "اكتب سيناريو محادثتك الكامل وخطتها.", editable: true, optional: false }, check_out: { type: "self_rating" }, safety_and_referral: { silent: false, text: "لو المحادثة تتعلق بعلاقة فيها نمط ضغط أو خوف متكرر، يفيدك تستشير مختص قبل المتابعة." } },
  ],
};

const JOURNEY_GETTING_CLOSER = {
  journey_key: "getting_closer_to_others",
  name: "الاقتراب من الآخرين",
  description: "دعم من يشعر بالوحدة أو الانسحاب لبناء تواصل تدريجي وآمن، بدون علاج للقلق الاجتماعي.",
  category: "relationships_boundaries",
  type: "primary", duration_days: 7, expected_daily_minutes: "5-10",
  target_audience: "بالغين (18 سنة فأكثر) يحسّون بالوحدة أو الانسحاب الاجتماعي",
  contraindications: "ليست علاجاً للقلق الاجتماعي — لا تشجّع تواصلاً مع شخص غير آمن",
  release_status: "review_required", subscription_tier: "plus", pacing_mode: "daily",
  goals: ["بناء تواصل تدريجي ومنخفض المخاطر", "التخطيط لخطوتين اجتماعيتين واقعيتين"],
  linked_cbt_tools: ["check_thought"],
  customization_rules: { allow_step_shrink: true, allow_skip_optional: true },
  integration_points: { sand: true, compass: true, plan: true },
  completion_rules: "تكتمل الرحلة بعد اليوم السابع، بغض النظر عن تخطي أي خطوة اختيارية",
  content_version: "1.0.0", clinical_review_status: "review_required", reviewer_id: null, reviewed_at: null,
  content_provenance: "original_marsa", license_status: "original",
  cautions: ["هذي الرحلة مو علاج للقلق الاجتماعي.", "تواصل مع ناس تحس معهم بالأمان فقط."],
  days: [
    { day_number: 1, title: "ارسم دائرة الأشخاص حولك", opening: "أهلاً بأول يوم من رحلة الاقتراب من الآخرين.", learning: "معرفة مين موجود بحياتك فعلاً (حتى لو التواصل قليل) نقطة بداية مفيدة.", reflection: { questions: ["مين الأشخاص الموجودين بحياتك حالياً، حتى لو التواصل قليل؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "ارسم دائرة بسيطة للأشخاص حولك." }, daily_action: { text: "اكتب أسماء أو أوصاف الأشخاص اللي فكرت فيهم.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 2, title: "حدد ما يجعل التواصل صعباً", opening: "معرفة العائق يسهّل التعامل معه.", learning: "الخوف من الرفض، قلة الوقت، أو نسيان كيف تبدأ — كلها عوائق شائعة وقابلة للتخفيف.", reflection: { questions: ["وش أكبر عائق يوقفك عن التواصل؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "حدد العائق الأقرب لموقفك." }, daily_action: { text: "اكتب العائق اللي حددته.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 3, title: "اختر تواصلاً صغيراً ومنخفض المخاطر", opening: "التواصل الكبير يخوّف. التواصل الصغير أسهل تبدأه.", learning: "رسالة قصيرة أو تعليق بسيط تواصل منخفض المخاطر يبني الثقة تدريجياً.", reflection: { questions: [], required: [] }, practice: { type: "internal_exercise", instructions: "اختر شخص وطريقة تواصل صغيرة ومنخفضة المخاطر." }, daily_action: { text: "اكتب اللي اخترته.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 4, title: "حضّر بداية محادثة بسيطة", opening: "بداية جاهزة تقلل التردد وقت الحاجة.", learning: "جملة بسيطة (سؤال، تعليق، أو دعوة صغيرة) تكفي تبدأ محادثة.", reflection: { questions: ["وش جملة بسيطة تقدر تبدأ فيها محادثة؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "جهّز جملة بداية محادثة." }, daily_action: { text: "اكتب جملتك.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 5, title: "تدرب على الأخذ والعطاء", opening: "محادثة صحية فيها توازن بين الكلام والاستماع.", learning: "سؤال متابعة بسيط بعد ما تشارك شي يخلي المحادثة متوازنة ومو أحادية.", reflection: { questions: [], required: [] }, practice: { type: "internal_exercise", instructions: "جرّب تواصلك المصغّر مع سؤال متابعة." }, daily_action: { text: "اكتب كيف كانت التجربة (اختياري).", editable: true, optional: true }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 6, title: "راجع التجربة دون حكم شامل", opening: "تجربة واحدة ما تحدد كل شي.", learning: "لو التواصل ما جا زي ما تتوقع، هذا مو دليل إنك «فاشل اجتماعياً» — بس تجربة وحدة.", reflection: { questions: ["كيف كانت تجربتك؟ بدون حكم شامل على نفسك."], required: [true] }, practice: { type: "cbt_tool_practice", toolId: "check_thought", instructions: "لو طلعت فكرة حكم شامل («أنا فاشل اجتماعياً»)، افتح «افحص الفكرة»." }, daily_action: { text: "اكتب مراجعتك للتجربة.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 7, title: "خطط لخطوتين اجتماعيتين واقعيتين", opening: "وصلت لآخر يوم. اليوم نخطط لخطوتين تقدر تسويهم قريب.", learning: "خطوتين واقعيتين وصغيرتين أفضل من هدف كبير يصعب الالتزام فيه.", reflection: { questions: ["قارن حالك بين بداية الرحلة ونهايتها — وش تغيّر؟"], required: [true] }, practice: { type: "summary_card", instructions: "مراجعة شاملة لأيام الرحلة." }, daily_action: { text: "اكتب خطوتين اجتماعيتين واقعيتين تنوي تسويهم.", editable: true, optional: false }, check_out: { type: "self_rating" }, safety_and_referral: { silent: false, text: "لو الوحدة أو الانعزال يأثر على حياتك بشكل كبير ومستمر، يفيدك تتواصل مع مختص." } },
  ],
};

const JOURNEY_ADAPT_TO_CHANGE = {
  journey_key: "adapt_to_change",
  name: "التكيف مع التغيير",
  description: "يساعدك تتعامل مع تغيير كبير بحياتك بدون إنكار الفقد أو إجبار نفسك على إيجابية زايدة.",
  category: "change_direction",
  type: "primary", duration_days: 10, expected_daily_minutes: "5-10",
  target_audience: "بالغين (18 سنة فأكثر) يمرون بتغيير كبير بحياتهم",
  contraindications: "ليست بديلاً عن دعم الحزن المعقد أو الفقد الشديد — التكيف هنا مو نسيان ولا إنكار",
  release_status: "review_required", subscription_tier: "plus", pacing_mode: "daily",
  goals: ["فصل ما تقدر تأثر فيه عما لا تقدر", "بناء خطة للأسابيع القادمة تحترم مشاعرك المختلطة"],
  linked_cbt_tools: ["check_thought", "solve_problem"],
  customization_rules: { allow_step_shrink: true, allow_skip_optional: true },
  integration_points: { sand: true, compass: true, plan: true },
  completion_rules: "تكتمل الرحلة بعد اليوم العاشر، بغض النظر عن تخطي أي خطوة اختيارية",
  content_version: "1.0.0", clinical_review_status: "review_required", reviewer_id: null, reviewed_at: null,
  content_provenance: "original_marsa", license_status: "original",
  cautions: ["ما نطلب منك تكون إيجابي غصب بعد فقد أو حزن ثقيل.", "التكيف هنا مو نسيان ولا إنكار للتجربة."],
  days: [
    { day_number: 1, title: "سمِّ التغيير", opening: "أهلاً بأول يوم من رحلة التكيف مع التغيير.", learning: "كل تغيير فيه شي فقدته وشي كسبته، حتى لو التغيير كان اختياري.", reflection: { questions: ["وش فقدته بهذا التغيير؟", "وش كسبته؟"], required: [true, true] }, practice: { type: "internal_exercise", instructions: "اكتب التغيير اللي تمر فيه بوضوح." }, daily_action: { text: "اكتب الفقد والكسب.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 2, title: "افصل ما تستطيع التأثير فيه", opening: "مو كل جزء من التغيير بيدك.", learning: "فصل الجزء اللي بيدك عن الجزء اللي مو بيدك يوفر طاقة كبيرة.", reflection: { questions: ["وش الجزء من هذا التغيير اللي تقدر تأثر فيه؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "افصل بين القابل للتأثير وغير القابل." }, daily_action: { text: "اكتب الجزء اللي بيدك.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 3, title: "اسمح بالمشاعر المختلطة", opening: "طبيعي تحس بمشاعر متناقضة بنفس الوقت تجاه تغيير واحد.", learning: "حماس وحزن، أو راحة وذنب، ممكن يتواجدوا مع بعض — هذا مو تناقض، هذا طبيعي.", reflection: { questions: ["وش المشاعر المختلطة اللي تحس فيها تجاه هذا التغيير؟"], required: [true] }, practice: { type: "feelings_list", instructions: "اختر كل المشاعر اللي تحس فيها، حتى لو متناقضة." }, daily_action: { text: "اكتب المشاعر اللي اخترتها.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 4, title: "اختر ركيزة يومية ثابتة", opening: "وسط التغيير، شي ثابت واحد يعطي إحساس أمان.", learning: "ركيزة صغيرة (وقت قهوة، مشي قصير، مكالمة) تبقى ثابتة رغم كل التغييرات حولك.", reflection: { questions: ["وش ركيزة صغيرة تقدر تحافظ عليها ثابتة كل يوم؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "اختر ركيزة يومية بسيطة." }, daily_action: { text: "اكتب ركيزتك.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 5, title: "افحص فكرة «لن أتكيف»", opening: "أحياناً فكرة \"ما بقدر أتكيف\" تجي بقوة وسط التغيير.", learning: "فحص هذي الفكرة بتوازن، بدون إجبار نفسك على تفاؤل زايد.", reflection: { questions: [], required: [] }, practice: { type: "cbt_tool_practice", toolId: "check_thought", instructions: "افتح «افحص الفكرة» لفكرة «لن أتكيف»." }, daily_action: { text: "اكتب فكرتك المتوازنة.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 6, title: "اطلب دعماً محدداً", opening: "طلب دعم محدد أسهل يُلبّى من طلب عام.", learning: "\"ممكن تساعدني بكذا؟\" أوضح وأسهل تلبيته من \"أحتاج مساعدة\" العامة.", reflection: { questions: ["وش دعم محدد تحتاجه الحين؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "صغ طلب دعم محدد." }, daily_action: { text: "اكتب طلبك.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 7, title: "حل مشكلة عملية مرتبطة بالتغيير", opening: "غالباً وسط التغيير فيه مشكلة عملية واحدة تستاهل تركيز.", learning: "حل مشكلة عملية واحدة يعطيك إحساس تقدم وسط التغيير الكبير.", reflection: { questions: [], required: [] }, practice: { type: "cbt_tool_practice", toolId: "solve_problem", instructions: "افتح «حلّها خطوة بخطوة» لمشكلة عملية مرتبطة بالتغيير." }, daily_action: { text: "اكتب المشكلة اللي اخترتها والخطوة الأولى.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 8, title: "اكتشف ما بقي ثابتاً", opening: "رغم التغيير، فيه أجزاء من هويتك وقيمك بقت زي ما هي.", learning: "معرفة اللي ما تغيّر يعطيك إحساس استمرارية وسط التغيير.", reflection: { questions: ["وش من هويتك أو قيمك بقي ثابت رغم هذا التغيير؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "حدد ما بقي ثابتاً من هويتك وقيمك." }, daily_action: { text: "اكتب اللي بقي ثابت.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 9, title: "جرّب روتيناً جديداً صغيراً", opening: "روتين جديد صغير يساعدك تبني إحساس استقرار بالوضع الجديد.", learning: "ما نحتاج نغير كل شي دفعة، بس نجرب عنصر صغير جديد.", reflection: { questions: [], required: [] }, practice: { type: "internal_exercise", instructions: "جرّب عنصر روتين جديد صغير." }, daily_action: { text: "اكتب كيف كانت التجربة (اختياري).", editable: true, optional: true }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 10, title: "أنشئ خطة الأسابيع القادمة", opening: "وصلت لآخر يوم. اليوم نبني خطة الأسابيع القادمة.", learning: "خطة تحترم مشاعرك المختلطة، وتشمل ركيزتك اليومية ودعمك المطلوب.", reflection: { questions: ["قارن حالك بين بداية الرحلة ونهايتها — وش تغيّر؟"], required: [true] }, practice: { type: "summary_card", instructions: "مراجعة شاملة لأيام الرحلة." }, daily_action: { text: "اكتب خطة الأسابيع القادمة.", editable: true, optional: false }, check_out: { type: "self_rating" }, safety_and_referral: { silent: false, text: "لو التغيير مرتبط بفقد كبير وحسّيت إن الحزن ثقيل عليك بشكل مستمر، يفيدك تتواصل مع مختص." } },
  ],
};

const JOURNEY_LIVE_WHAT_MATTERS = {
  journey_key: "live_what_matters",
  name: "عِش ما يهمك",
  description: "يساعدك تكتشف قيمك الشخصية وتحوّلها لأفعال صغيرة يومية، بدون فرض أي قيم عليك.",
  category: "change_direction",
  type: "primary", duration_days: 7, expected_daily_minutes: "5-10",
  target_audience: "بالغين (18 سنة فأكثر) يبون يعيشون بما يتماشى مع قيمهم أكثر",
  contraindications: "لا تفرض قيماً دينية أو اجتماعية أو فردية محددة",
  release_status: "review_required", subscription_tier: "plus", pacing_mode: "daily",
  goals: ["فهم الفرق بين القيمة والهدف", "تحويل قيمة إلى فعل صغير قابل للتنفيذ"],
  linked_cbt_tools: [],
  customization_rules: { allow_step_shrink: true, allow_skip_optional: true },
  integration_points: { sand: true, compass: true, plan: true },
  completion_rules: "تكتمل الرحلة بعد اليوم السابع، بغض النظر عن تخطي أي خطوة اختيارية",
  content_version: "1.0.0", clinical_review_status: "review_required", reviewer_id: null, reviewed_at: null,
  content_provenance: "original_marsa", license_status: "original",
  cautions: ["أنت اللي تحدد قيمك. الرحلة ما تفرض عليك قيم معينة."],
  days: [
    { day_number: 1, title: "الفرق بين القيمة والهدف", opening: "أهلاً بأول يوم من رحلة عِش ما يهمك.", learning: "الهدف شي تحققه وتخلص منه (زي إنهاء مشروع). القيمة اتجاه مستمر (زي الإبداع أو العائلة) ما يخلص أبداً.", reflection: { questions: [], required: [] }, practice: { type: "knowledge", instructions: "تعرّف على الفرق بين القيمة والهدف بأمثلة." }, daily_action: { text: "اكتب مثال هدف ومثال قيمة من حياتك.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 2, title: "استكشف مجالات الحياة المهمة", opening: "القيم تظهر بمجالات مختلفة من حياتك.", learning: "العائلة، العمل، الصحة، التعلم، الروحانية — كل مجال ممكن له قيمة مختلفة تهمك.", reflection: { questions: ["أي مجالات حياة تهمك أكثر الحين؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "استعرض مجالات حياتك المختلفة." }, daily_action: { text: "اكتب المجالات اللي اخترتها.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 3, title: "اختر قيمتين حاضرتين الآن", opening: "بدل قائمة طويلة، نركز على قيمتين بس حالياً.", learning: "التركيز على قيمتين يخليك تشتغل عليهم فعلياً، بدل تشتت بين قائمة طويلة.", reflection: { questions: ["وش قيمتان تهمك أكثر بهذي المرحلة من حياتك؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "اختر قيمتين تركز عليهم هذي الرحلة." }, daily_action: { text: "اكتب القيمتين.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 4, title: "لاحظ الفجوة دون جلد للذات", opening: "أحياناً فيه فجوة بين وش يهمك ووش تسويه فعلياً — وهذا طبيعي.", learning: "ملاحظة الفجوة بدون لوم للنفس أول خطوة لتقليلها.", reflection: { questions: ["وش الفجوة اللي تلاحظها بين قيمك وأفعالك اليومية؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "لاحظ الفجوة بدون حكم على نفسك." }, daily_action: { text: "اكتب الفجوة اللي لاحظتها.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 5, title: "حوّل قيمة إلى فعل صغير", opening: "القيمة تبقى فكرة لين تتحول لفعل ملموس.", learning: "فعل صغير يومي يعبّر عن قيمتك أقوى من نية كبيرة بدون تنفيذ.", reflection: { questions: ["وش فعل صغير يعبّر عن إحدى قيمتيك؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "حوّل قيمة لفعل صغير محدد." }, daily_action: { text: "اكتب الفعل اللي اخترته.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 6, title: "تعامل مع العوائق", opening: "غالباً فيه عائق يوقفك عن العيش بقيمك.", learning: "معرفة العائق (وقت، خوف، ظروف) يساعدك تخطط حوله بدل ما يوقفك بالكامل.", reflection: { questions: ["وش أكبر عائق يوقفك عن هذا الفعل؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "حدد العائق وفكر بطريقة للتعامل معه." }, daily_action: { text: "اكتب العائق وخطتك للتعامل معه.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 7, title: "أنشئ بوصلة قيمك الشخصية", opening: "وصلت لآخر يوم. اليوم نبني بوصلة قيم شخصية.", learning: "بوصلة بسيطة تربط قيمتيك بأفعال أسبوعية تقدر تكررها.", reflection: { questions: ["قارن حالك بين بداية الرحلة ونهايتها — وش تغيّر؟"], required: [true] }, practice: { type: "summary_card", instructions: "مراجعة شاملة لأيام الرحلة." }, daily_action: { text: "اكتب بوصلة قيمك وخطوتك الأسبوعية.", editable: true, optional: false }, check_out: { type: "self_rating" }, safety_and_referral: { silent: false, text: "لو حسّيت إن حياتك بعيدة جداً عن قيمك بشكل يسبب لك ضيق كبير ومستمر، يفيدك تتواصل مع مختص." } },
  ],
};

const JOURNEY_BE_KINDER_TO_YOURSELF = {
  journey_key: "be_kinder_to_yourself",
  name: "كن أرفق بنفسك",
  description: "يساعدك تلاحظ القسوة على الذات وتبني رد أكثر رفقاً بدون التخلي عن المسؤولية.",
  category: "emotions_self",
  type: "primary", duration_days: 7, expected_daily_minutes: "5-10",
  target_audience: "بالغين (18 سنة فأكثر) يلاحظون قسوة متكررة على أنفسهم",
  contraindications: "ليست بديلاً عن دعم متخصص عند عار شديد أو نقد ذاتي شديد مرتبط بصدمة",
  release_status: "review_required", subscription_tier: "plus", pacing_mode: "daily",
  goals: ["الفصل بين المسؤولية والإهانة", "بناء صيغة شخصية تجمع الرفق والمسؤولية"],
  linked_cbt_tools: ["check_thought"],
  customization_rules: { allow_step_shrink: true, allow_skip_optional: true },
  integration_points: { sand: true, compass: true, plan: true },
  completion_rules: "تكتمل الرحلة بعد اليوم السابع، بغض النظر عن تخطي أي خطوة اختيارية",
  content_version: "1.0.0", clinical_review_status: "review_required", reviewer_id: null, reviewed_at: null,
  content_provenance: "original_marsa", license_status: "original",
  cautions: [],
  days: [
    { day_number: 1, title: "لاحظ لحظة القسوة على الذات", opening: "أهلاً بأول يوم من رحلة كن أرفق بنفسك.", learning: "أول خطوة نلاحظ متى نكون قساة على أنفسنا، قبل ما نحاول نغيّر أي شي.", reflection: { questions: ["وش آخر لحظة كنت فيها قاسي على نفسك؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "لاحظ لحظة قسوة على الذات بدون محاولة تغييرها الحين." }, daily_action: { text: "اكتب اللحظة اللي تذكرتها.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 2, title: "افصل بين المسؤولية والإهانة", opening: "تحمل المسؤولية شي، وإهانة النفس شي ثاني تماماً.", learning: "\"أخطأت وأقدر أصلحها\" مسؤولية. \"أنا غبي\" إهانة. الفرق مهم جداً.", reflection: { questions: ["حاول تصوغ موقفك كمسؤولية بدل إهانة."], required: [true] }, practice: { type: "cbt_tool_practice", toolId: "check_thought", instructions: "افتح «افحص الفكرة» للفكرة القاسية." }, daily_action: { text: "اكتب الصياغة الجديدة.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 3, title: "سمِّ الألم دون تهويل أو إنكار", opening: "الألم موجود، وما يحتاج تهويل ولا إنكار — بس اعتراف صادق.", learning: "\"هذا صعب\" اعتراف متوازن — مو مبالغة ولا تقليل.", reflection: { questions: ["وش الألم اللي تحس فيه الحين، بصياغة متوازنة؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "سمِّ الألم بصياغة متوازنة." }, daily_action: { text: "اكتب صياغتك.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 4, title: "الصعوبة جزء من الخبرة الإنسانية", opening: "أنت مو الوحيد اللي يمر بصعوبات — وهذا ما يقلل من خصوصية تجربتك.", learning: "تذكر إن الصعوبة تجربة إنسانية مشتركة يساعد يقلل الشعور بالعزلة، بدون ما يقلل من وزن تجربتك الشخصية.", reflection: { questions: [], required: [] }, practice: { type: "internal_exercise", instructions: "تأمّل بأن الصعوبة جزء من التجربة الإنسانية." }, daily_action: { text: "اكتب انطباعك (اختياري).", editable: true, optional: true }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 5, title: "اكتب رداً كأنك تخاطب من تحب", opening: "أسهل نكون رحماء مع من نحب من أنفسنا أحياناً.", learning: "لو صديق تحبه بنفس موقفك، وش كنت بتقول له؟ هذا الرد يصير نموذج لردك على نفسك.", reflection: { questions: ["وش كنت بتقول لشخص تحبه لو كان بنفس موقفك؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "اكتب رد كأنك تخاطب شخص تحبه." }, daily_action: { text: "اكتب ردك.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 6, title: "اختر فعل عناية واقعياً", opening: "العناية بالنفس مو مكافأة استهلاكية مفروضة، بس فعل بسيط يريحك فعلاً.", learning: "فعل عناية واقعي (راحة، تنظيم، تواصل) أفضل من شراء شي بدافع تعويضي.", reflection: { questions: ["وش فعل عناية واقعي تحتاجه الحين؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "اختر فعل عناية واقعي." }, daily_action: { text: "اكتب الفعل اللي اخترته.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 7, title: "أنشئ صيغتك الشخصية", opening: "وصلت لآخر يوم. اليوم نبني صيغة تجمع الرفق والمسؤولية مع بعض.", learning: "صيغة شخصية بسيطة تساعدك تكون رفيق بنفسك بدون ما تتخلى عن مسؤوليتك.", reflection: { questions: ["قارن حالك بين بداية الرحلة ونهايتها — وش تغيّر؟"], required: [true] }, practice: { type: "summary_card", instructions: "مراجعة شاملة لأيام الرحلة." }, daily_action: { text: "اكتب صيغتك الشخصية للرفق والمسؤولية.", editable: true, optional: false }, check_out: { type: "self_rating" }, safety_and_referral: { silent: false, text: "لو القسوة على النفس مستمرة بشدة أو مرتبطة بعار عميق، يفيدك تتواصل مع مختص." } },
  ],
};

const JOURNEY_MAINTAIN_PROGRESS = {
  journey_key: "maintain_what_helps",
  name: "المحافظة على ما نفعك",
  description: "يساعدك تحافظ على تقدمك وتتعرف على علامات التراجع مبكراً، بدون اعتبار يوم صعب نهاية للتقدم.",
  category: "help_maintenance",
  type: "primary", duration_days: 14, expected_daily_minutes: "5-10",
  target_audience: "بالغين (18 سنة فأكثر) حققوا تقدماً ويبون يحافظون عليه",
  contraindications: "لا تستخدم كلمة «منع الانتكاس» كضمان — الرحلة تساعد على الاستجابة المبكرة، مو ضمان عدم حدوث تراجع",
  release_status: "review_required", subscription_tier: "plus", pacing_mode: "daily",
  goals: ["التعرف على العلامات المبكرة للتراجع والمواقف المحفزة", "بناء خطة 30 يوماً مرنة قابلة للمراجعة"],
  linked_cbt_tools: [],
  customization_rules: { allow_step_shrink: true, allow_skip_optional: true },
  integration_points: { sand: true, compass: true, plan: true },
  completion_rules: "تكتمل الرحلة بعد اليوم الرابع عشر، بغض النظر عن تخطي أي خطوة اختيارية",
  content_version: "1.0.0", clinical_review_status: "review_required", reviewer_id: null, reviewed_at: null,
  content_provenance: "original_marsa", license_status: "original",
  cautions: ["الرحلة ما تضمن إنك ما تتراجع أبداً — تساعدك تنتبه للتراجع بدري وتتصرف."],
  days: [
    { day_number: 1, title: "راجع ما تغيّر وما لم يتغيّر", opening: "أهلاً بأول يوم من رحلة المحافظة على ما نفعك.", learning: "مراجعة صادقة لما تغيّر وما لم يتغيّر نقطة بداية واقعية.", reflection: { questions: ["وش تغيّر عندك؟ وش لسا زي ما هو؟"], required: [true] }, practice: { type: "review_previous", instructions: "راجع تقدمك السابق بصدق." }, daily_action: { text: "اكتب مراجعتك.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 2, title: "حدد الأدوات الأكثر فائدة", opening: "مو كل أداة جربتها نفعت بنفس الدرجة.", learning: "معرفة الأدوات اللي نفعتك فعلاً يساعدك تركز عليها بدل تشتت الجهد.", reflection: { questions: ["أي أداة أو خطوة نفعتك أكثر بالفترة الماضية؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "راجع الأدوات اللي استخدمتها وفائدتها." }, daily_action: { text: "اكتب الأدوات الأكثر فائدة.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 3, title: "حدد العلامات المبكرة للتراجع", opening: "معرفة علاماتك المبكرة تعطيك فرصة تتحرك بدري.", learning: "علامات زي قلة النوم، انسحاب اجتماعي، أو تجاهل الروتين غالباً تظهر قبل التراجع الكبير.", reflection: { questions: ["وش علاماتك المبكرة المعتادة قبل ما تحس بتراجع؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "حدد علاماتك المبكرة الشخصية." }, daily_action: { text: "اكتب علاماتك.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 4, title: "تعرّف إلى المواقف المحفزة", opening: "مواقف معينة تزيد احتمال التراجع أكثر من غيرها.", learning: "معرفة محفزاتك (ضغط، وحدة، سهر) تساعدك تستعد لها بدل ما تفاجئك.", reflection: { questions: ["وش المواقف اللي تزيد احتمال تراجعك؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "حدد مواقفك المحفزة." }, daily_action: { text: "اكتب المواقف اللي حددتها.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 5, title: "حافظ على روتين أساسي صغير", opening: "روتين أساسي صغير يبقى أساس تبني عليه حتى بالأيام الصعبة.", learning: "روتين بسيط (نوم، أكل، حركة خفيفة) أساس يحميك من انهيار كامل وقت الضغط.", reflection: { questions: [], required: [] }, practice: { type: "internal_exercise", instructions: "حدد روتين أساسي صغير تحافظ عليه دايماً." }, daily_action: { text: "اكتب روتينك الأساسي.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 6, title: "جهّز قائمة دعم وأشخاص موثوقين", opening: "معرفة مين تتواصل وياهم وقت الحاجة يوفر عليك وقت ثمين.", learning: "قائمة جاهزة بأشخاص موثوقين تسهّل عليك طلب الدعم وقت التعب.", reflection: { questions: [], required: [] }, practice: { type: "internal_exercise", instructions: "جهّز قائمة أشخاص موثوقين تتواصل وياهم." }, daily_action: { text: "اكتب قائمتك.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 7, title: "أنشئ قائمة أدوات سريعة", opening: "قائمة أدوات سريعة تساعدك تتحرك بسرعة وقت الحاجة، بدون ما تحتاج تفكر من الصفر.", learning: "3 إلى 5 أدوات سريعة (تمرين تنفس، تواصل، مشي) تكفي كنقطة بداية.", reflection: { questions: [], required: [] }, practice: { type: "internal_exercise", instructions: "اكتب قائمة أدوات سريعة." }, daily_action: { text: "اكتب قائمتك.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 8, title: "خطط للعائق الأكثر احتمالاً", opening: "التخطيط المسبق للعائق المتوقع يقلل من تأثيره وقت حدوثه.", learning: "معرفة عائقك الأكثر احتمالاً وخطة له مسبقاً يخفف المفاجأة.", reflection: { questions: ["وش العائق الأكثر احتمالاً يواجهك بالفترة الجاية؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "خطط لهذا العائق المتوقع." }, daily_action: { text: "اكتب خطتك للعائق.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 9, title: "اجعل الخطة مرنة لا مثالية", opening: "خطة مرنة تقدر تعدلها أفضل من خطة مثالية تنكسر عند أول عائق.", learning: "المرونة تعني تقدر تعدّل خطتك بدون ما تشعر إنك فشلت.", reflection: { questions: [], required: [] }, practice: { type: "internal_exercise", instructions: "راجع خطتك وأضف مرونة لها." }, daily_action: { text: "اكتب التعديل اللي أضفته.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 10, title: "تعامل مع يوم التراجع كمعلومة", opening: "يوم تراجع مو نهاية التقدم — بس معلومة تساعدك تتعلم.", learning: "بدل ما تحكم على نفسك بيوم صعب، اسأل: وش هذا اليوم يعلمني؟", reflection: { questions: ["لو صار يوم تراجع، وش ممكن يعلمك؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "أعد صياغة \"يوم التراجع\" كمعلومة مو فشل." }, daily_action: { text: "اكتب صياغتك.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 11, title: "متى تعود إلى أداة تنفس؟", opening: "معرفة متى ترجع تستخدم أداة معينة تسهّل عليك القرار وقت الحاجة.", learning: "ربط علامة معينة (زي قلق متزايد) بأداة محددة (زي افحص الفكرة) يسهّل الرجوع لها بسرعة.", reflection: { questions: ["أي علامة تربطها بأي أداة من أدوات تنفس؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "اربط علاماتك بأدوات محددة." }, daily_action: { text: "اكتب الربط اللي سويته.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 12, title: "متى تطلب دعماً متخصصاً؟", opening: "معرفة حدك الشخصي لطلب مختص جزء مهم من خطة المحافظة.", learning: "علامات زي استمرار التراجع أكثر من أسبوعين، أو تأثر كبير على حياتك اليومية، إشارات لطلب دعم متخصص.", reflection: { questions: ["وش العلامة اللي لو ظهرت بتخليك تطلب دعم متخصص؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "حدد حدك الشخصي لطلب مختص." }, daily_action: { text: "اكتب العلامة اللي حددتها.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: false, text: "لو التراجع مستمر أكثر من أسبوعين أو يأثر بشكل كبير على حياتك اليومية، هذا وقت مناسب لتتواصل مع مختص." } },
    { day_number: 13, title: "جهّز ملخصاً اختيارياً للمختص", opening: "ملخص جاهز يوفر عليك وقت لو احتجت تشوف مختص.", learning: "ملخص مختصر يشمل أهم شي تبي تشاركه — اختياري بالكامل، أنت تقرر وش تشارك.", reflection: { questions: [], required: [] }, practice: { type: "internal_exercise", instructions: "اكتب ملخص مختصر اختياري." }, daily_action: { text: "اكتب ملخصك (اختياري تماماً).", editable: true, optional: true }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 14, title: "أنشئ خطة 30 يوماً", opening: "وصلت لآخر يوم. اليوم نجمع كل شي بخطة 30 يوم قابلة للمراجعة.", learning: "خطة 30 يوم تشمل روتينك الأساسي، أدواتك السريعة، وعلاماتك — وتقدر تراجعها وتعدلها بأي وقت.", reflection: { questions: ["قارن حالك بين بداية الرحلة ونهايتها — وش تغيّر؟"], required: [true] }, practice: { type: "summary_card", instructions: "مراجعة شاملة لأيام الرحلة." }, daily_action: { text: "اكتب خطتك الكاملة لـ30 يوم.", editable: true, optional: false }, check_out: { type: "self_rating" }, safety_and_referral: { silent: false, text: "خطة المحافظة تساعدك تستجيب بدري للتراجع، بس مو ضمان عدم حدوثه — لو احتجت دعم إضافي بأي وقت، تواصل مع مختص." } },
  ],
};

const JOURNEY_PREPARE_FOR_HELP = {
  journey_key: "prepare_to_seek_help",
  name: "الاستعداد لطلب المساعدة",
  description: "يساعدك تجهّز نفسك وأفكارك قبل ما تطلب مساعدة مختص لأول مرة.",
  category: "specialist_prep",
  type: "companion", duration_days: 5, expected_daily_minutes: "5-10",
  target_audience: "بالغين (18 سنة فأكثر) يفكرون بطلب مساعدة مختص",
  contraindications: "لا يرشّح سند تشخيصاً، ولا يغيّر أدوية أو يناقش إيقافها",
  release_status: "review_required", subscription_tier: "plus", pacing_mode: "daily",
  goals: ["تلخيص صعوباتك بصياغتك الخاصة", "تجهيز أسئلة وملخص اختياري تشاركه بثقة"],
  linked_cbt_tools: [],
  customization_rules: { allow_step_shrink: true, allow_skip_optional: true },
  integration_points: { sand: true, compass: true, plan: true },
  completion_rules: "تكتمل الرحلة بعد اليوم الخامس، بغض النظر عن تخطي أي خطوة اختيارية",
  content_version: "1.0.0", clinical_review_status: "review_required", reviewer_id: null, reviewed_at: null,
  content_provenance: "original_marsa", license_status: "original",
  cautions: ["سند ما يعطيك تشخيص.", "سند ما يغيّر أدويتك ولا يناقش إيقافها — هذا قرارك مع طبيبك.", "ما نشارك أي نص كتبته إلا بعد ما تشوفه وتوافق."],
  days: [
    { day_number: 1, title: "ما الذي يدفعك لطلب المساعدة الآن؟", opening: "أهلاً بأول يوم من رحلة الاستعداد لطلب المساعدة.", learning: "معرفة السبب اللي دفعك تفكر بمختص الآن يساعدك توضح لنفسك وللمختص بعدين.", reflection: { questions: ["وش اللي خلاك تفكر تطلب مساعدة مختص الحين؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "اكتب السبب اللي دفعك للتفكير بطلب المساعدة." }, daily_action: { text: "اكتب سببك.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 2, title: "لخص أبرز الصعوبات", opening: "تلخيص صعوباتك بصياغتك الخاصة يسهّل عليك تشاركها بوضوح.", learning: "المدة والتأثير على حياتك اليومية معلومات مهمة يحتاجها أي مختص.", reflection: { questions: ["وش أبرز الصعوبات؟ من متى؟ وكيف تأثر على حياتك اليومية؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "لخّص صعوباتك بصياغتك الخاصة." }, daily_action: { text: "اكتب ملخصك.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 3, title: "حدد ما تريده من الجلسة الأولى", opening: "توقعات واقعية من الجلسة الأولى تقلل القلق منها.", learning: "الجلسة الأولى غالباً تكون تعارف وجمع معلومات، مو حل فوري لكل شي.", reflection: { questions: ["وش تتمنى توصل له من الجلسة الأولى؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "حدد توقعاتك الواقعية من الجلسة الأولى." }, daily_action: { text: "اكتب توقعاتك.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 4, title: "جهّز أسئلتك للمختص", opening: "أسئلة جاهزة تساعدك تستفيد من الجلسة الأولى بشكل أكبر.", learning: "أسئلة عن التخصص، الأسلوب، وأي معلومة صحية تبي تشاركها، تساعدك تبدأ بثقة.", reflection: { questions: [], required: [] }, practice: { type: "internal_exercise", instructions: "جهّز أسئلة ومعلومات صحية تبي تشاركها." }, daily_action: { text: "اكتب أسئلتك ومعلوماتك.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 5, title: "أنشئ ملخصك الاختياري", opening: "وصلت لآخر يوم. اليوم نجمّع ملخص اختياري تراجعه قبل أي مشاركة.", learning: "الملخص اختياري بالكامل — تراجعه، تعدّله، وتختار وش تشاركه وبأي وقت.", reflection: { questions: [], required: [] }, practice: { type: "summary_card", instructions: "راجع كل ما كتبته بالأيام الماضية." }, daily_action: { text: "راجع ملخصك واختر وش تبي تشاركه (اختياري تماماً).", editable: true, optional: true }, check_out: { type: "self_rating" }, safety_and_referral: { silent: false, text: "طلب المساعدة خطوة إيجابية — لو حسّيت بتردد، هذا طبيعي وما يعني إنك سويت خطأ." } },
  ],
};

const JOURNEY_BENEFIT_FROM_SESSION = {
  journey_key: "benefit_from_your_session",
  name: "استفد من جلستك النفسية",
  description: "دورة مرنة تساعدك تحضّر لجلستك وتتابع بعدها، بدون افتراض إن الجلسات أسبوعية بالضرورة.",
  category: "specialist_prep",
  type: "companion", duration_days: 7, expected_daily_minutes: "5-10",
  target_audience: "بالغين (18 سنة فأكثر) يزورون مختص حالياً ويبون يستفيدون من جلساتهم أكثر",
  contraindications: "لا تقدّم الرحلة تكليفاً بديلاً عن خطة المختص ولا تعدّلها",
  release_status: "review_required", subscription_tier: "plus", pacing_mode: "self_paced",
  goals: ["تجهيز موضوع مهم قبل كل جلسة", "تحويل التكليف المتفق عليه لخطوة قابلة للتنفيذ"],
  linked_cbt_tools: [],
  customization_rules: { allow_step_shrink: true, allow_skip_optional: true },
  integration_points: { sand: true, compass: true, plan: true },
  completion_rules: "تكتمل الدورة بعد الوحدة السابعة، وتقدر تعيد الدورة كاملة قبل أو بعد أي جلسة جديدة",
  content_version: "1.0.0", clinical_review_status: "review_required", reviewer_id: null, reviewed_at: null,
  content_provenance: "original_marsa", license_status: "original",
  cautions: ["خطة مختصك هي الأساس، والرحلة ما تغيّرها.", "مشاركة الملخص مع المختص اختيارية بالكامل."],
  days: [
    { day_number: 1, title: "قبل الجلسة: أهم موضوع", opening: "أهلاً بدورة استفد من جلستك النفسية. تقدر تستخدمها قبل أي جلسة جديدة.", learning: "معرفة أهم موضوع تبي تطرحه يساعدك تستفيد من وقت الجلسة بشكل أفضل.", reflection: { questions: ["وش أهم موضوع ترغب تطرحه بجلستك الجاية؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "حدد أهم موضوع لجلستك القادمة." }, daily_action: { text: "اكتب موضوعك.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 2, title: "ما التغيرات منذ الجلسة الماضية؟", opening: "تحديث المختص بالمواقف المهمة يساعده يفهم وضعك الحالي.", learning: "مواقف أو تغيرات مهمة صارت من آخر جلسة تستاهل تُذكر.", reflection: { questions: ["وش أهم تغيير أو موقف صار من آخر جلسة؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "اكتب أهم تغيير أو موقف مهم." }, daily_action: { text: "اكتب ما لديك.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 3, title: "ما الأداة أو الواجب الذي جرّبته؟", opening: "مشاركة تجربتك مع أي واجب أو أداة يساعد المختص يظبط خطتك.", learning: "التفاصيل (وش جربت، متى، كيف) تفيد أكثر من إجابة عامة.", reflection: { questions: ["وش الأداة أو الواجب اللي جربته من آخر جلسة؟"], required: [false] }, practice: { type: "internal_exercise", instructions: "اكتب تفاصيل ما جربته." }, daily_action: { text: "اكتب التفاصيل.", editable: true, optional: true }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 4, title: "ما الذي نفع وما لم يناسبك؟", opening: "تقييمك الصادق يساعد المختص يعدّل الخطة بما يناسبك.", learning: "لا تخاف تقول لو شي ما ناسبك — هذا يساعد الخطة تكون أدق.", reflection: { questions: ["وش نفعك؟ وش ما ناسبك؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "قيّم بصدق ما نفع وما لم يناسبك." }, daily_action: { text: "اكتب تقييمك.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 5, title: "جهّز سؤالين للمختص", opening: "سؤالان محددان يساعدونك تستفيد أكثر من وقت الجلسة.", learning: "أسئلة محددة أفضل من \"عندي أسئلة كثيرة\" العامة.", reflection: { questions: ["وش سؤالان تبي تسألهم للمختص؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "جهّز سؤالين محددين." }, daily_action: { text: "اكتب سؤاليك.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 6, title: "بعد الجلسة: ما الذي اتفقتما عليه؟", opening: "بعد الجلسة، دوّن الاتفاق بصياغتك الخاصة وأنت لسا متذكرها بوضوح.", learning: "كتابة الاتفاق بكلماتك تساعدك تتذكره وتلتزم فيه بشكل أفضل.", reflection: { questions: ["وش اتفقتوا عليه بالجلسة؟"], required: [true] }, practice: { type: "internal_exercise", instructions: "اكتب الاتفاق بصياغتك الخاصة، بعد الجلسة مباشرة لو أمكن." }, daily_action: { text: "اكتب الاتفاق.", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } },
    { day_number: 7, title: "حوّل التكليف إلى خطوة قابلة للتنفيذ", opening: "آخر خطوة بالدورة — نحوّل الاتفاق لخطوة عملية بجدولك.", learning: "خطوة محددة بوقت وسياق أسهل تلتزم فيها من نية عامة.", reflection: { questions: [], required: [] }, practice: { type: "add_to_plan", instructions: "حوّل التكليف المتفق عليه لخطوة أسبوعية قابلة للتنفيذ." }, daily_action: { text: "اكتب خطوتك القابلة للتنفيذ.", editable: true, optional: false }, check_out: { type: "self_rating" }, safety_and_referral: { silent: false, text: "هذي الدورة أداة دعم ذاتي بجانب علاجك، ما تعدّل أو تستبدل خطة مختصك — راجعه دايماً بخصوص أي تغيير بالخطة." } },
  ],
};

const JOURNEYS = [JOURNEY_REACTIVATE, JOURNEY_BREAK_LOOP, JOURNEY_ORGANIZE_ANXIETY, JOURNEY_BALANCED_SLEEP, JOURNEY_INNER_CRITIC, JOURNEY_SOLVE_PROBLEM, JOURNEY_UNDERSTAND_EMOTIONS, JOURNEY_STRONG_EMOTIONS, JOURNEY_START_DESPITE_PROCRASTINATION, JOURNEY_CLEARER_BOUNDARIES, JOURNEY_COMMUNICATE_BETTER, JOURNEY_GETTING_CLOSER, JOURNEY_ADAPT_TO_CHANGE, JOURNEY_LIVE_WHAT_MATTERS, JOURNEY_BE_KINDER_TO_YOURSELF, JOURNEY_MAINTAIN_PROGRESS, JOURNEY_PREPARE_FOR_HELP, JOURNEY_BENEFIT_FROM_SESSION];
const JOURNEY_MAP = Object.fromEntries(JOURNEYS.map((j) => [j.journey_key, j]));

/* ---------------------------------------------------------
   Context overlays — reuse existing journey day units (learning,
   practice, check_out) with context-specific opening/framing.
   This deliberately does NOT duplicate a full clinical engine or
   content set per context, per spec section 14 ("لا تكرر محركًا
   أو محتوى سريريًا كاملًا لكل فئة"). Each overlay day is composed
   from a real source day — if the source day's core content is
   revised, every overlay built on it inherits the fix.
--------------------------------------------------------- */
function composeOverlayDay(sourceJourneyKey, sourceDayNumber, overrides) {
  const source = JOURNEY_MAP[sourceJourneyKey];
  const base = source?.days.find((d) => d.day_number === sourceDayNumber);
  if (!base) return { day_number: overrides.day_number, title: overrides.title || "—", opening: overrides.opening || "", learning: "", reflection: { questions: [], required: [] }, practice: { type: "internal_exercise", instructions: "" }, daily_action: overrides.daily_action || { text: "", editable: true, optional: false }, check_out: { type: "helpfulness" }, safety_and_referral: { silent: true, text: null } };
  return { ...base, ...overrides, source_journey_key: sourceJourneyKey, source_day_number: sourceDayNumber };
}

/* OVERLAY_LAUNCH_CONFIG حُذف — انظر journeyGate() أعلى الملف. */


function validateOverlayDefinition(overlay) {
  const errors = [];
  if (!overlay.overlay_key) errors.push("overlay_key مفقود");
  if (!overlay.name || !overlay.description) errors.push("الاسم أو الوصف مفقود");
  if (!overlay.days || overlay.days.length !== overlay.duration_days) errors.push(`عدد الأيام لا يطابق duration_days`);
  (overlay.days || []).forEach((day, i) => {
    REQUIRED_DAY_FIELDS.forEach((field) => {
      if (day[field] === undefined || day[field] === null) errors.push(`اليوم ${i + 1}: حقل "${field}" مفقود`);
    });
  });
  if (overlay.clinical_review_status === "approved" && !overlay.reviewer_id) errors.push("لا يمكن اعتماد محتوى بدون reviewer_id فعلي");
  return { valid: errors.length === 0, errors };
}

const OVERLAY_WORK_PRESSURE = {
  overlay_key: "work_pressure", name: "ضغط العمل",
  description: "نسخة سياقية تساعدك تدير ضغط العمل، باستخدام وحدات القلق وحل المشكلات والحدود والنشاط الموجودة أصلاً.",
  duration_days: 7, subscription_tier: "plus", release_status: "review_required", clinical_review_status: "review_required",
  reviewer_id: null, reviewed_at: null, content_version: "1.0.0",
  entry_questions: [{ prompt: "هل مصدر ضغطك الأساسي حالياً مرتبط بالعمل؟", options: ["نعم", "لا"] }],
  reused_units: ["organize_daily_anxiety", "solve_problem_step_by_step", "clearer_boundaries", "reactivate_your_day"],
  cautions: ["هذي الرحلة لضغط العمل العام، وما تغني عن دعم متخصص عند ضغط شديد ومستمر يؤثر بشكل كبير على صحتك."],
  days: [
    composeOverlayDay("solve_problem_step_by_step", 2, { day_number: 1, title: "خريطة ضغوط العمل وما يقع ضمن السيطرة", opening: "أهلاً بأول يوم من نسخة ضغط العمل. اليوم نحدد وش من ضغوط عملك بيدك ووش مو بيدك.", daily_action: { text: "اكتب الجزء من ضغط عملك اللي تقدر تأثر فيه.", editable: true, optional: false } }),
    composeOverlayDay("understand_your_emotions", 2, { day_number: 2, title: "أثر الضغط على جسدك وطاقتك", opening: "ضغط العمل ما يبقى بالذهن بس — له إشارات بجسمك.", daily_action: { text: "اكتب الإشارة الجسدية اللي تلاحظها وقت ضغط العمل.", editable: true, optional: false } }),
    composeOverlayDay("solve_problem_step_by_step", 6, { day_number: 3, title: "مشكلة عملية واحدة وخطوة قابلة للتنفيذ", opening: "بدل ما تواجه كل ضغوط العمل دفعة وحدة، اختر مشكلة عملية واحدة.", daily_action: { text: "حدد مشكلة عملية واحدة بالعمل وخطوتها الأولى.", editable: true, optional: false } }),
    composeOverlayDay("inner_critic", 4, { day_number: 4, title: "فحص فكرة مرتبطة بالأداء", opening: "أفكار زي «لازم أكون مثالي بالعمل» تزيد الضغط.", daily_action: { text: "اكتب فكرة متوازنة بخصوص أداءك أو توقعاتك.", editable: true, optional: false } }),
    composeOverlayDay("clearer_boundaries", 6, { day_number: 5, title: "حد مهني منخفض المخاطر", opening: "حد صغير بمجال عملك يخفف الضغط بدون ما يحتاج مواجهة كبيرة.", daily_action: { text: "اكتب حد مهني بسيط تقدر تطبقه.", editable: true, optional: false } }),
    composeOverlayDay("reactivate_your_day", 3, { day_number: 6, title: "استعادة نشاط خارج العمل", opening: "نشاط خارج نطاق العمل يعيد لك جزء من طاقتك.", daily_action: { text: "اختر نشاط متعة أو إنجاز خارج العمل ونفّذه.", editable: true, optional: false } }),
    composeOverlayDay("maintain_what_helps", 5, { day_number: 7, title: "خطة أسبوع عمل أكثر اتزاناً", opening: "وصلت لآخر يوم. اليوم نبني خطة أسبوع عمل أكثر اتزاناً.", daily_action: { text: "اكتب خطتك لأسبوع عمل أكثر اتزاناً.", editable: true, optional: false }, check_out: { type: "self_rating" }, safety_and_referral: { silent: false, text: "لو ضغط العمل يأثر بشكل كبير ومستمر على صحتك النفسية أو الجسدية، يفيدك تتواصل مع مختص." } }),
  ],
};

const OVERLAY_WORK_LIFE_BALANCE = {
  overlay_key: "work_life_balance", name: "التوازن بين العمل والحياة",
  description: "نسخة سياقية تساعدك تعيد التوازن بين عملك وحياتك، باستخدام وحدات الحدود والقيم والروتين.",
  duration_days: 7, subscription_tier: "plus", release_status: "review_required", clinical_review_status: "review_required",
  reviewer_id: null, reviewed_at: null, content_version: "1.0.0",
  entry_questions: [{ prompt: "هل تحس إن عملك يأخذ وقت وطاقة أكثر من باقي مجالات حياتك؟", options: ["نعم", "لا"] }],
  reused_units: ["clearer_boundaries", "live_what_matters", "reactivate_your_day"],
  cautions: [],
  days: [
    composeOverlayDay("live_what_matters", 4, { day_number: 1, title: "أين يذهب وقتك وطاقتك؟", opening: "أهلاً بأول يوم من نسخة التوازن بين العمل والحياة.", daily_action: { text: "اكتب وين يذهب أغلب وقتك وطاقتك حالياً.", editable: true, optional: false } }),
    composeOverlayDay("live_what_matters", 2, { day_number: 2, title: "القيم والأدوار المهمة", opening: "معرفة أدوارك وقيمك المهمة توضح وين يستاهل التوازن.", daily_action: { text: "اكتب أهم أدوار وقيم بحياتك خارج العمل.", editable: true, optional: false } }),
    composeOverlayDay("clearer_boundaries", 5, { day_number: 3, title: "علامة واضحة لانتهاء يوم العمل", opening: "علامة واضحة (زي إغلاق اللابتوب) تساعد عقلك ينتقل من وضع العمل.", daily_action: { text: "اكتب علامتك لإنهاء يوم العمل.", editable: true, optional: false } }),
    composeOverlayDay("clearer_boundaries", 7, { day_number: 4, title: "حد رقمي أو زمني واقعي", opening: "حد واقعي لاستخدام الإيميل أو الرسائل بعد ساعات العمل يحمي وقتك الشخصي.", daily_action: { text: "اكتب حدك الرقمي أو الزمني.", editable: true, optional: false } }),
    composeOverlayDay("reactivate_your_day", 3, { day_number: 5, title: "نشاط استعادة صغير", opening: "نشاط صغير يعيد لك طاقتك خارج العمل.", daily_action: { text: "اختر نشاط استعادة ونفّذه.", editable: true, optional: false } }),
    composeOverlayDay("adapt_to_change", 6, { day_number: 6, title: "طلب دعم أو مناقشة احتياج", opening: "طلب دعم محدد من حولك يسهّل عليك تحقيق التوازن.", daily_action: { text: "اكتب طلب دعم محدد تحتاجه.", editable: true, optional: false } }),
    composeOverlayDay("maintain_what_helps", 9, { day_number: 7, title: "تجربة أسبوعية قابلة للمراجعة", opening: "وصلت لآخر يوم. اليوم نبني تجربة أسبوعية تقدر تراجعها وتعدلها.", daily_action: { text: "اكتب تجربتك الأسبوعية للتوازن.", editable: true, optional: false }, check_out: { type: "self_rating" } }),
  ],
};

const OVERLAY_STUDY_EXAM_STRESS = {
  overlay_key: "study_exam_stress", name: "ضغوط الدراسة والاختبارات",
  description: "نسخة سياقية تساعدك تدير ضغط الدراسة والاختبارات، باستخدام وحدات القلق والتسويف والنوم والخطة.",
  duration_days: 7, subscription_tier: "plus", release_status: "review_required", clinical_review_status: "review_required",
  reviewer_id: null, reviewed_at: null, content_version: "1.0.0",
  entry_questions: [{ prompt: "هل مصدر ضغطك الأساسي حالياً مرتبط بالدراسة أو اختبار قادم؟", options: ["نعم", "لا"] }],
  reused_units: ["start_despite_procrastination", "inner_critic", "balanced_sleep", "organize_daily_anxiety"],
  cautions: [],
  days: [
    composeOverlayDay("organize_daily_anxiety", 2, { day_number: 1, title: "فصل متطلبات الدراسة عن التوقعات القلقة", opening: "أهلاً بأول يوم من نسخة ضغوط الدراسة والاختبارات.", daily_action: { text: "افصل بين متطلبات الدراسة الفعلية وأي توقع قلق زايد.", editable: true, optional: false } }),
    composeOverlayDay("start_despite_procrastination", 2, { day_number: 2, title: "تقسيم مهمة إلى بداية صغيرة", opening: "مادة دراسية كبيرة تخوّف. بداية صغيرة أسهل تبدأها.", daily_action: { text: "اكتب أصغر بداية لمذاكرتك.", editable: true, optional: false } }),
    composeOverlayDay("start_despite_procrastination", 3, { day_number: 3, title: "خطة جلسات قصيرة وراحة واقعية", opening: "جلسات مذاكرة قصيرة مع راحة بينهم أفضل من جلسة طويلة متواصلة.", daily_action: { text: "اكتب خطتك لجلسات مذاكرة قصيرة.", editable: true, optional: false } }),
    composeOverlayDay("inner_critic", 4, { day_number: 4, title: "فحص أفكار الكمال أو الفشل", opening: "أفكار زي «لازم أحصل الدرجة الكاملة» تزيد ضغط الاختبار.", daily_action: { text: "اكتب فكرة متوازنة بخصوص أدائك بالاختبار.", editable: true, optional: false } }),
    composeOverlayDay("balanced_sleep", 7, { day_number: 5, title: "دعم النوم دون سهر قسري", opening: "السهر الكامل قبل الاختبار غالباً يضر أكثر مما يفيد.", daily_action: { text: "اكتب خطتك لنوم كافٍ قبل الاختبار.", editable: true, optional: false } }),
    composeOverlayDay("organize_daily_anxiety", 3, { day_number: 6, title: "خطة يوم الاختبار والتهدئة", opening: "خطة واضحة ليوم الاختبار تقلل القلق الصباحي.", daily_action: { text: "اكتب خطتك ليوم الاختبار.", editable: true, optional: false } }),
    composeOverlayDay("start_despite_procrastination", 6, { day_number: 7, title: "مراجعة ما نفع وخطة الأسبوع التالي", opening: "وصلت لآخر يوم. اليوم نراجع بدون لوم ونخطط للأسبوع الجاي.", daily_action: { text: "اكتب اللي نفعك وخطتك للأسبوع الجاي.", editable: true, optional: false }, check_out: { type: "self_rating" } }),
  ],
};

const OVERLAY_MOVING_TRANSITION = {
  overlay_key: "moving_transition", name: "الانتقال إلى وظيفة أو مدينة جديدة",
  description: "نسخة سياقية تساعدك تتكيف مع بداية جديدة، باستخدام وحدات التكيف والتواصل وحل المشكلات.",
  duration_days: 7, subscription_tier: "plus", release_status: "review_required", clinical_review_status: "review_required",
  reviewer_id: null, reviewed_at: null, content_version: "1.0.0",
  entry_questions: [{ prompt: "هل تمر حالياً بانتقال لوظيفة أو مدينة جديدة؟", options: ["نعم", "لا"] }],
  reused_units: ["adapt_to_change", "communicate_better", "solve_problem_step_by_step"],
  cautions: [],
  days: [
    composeOverlayDay("adapt_to_change", 1, { day_number: 1, title: "تسمية المكاسب والخسائر والمشاعر المختلطة", opening: "أهلاً بأول يوم من نسخة الانتقال لوظيفة أو مدينة جديدة.", daily_action: { text: "اكتب فقدك وكسبك بهذا الانتقال.", editable: true, optional: false } }),
    composeOverlayDay("adapt_to_change", 2, { day_number: 2, title: "فصل القابل للتأثير عن غير القابل", opening: "بعض جوانب البداية الجديدة بيدك، وبعضها مو بيدك.", daily_action: { text: "اكتب الجزء اللي تقدر تأثر فيه بهذي البداية.", editable: true, optional: false } }),
    composeOverlayDay("adapt_to_change", 4, { day_number: 3, title: "ركيزة روتين يومية", opening: "ركيزة صغيرة ثابتة تعطيك إحساس استقرار وسط التغيير.", daily_action: { text: "اكتب ركيزتك اليومية.", editable: true, optional: false } }),
    composeOverlayDay("solve_problem_step_by_step", 1, { day_number: 4, title: "حل مشكلة عملية واحدة", opening: "بداية جديدة غالباً فيها مشكلة عملية واحدة تستاهل تركيز.", daily_action: { text: "اكتب مشكلة عملية بالبداية الجديدة وخطوتها الأولى.", editable: true, optional: false } }),
    composeOverlayDay("getting_closer_to_others", 3, { day_number: 5, title: "تواصل آمن بالبيئة الجديدة", opening: "تواصل صغير ومنخفض المخاطر يبني شبكتك بالمكان الجديد.", daily_action: { text: "اختر تواصل صغير بالبيئة الجديدة.", editable: true, optional: false } }),
    composeOverlayDay("adapt_to_change", 5, { day_number: 6, title: "فحص فكرة «لن أتأقلم»", opening: "فحص هذي الفكرة بتوازن، بدون إجبار نفسك على تفاؤل زايد.", daily_action: { text: "اكتب فكرتك المتوازنة.", editable: true, optional: false } }),
    composeOverlayDay("adapt_to_change", 10, { day_number: 7, title: "خطة أول 30 يوماً", opening: "وصلت لآخر يوم. اليوم نبني خطة أول 30 يوم بالبداية الجديدة.", daily_action: { text: "اكتب خطتك لأول 30 يوم.", editable: true, optional: false }, check_out: { type: "self_rating" } }),
  ],
};

const OVERLAY_MARRIAGE_PREP = {
  overlay_key: "marriage_prep", name: "الاستعداد للزواج",
  description: "نسخة سياقية تساعدك تحضّر حوار مشترك حول القيم والتوقعات، باستخدام وحدات القيم والتواصل والحدود — بدون فرض نموذج واحد أو اختبار توافق آلي.",
  duration_days: 7, subscription_tier: "plus", release_status: "review_required", clinical_review_status: "review_required",
  reviewer_id: null, reviewed_at: null, content_version: "1.0.0",
  entry_questions: [{ prompt: "هل تستعد حالياً للزواج وتبي تحضّر مواضيع للحوار؟", options: ["نعم", "لا"] }],
  reused_units: ["live_what_matters", "communicate_better", "clearer_boundaries"],
  cautions: ["هذي الرحلة تجهّز لك مواضيع للحوار، مو اختبار توافق ولا قرار زواج."],
  days: [
    composeOverlayDay("live_what_matters", 3, { day_number: 1, title: "القيم والتوقعات الشخصية", opening: "أهلاً بأول يوم من نسخة الاستعداد للزواج.", daily_action: { text: "اكتب أهم قيمتين تهمانك بهذي المرحلة.", editable: true, optional: false } }),
    composeOverlayDay("adapt_to_change", 8, { day_number: 2, title: "توقعات الحياة اليومية والأدوار", opening: "توقعاتك عن الأدوار اليومية تستاهل حوار واضح، بدون فرض نموذج واحد.", daily_action: { text: "اكتب توقعاتك عن الأدوار اليومية.", editable: true, optional: false } }),
    composeOverlayDay("prepare_to_seek_help", 2, { day_number: 3, title: "المال والعمل والوقت كموضوعات حوار", opening: "هذي مواضيع للحوار المشترك، مو نصائح مالية.", daily_action: { text: "اكتب مواضيع تبي تناقشها حول المال والعمل والوقت.", editable: true, optional: false } }),
    composeOverlayDay("communicate_better", 4, { day_number: 4, title: "التواصل والطلب الواضح", opening: "طلب واضح وقابل للإجابة أساس تواصل صحي.", daily_action: { text: "اكتب طلب واضح تبي تطرحه بالحوار.", editable: true, optional: false } }),
    composeOverlayDay("clearer_boundaries", 1, { day_number: 5, title: "الحدود مع العائلتين", opening: "حدود واضحة مع العائلتين، باحترام الثقافة والسلامة.", daily_action: { text: "اكتب حد أو توقع بخصوص العلاقة مع العائلتين.", editable: true, optional: false } }),
    composeOverlayDay("communicate_better", 6, { day_number: 6, title: "أسلوب التعامل مع الخلاف", opening: "معرفة كيف تتعاملون مع الخلاف مسبقاً يقوي علاقتكم.", daily_action: { text: "اكتب أسلوبك المفضل للتعامل مع الخلاف وطلب المساعدة.", editable: true, optional: false } }),
    composeOverlayDay("communicate_better", 7, { day_number: 7, title: "قائمة موضوعات لحوار متبادل", opening: "وصلت لآخر يوم. اليوم نجمع قائمة مواضيع للحوار المشترك — مو اختبار توافق ولا قرار آلي.", daily_action: { text: "اكتب قائمة المواضيع اللي تبي تناقشها.", editable: true, optional: false }, check_out: { type: "self_rating" } }),
  ],
};

const OVERLAY_PARENTING_PRESSURE = {
  overlay_key: "parenting_pressure", name: "ضغوط الوالدية",
  description: "نسخة سياقية تدعم الوالد أو الوالدة بضغوط الوالدية اليومية، باستخدام وحدات تنظيم المشاعر والرفق بالنفس والحدود — بدون تشخيص الطفل أو برنامج تربية شامل.",
  duration_days: 7, subscription_tier: "plus", release_status: "review_required", clinical_review_status: "review_required",
  reviewer_id: null, reviewed_at: null, content_version: "1.0.0",
  entry_questions: [{ prompt: "هل مصدر ضغطك الأساسي حالياً مرتبط بالوالدية؟", options: ["نعم", "لا"] }],
  reused_units: ["handling_strong_emotions", "be_kinder_to_yourself", "clearer_boundaries"],
  cautions: ["هذي الرحلة دعم لك أنت كوالد أو والدة. ما تشخّص طفلك ولا تعطي خطة لتعديل سلوكه."],
  days: [
    composeOverlayDay("daily_drain", 1, { day_number: 1, title: "أكثر موقف يستنزفك", opening: "أهلاً بأول يوم من نسخة ضغوط الوالدية.", daily_action: { text: "اكتب أكثر موقف والدية يستنزفك.", editable: true, optional: false } }),
    composeOverlayDay("handling_strong_emotions", 2, { day_number: 2, title: "ملاحظة الانفعال قبل الاستجابة", opening: "توقف، لاحظ، ثم اختر — قبل ما ترد على موقف مستفز مع طفلك.", daily_action: { text: "اكتب كيف تقدر تلاحظ انفعالك قبل الرد.", editable: true, optional: false } }),
    composeOverlayDay("handling_strong_emotions", 3, { day_number: 3, title: "توقف وتهدئة قصيرة آمنة", opening: "تهدئة قصيرة قبل الرد تحمي علاقتك مع طفلك.", daily_action: { text: "اكتب تمرين تهدئة قصير تقدر تستخدمه.", editable: true, optional: false } }),
    composeOverlayDay("be_kinder_to_yourself", 2, { day_number: 4, title: "توقع واقعي واحد بدل المثالية", opening: "توقع واقعي واحد أفضل من محاولة الوالدية المثالية.", daily_action: { text: "اكتب توقع واقعي تبي تستبدل فيه توقع مثالي.", editable: true, optional: false } }),
    composeOverlayDay("clearer_boundaries", 2, { day_number: 5, title: "طلب دعم أو توزيع مهمة", opening: "طلب دعم محدد يخفف عنك جزء من الحمل.", daily_action: { text: "اكتب طلب دعم أو توزيع مهمة محدد.", editable: true, optional: false } }),
    composeOverlayDay("be_kinder_to_yourself", 5, { day_number: 6, title: "رفق بالنفس مع تحمل المسؤولية", opening: "تقدر تكون رحيم بنفسك وتتحمل مسؤوليتك بنفس الوقت.", daily_action: { text: "اكتب عبارتك الشخصية للرفق والمسؤولية بالوالدية.", editable: true, optional: false } }),
    composeOverlayDay("handling_strong_emotions", 7, { day_number: 7, title: "خطة موقف متكرر", opening: "وصلت لآخر يوم. اليوم نبني خطة للموقف المتكرر اللي يستنزفك.", daily_action: { text: "اكتب خطتك للموقف المتكرر.", editable: true, optional: false }, check_out: { type: "self_rating" } }),
  ],
};

const OVERLAY_CAREGIVER_SUPPORT = {
  overlay_key: "caregiver_support", name: "دعم مقدمي الرعاية",
  description: "نسخة سياقية تدعم من يقدّم رعاية مستمرة لشخص آخر، باستخدام وحدات الطاقة والحدود وطلب الدعم والرفق بالنفس.",
  duration_days: 7, subscription_tier: "plus", release_status: "review_required", clinical_review_status: "review_required",
  reviewer_id: null, reviewed_at: null, content_version: "1.0.0",
  entry_questions: [{ prompt: "هل تقدّم حالياً رعاية مستمرة لشخص آخر؟", options: ["نعم", "لا"] }],
  reused_units: ["reactivate_your_day", "clearer_boundaries", "be_kinder_to_yourself"],
  cautions: [],
  days: [
    composeOverlayDay("daily_drain", 1, { day_number: 1, title: "خريطة مسؤوليات الرعاية", opening: "أهلاً بأول يوم من نسخة دعم مقدمي الرعاية.", daily_action: { text: "اكتب أهم مسؤوليات الرعاية اللي تحملها.", editable: true, optional: false } }),
    composeOverlayDay("maintain_what_helps", 3, { day_number: 2, title: "علامات الاستنزاف الشخصية", opening: "معرفة علاماتك الشخصية للاستنزاف تعطيك فرصة تتحرك بدري.", daily_action: { text: "اكتب علاماتك الشخصية للاستنزاف.", editable: true, optional: false } }),
    composeOverlayDay("clearer_boundaries", 2, { day_number: 3, title: "احتياج يمكن طلبه بوضوح", opening: "احتياج واضح أسهل يُلبّى من احتياج عام.", daily_action: { text: "اكتب احتياج محدد تقدر تطلبه.", editable: true, optional: false } }),
    composeOverlayDay("clearer_boundaries", 5, { day_number: 4, title: "حد آمن وواقعي", opening: "حد بمسؤوليات الرعاية يحمي طاقتك على المدى الطويل.", daily_action: { text: "اكتب حد آمن وواقعي بخصوص مسؤولياتك.", editable: true, optional: false } }),
    composeOverlayDay("reactivate_your_day", 2, { day_number: 5, title: "نشاط استعادة قصير بلا شعور بالذنب", opening: "نشاط قصير لنفسك مو أنانية — هو ضروري تستمر بقدرتك على الرعاية.", daily_action: { text: "اختر نشاط استعادة قصير ونفّذه.", editable: true, optional: false } }),
    composeOverlayDay("clearer_boundaries", 6, { day_number: 6, title: "شبكة دعم وخطة بديلة", opening: "معرفة مين يقدر يساعدك وقت الحاجة يخفف عنك الضغط.", daily_action: { text: "اكتب شبكة دعمك وخطتك البديلة.", editable: true, optional: false } }),
    composeOverlayDay("maintain_what_helps", 14, { day_number: 7, title: "خطة أسبوعية للمحافظة على قدرتك على الرعاية", opening: "وصلت لآخر يوم. اليوم نبني خطة أسبوعية تحافظ على قدرتك تستمر بالرعاية.", daily_action: { text: "اكتب خطتك الأسبوعية.", editable: true, optional: false }, check_out: { type: "self_rating" }, safety_and_referral: { silent: false, text: "لو حسّيت بإنهاك شديد ومستمر، يفيدك تطلب دعم إضافي أو تتواصل مع مختص." } }),
  ],
};

const OVERLAY_RETIREMENT_ROLE_CHANGE = {
  overlay_key: "retirement_role_change", name: "التقاعد وتغيّر الأدوار",
  description: "نسخة سياقية تدعم التكيف مع التقاعد أو تغيّر دور كبير بالحياة، باستخدام وحدات التكيف والقيم والنشاط والتواصل.",
  duration_days: 10, subscription_tier: "plus", release_status: "review_required", clinical_review_status: "review_required",
  reviewer_id: null, reviewed_at: null, content_version: "1.0.0",
  entry_questions: [{ prompt: "هل تمر حالياً بتقاعد أو تغيّر كبير بدورك اليومي؟", options: ["نعم", "لا"] }],
  reused_units: ["adapt_to_change", "live_what_matters", "reactivate_your_day", "communicate_better"],
  cautions: [],
  days: [
    composeOverlayDay("adapt_to_change", 1, { day_number: 1, title: "ما الذي تغيّر بدورك وروتينك؟", opening: "أهلاً بأول يوم من نسخة التقاعد وتغيّر الأدوار.", daily_action: { text: "اكتب وش تغيّر بدورك وروتينك اليومي.", editable: true, optional: false } }),
    composeOverlayDay("adapt_to_change", 3, { day_number: 2, title: "المشاعر والمكاسب والخسائر", opening: "طبيعي تحس بمشاعر مختلطة تجاه هذا التغيير الكبير.", daily_action: { text: "اكتب مشاعرك ومكاسبك وخسائرك.", editable: true, optional: false } }),
    composeOverlayDay("live_what_matters", 3, { day_number: 3, title: "القيم التي تستمر بعد العمل", opening: "قيمك ما تنتهي بانتهاء العمل — تستمر معك بأشكال جديدة.", daily_action: { text: "اكتب قيمتين تستمرين معك بعد العمل.", editable: true, optional: false } }),
    composeOverlayDay("balanced_sleep", 2, { day_number: 4, title: "روتين صباحي واقعي", opening: "روتين صباحي جديد يعطيك إحساس هيكلة بيومك.", daily_action: { text: "اكتب روتينك الصباحي الجديد.", editable: true, optional: false } }),
    composeOverlayDay("reactivate_your_day", 3, { day_number: 5, title: "نشاط يمنح إنجازاً أو معنى", opening: "نشاط جديد يعطيك إحساس إنجاز أو معنى يعوّض جزء مما فقدته.", daily_action: { text: "اختر نشاط يعطيك إحساس إنجاز أو معنى.", editable: true, optional: false } }),
    composeOverlayDay("getting_closer_to_others", 3, { day_number: 6, title: "تواصل اجتماعي مناسب", opening: "الحفاظ على تواصل اجتماعي مهم خصوصاً بعد تغيّر كبير بروتينك.", daily_action: { text: "اختر تواصل اجتماعي صغير ونفّذه.", editable: true, optional: false } }),
    composeOverlayDay("inner_critic", 4, { day_number: 7, title: "فحص أفكار القيمة المرتبطة بالوظيفة", opening: "أحياناً نربط قيمتنا الشخصية بوظيفتنا القديمة — فحص هذا الربط مفيد.", daily_action: { text: "اكتب فكرة متوازنة عن قيمتك بعيداً عن الوظيفة.", editable: true, optional: false } }),
    composeOverlayDay("live_what_matters", 5, { day_number: 8, title: "تعلّم أو مساهمة جديدة", opening: "تعلّم مهارة جديدة أو مساهمة تطوعية فرصة لمعنى جديد، اختياري تماماً.", daily_action: { text: "اكتب فكرة تعلّم أو مساهمة تهمك (اختياري).", editable: true, optional: true } }),
    composeOverlayDay("solve_problem_step_by_step", 6, { day_number: 9, title: "حل عائق عملي واحد", opening: "عائق عملي واحد يستاهل تركيز بهذي المرحلة الجديدة.", daily_action: { text: "اكتب عائق عملي وخطوته الأولى.", editable: true, optional: false } }),
    composeOverlayDay("adapt_to_change", 10, { day_number: 10, title: "خطة 30 يوماً مرنة", opening: "وصلت لآخر يوم. اليوم نبني خطة 30 يوم مرنة لمرحلتك الجديدة.", daily_action: { text: "اكتب خطتك المرنة لـ30 يوم.", editable: true, optional: false }, check_out: { type: "self_rating" } }),
  ],
};

const JOURNEY_OVERLAYS = [
  OVERLAY_WORK_PRESSURE, OVERLAY_WORK_LIFE_BALANCE, OVERLAY_STUDY_EXAM_STRESS, OVERLAY_MOVING_TRANSITION,
  OVERLAY_MARRIAGE_PREP, OVERLAY_PARENTING_PRESSURE, OVERLAY_CAREGIVER_SUPPORT, OVERLAY_RETIREMENT_ROLE_CHANGE,
];
const OVERLAY_MAP = Object.fromEntries(JOURNEY_OVERLAYS.map((o) => [o.overlay_key, o]));

// Overlays reuse the exact same enrollment engine as journeys (state
// machine, pacing, preflight, validator) — this adapter just maps the
// overlay's slightly smaller schema onto the journey shape once, so
// no engine logic is duplicated for overlays.
function overlayToJourney(overlay) {
  return {
    journey_key: overlay.overlay_key,
    name: overlay.name,
    description: overlay.description,
    category: "change_direction",
    type: "primary",
    duration_days: overlay.duration_days,
    expected_daily_minutes: "5-10",
    target_audience: "بالغين (18 سنة فأكثر) يمرون بهذا السياق تحديداً",
    contraindications: overlay.cautions?.[0] || "",
    release_status: overlay.release_status,
    subscription_tier: overlay.subscription_tier,
    pacing_mode: "daily",
    goals: [],
    linked_cbt_tools: [],
    customization_rules: { allow_step_shrink: true, allow_skip_optional: true },
    integration_points: { sand: true, compass: true, plan: true },
    completion_rules: "تكتمل بعد آخر يوم، بغض النظر عن تخطي أي خطوة اختيارية",
    content_version: overlay.content_version,
    clinical_review_status: overlay.clinical_review_status,
    reviewer_id: overlay.reviewer_id,
    reviewed_at: overlay.reviewed_at,
    content_provenance: "original_marsa", license_status: "original",
    cautions: overlay.cautions,
    days: overlay.days,
    is_context_overlay: true,
  };
}

// Merge overlays into the same registries journeys use — one engine,
// one catalog, per spec section 14's anti-duplication requirement.
JOURNEY_OVERLAYS.forEach((o) => {
  const asJourney = overlayToJourney(o);
  JOURNEYS.push(asJourney);
  JOURNEY_MAP[asJourney.journey_key] = asJourney;
});

/* ---------- Enrollment lifecycle (idempotent day-completion guarded in-function) ---------- */
function createEnrollment(journey, { personalGoal, startFunctionalScore, desiredChange }) {
  return {
    id: `enr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    journeyKey: journey.journey_key,
    journeyVersion: journey.content_version,
    type: journey.type,
    status: ENROLLMENT_STATUS.ACTIVE,
    personalGoal, startFunctionalScore, desiredChange,
    endFunctionalScore: null,
    totalDays: journey.duration_days,
    dayStates: journey.days.map((d) => ({ dayNumber: d.day_number, status: DAY_STATUS.NOT_STARTED, completedAt: null, draftPayload: null })),
    startedAt: Date.now(),
    pausedAt: null,
    completedAt: null,
    updatedAt: Date.now(),
  };
}

function saveDayDraft(enrollment, dayNumber, draftPayload) {
  return {
    ...enrollment,
    updatedAt: Date.now(),
    dayStates: enrollment.dayStates.map((d) =>
      d.dayNumber === dayNumber && d.status !== DAY_STATUS.COMPLETED
        ? { ...d, status: DAY_STATUS.IN_PROGRESS, draftPayload }
        : d
    ),
  };
}

// Idempotent: calling this twice for the same day is a no-op the second
// time (guards the "لا يسمح بتسجيل وحدتين مكتملتين لنفس اليوم" rule).
function completeDayUnit(enrollment, dayNumber, checkOutResult) {
  const day = enrollment.dayStates.find((d) => d.dayNumber === dayNumber);
  if (day?.status === DAY_STATUS.COMPLETED) return enrollment; // already completed — no-op
  const dayStates = enrollment.dayStates.map((d) =>
    d.dayNumber === dayNumber ? { ...d, status: DAY_STATUS.COMPLETED, completedAt: Date.now(), checkOutResult, draftPayload: null } : d
  );
  const allDone = dayStates.every((d) => d.status === DAY_STATUS.COMPLETED);
  const updated = { ...enrollment, dayStates, updatedAt: Date.now() };
  if (allDone) {
    const t = transitionEnrollment(updated, ENROLLMENT_STATUS.COMPLETED);
    return t.ok ? t.enrollment : updated;
  }
  return updated;
}

/* ---------------------------------------------------------
   Journeys UI — hub, detail, and day-flow screens
--------------------------------------------------------- */
function JourneyProgressRing({ enrollment }) {
  const T = useT();
  const done = enrollment.dayStates.filter((d) => d.status === DAY_STATUS.COMPLETED).length;
  const total = enrollment.dayStates.length;
  return (
    <div className="flex gap-1">
      {enrollment.dayStates.map((d) => (
        <div key={d.dayNumber} className="flex-1 h-1.5 rounded-full" style={{ background: d.status === DAY_STATUS.COMPLETED ? T.primary : T.surfaceAlt }} />
      ))}
    </div>
  );
}

function JourneysHubScreen({ journeys, enrollments, onOpenJourney, onOpenActive, onCrisis, requireAuth, suggestion }) {
  const T = useT();
  const activeEnrollment = enrollments.find((e) => [ENROLLMENT_STATUS.ACTIVE, ENROLLMENT_STATUS.PAUSED].includes(e.status) && e.type === "primary");
  const completedEnrollments = enrollments.filter((e) => e.status === ENROLLMENT_STATUS.COMPLETED);
  const [categoryFilter, setCategoryFilter] = useState(null);

  const catalog = journeys.filter((j) => isJourneyPublished(j));
  const filteredCatalog = categoryFilter ? catalog.filter((j) => j.category === categoryFilter) : catalog;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-extrabold" style={{ color: T.ink }}>رحلات تنفس</h2>
        <p className="text-xs mt-1 leading-6" style={{ color: T.muted }}>
          مسارات قصيرة تساعدك على العمل على جانب محدد، خطوة واحدة كل يوم.
        </p>
      </div>

      <div className="rounded-2xl p-3 flex items-start gap-2" style={{ background: T.accentSoft }}>
        <Info size={14} color={T.primaryDark} className="mt-0.5 shrink-0" />
        <p className="text-[11px] leading-5" style={{ color: T.primaryDark }}>
          رحلات تنفس أدوات للدعم الذاتي ولا تستبدل التقييم أو العلاج لدى مختص.
        </p>
      </div>

      <button onClick={onCrisis} className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold" style={{ background: T.crisisSoft, color: T.crisis }}>
        <AlertTriangle size={13} /> أحتاج مساعدة عاجلة
      </button>

      {activeEnrollment && (
        <button onClick={() => onOpenActive(activeEnrollment)} className="w-full text-right rounded-2xl p-4" style={{ background: T.surface, border: `1.5px solid ${T.primary}` }}>
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <Map size={16} color={T.primary} />
              <span className="text-sm font-bold" style={{ color: T.ink }}>{JOURNEY_MAP[activeEnrollment.journeyKey]?.name}</span>
            </div>
            {activeEnrollment.status === ENROLLMENT_STATUS.PAUSED ? (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: T.surfaceAlt, color: T.muted }}>موقوفة مؤقتاً</span>
            ) : (
              <ChevronLeft size={16} color={T.muted} />
            )}
          </div>
          <JourneyProgressRing enrollment={activeEnrollment} />
          <p className="text-[11px] mt-2" style={{ color: T.muted }}>
            {activeEnrollment.dayStates.filter((d) => d.status === DAY_STATUS.COMPLETED).length} من {activeEnrollment.totalDays} أيام
          </p>
        </button>
      )}

      {suggestion && !activeEnrollment && JOURNEY_MAP[suggestion.journeyKey] && (
        <div>
          <h3 className="text-sm font-bold mb-2" style={{ color: T.ink }}>مقترحة لك</h3>
          <div className="rounded-2xl p-4" style={{ background: T.accentSoft }}>
            <p className="text-xs leading-6 mb-3" style={{ color: T.primaryDark }}>{JOURNEY_SUGGESTION_COPY[suggestion.reasonMetric]}</p>
            <div className="flex gap-2">
              <button onClick={() => onOpenJourney(JOURNEY_MAP[suggestion.journeyKey])} className="flex-1 py-2 rounded-lg text-xs font-bold" style={{ background: T.primary, color: "#fff" }}>
                استكشفها
              </button>
            </div>
          </div>
        </div>
      )}

      <div>
        <h3 className="text-sm font-bold mb-2" style={{ color: T.ink }}>ما الجانب الذي ترغب في الاهتمام به الآن؟</h3>
        <div className="flex gap-2 overflow-x-auto pb-1">
          <button onClick={() => setCategoryFilter(null)} className="text-xs font-bold px-3 py-1.5 rounded-full whitespace-nowrap shrink-0" style={{ background: !categoryFilter ? T.primary : T.surfaceAlt, color: !categoryFilter ? "#fff" : T.muted }}>
            الكل
          </button>
          {JOURNEY_CATEGORIES.map((c) => (
            <button key={c.id} onClick={() => setCategoryFilter(c.id)} className="text-xs font-bold px-3 py-1.5 rounded-full whitespace-nowrap shrink-0" style={{ background: categoryFilter === c.id ? T.primary : T.surfaceAlt, color: categoryFilter === c.id ? "#fff" : T.muted }}>
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <h3 className="text-sm font-bold mb-2" style={{ color: T.ink }}>جميع الرحلات المتاحة</h3>
        {filteredCatalog.length === 0 ? (
          <div className="rounded-2xl p-6 text-center" style={{ background: T.surface }}>
            <Map size={22} color={T.muted} className="mx-auto mb-2" />
            <p className="text-xs" style={{ color: T.muted }}>ما فيه رحلات بهذي الفئة حالياً.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {filteredCatalog.map((j) => {
              const enrollment = enrollments.find((e) => e.journeyKey === j.journey_key && e.status !== ENROLLMENT_STATUS.ARCHIVED);
              return (
                <button key={j.journey_key} onClick={() => onOpenJourney(j)} className="w-full text-right rounded-2xl p-4" style={{ background: T.surface }}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-bold" style={{ color: T.ink }}>{j.name}</span>
                    <ChevronLeft size={15} color={T.muted} />
                  </div>
                  <p className="text-[11px] leading-5 mb-2" style={{ color: T.muted }}>{j.description}</p>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: T.surfaceAlt, color: T.muted }}>{j.duration_days} {j.duration_days > 10 ? "يوماً" : "أيام"}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: T.surfaceAlt, color: T.muted }}>{j.expected_daily_minutes} دقائق يومياً</span>
                    {j.is_context_overlay && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: T.surfaceAlt, color: T.primary }}>🔗 نسخة سياقية</span>
                    )}
                    {journeyTier(j) === "plus" && !STORE_MODE && (
                      <span data-testid="plus-badge" className="text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-0.5" style={{ background: T.primaryDark, color: "#fff" }}><Crown size={9} /> تنفس+</span>
                    )}
                    {journeyReviewStatus(j) !== "approved" && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: T.crisisSoft, color: T.crisis }}>🧪 قيد المراجعة السريرية</span>
                    )}
                    {enrollment && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: T.accentSoft, color: T.primaryDark }}>
                        {enrollment.status === ENROLLMENT_STATUS.COMPLETED ? "مكتملة" : "بدأتها"}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {completedEnrollments.length > 0 && (
        <div>
          <h3 className="text-sm font-bold mb-2" style={{ color: T.ink }}>رحلاتك المكتملة</h3>
          <div className="space-y-2">
            {completedEnrollments.map((e) => (
              <div key={e.id} className="rounded-2xl p-3 flex items-center justify-between" style={{ background: T.surface }}>
                <div className="flex items-center gap-2">
                  <BadgeCheck size={15} color={T.primary} />
                  <span className="text-xs font-bold" style={{ color: T.ink }}>{JOURNEY_MAP[e.journeyKey]?.name}</span>
                </div>
                <span className="text-[10px]" style={{ color: T.muted }}>{new Date(e.completedAt).toLocaleDateString("ar-SA-u-nu-latn")}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function JourneyIntakeScreen({ journey, onCrisis, onSubmit, onCancel }) {
  const T = useT();
  const [personalGoal, setPersonalGoal] = useState("");
  const [functionalScore, setFunctionalScore] = useState(5);
  const [desiredChange, setDesiredChange] = useState("");

  const canSubmit = personalGoal.trim().length > 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <button onClick={onCancel} aria-label="رجوع" className="w-11 h-11 shrink-0 flex items-center justify-center rounded-full" style={{ background: T.surfaceAlt }}>
          <ChevronRight size={16} color={T.muted} />
        </button>
        <h2 className="text-sm font-extrabold" style={{ color: T.ink }}>قبل ما نبدأ</h2>
      </div>
      <button onClick={onCrisis} className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold" style={{ background: T.crisisSoft, color: T.crisis }}>
        <AlertTriangle size={13} /> أحتاج مساعدة عاجلة
      </button>

      <div className="rounded-2xl p-5" style={{ background: T.surface }}>
        <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>وش هدفك الشخصي من رحلة "{journey.name}"؟</p>
        <textarea value={personalGoal} onChange={(e) => setPersonalGoal(e.target.value)} rows={2} className="w-full text-sm p-3 rounded-xl outline-none resize-none" style={{ background: T.surfaceAlt, color: T.ink }} />
      </div>

      <div className="rounded-2xl p-5" style={{ background: T.surface }}>
        <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>إلى أي درجة يؤثر هذا الجانب على يومك الآن؟</p>
        <input type="range" min={0} max={10} value={functionalScore} aria-label="درجة التأثير على يومك" onChange={(e) => setFunctionalScore(Number(e.target.value))} className="w-full" style={{ accentColor: T.primary }} />
        <div className="flex justify-between text-[11px] mt-1" style={{ color: T.muted }}>
          <span>0 = لا يؤثر</span>
          <span className="font-bold" style={{ color: T.primary }}>{functionalScore}</span>
          <span>10 = يؤثر بدرجة كبيرة جداً</span>
        </div>
      </div>

      <div className="rounded-2xl p-5" style={{ background: T.surface }}>
        <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>ما التغير الصغير الذي سيجعل الرحلة مفيدة لك؟ (اختياري)</p>
        <textarea value={desiredChange} onChange={(e) => setDesiredChange(e.target.value)} rows={2} className="w-full text-sm p-3 rounded-xl outline-none resize-none" style={{ background: T.surfaceAlt, color: T.ink }} />
      </div>

      <button
        onClick={() => canSubmit && onSubmit({ personalGoal, functionalScore, desiredChange })}
        disabled={!canSubmit}
        className="w-full py-3 rounded-xl text-sm font-bold"
        style={{ background: canSubmit ? T.accent : T.surfaceAlt, color: canSubmit ? "#fff" : T.muted }}
      >
        ابدأ الرحلة
      </button>
    </div>
  );
}

function JourneyOutroScreen({ journey, enrollment, onCrisis, onFinish }) {
  const T = useT();
  const [functionalScore, setFunctionalScore] = useState(enrollment.startFunctionalScore ?? 5);
  const [helpfulness, setHelpfulness] = useState(null);
  const [mostHelpful, setMostHelpful] = useState("");
  const [planChoice, setPlanChoice] = useState(null);
  const [nextStepText, setNextStepText] = useState("");
  const [done, setDone] = useState(false);

  const HELPFUL_OPTIONS = ["غير مفيد", "مفيد قليلاً", "مفيد", "مفيد جداً"];
  const completedDays = enrollment.dayStates.filter((d) => d.status === DAY_STATUS.COMPLETED);
  const scoreChanged = enrollment.startFunctionalScore !== null && functionalScore !== enrollment.startFunctionalScore;

  const finish = () => {
    onFinish({ functionalScore, helpfulness, mostHelpful, planChoice, nextStepText });
    setDone(true);
  };

  if (done) {
    return (
      <div className="rounded-2xl p-6 text-center" style={{ background: T.surface }}>
        <BadgeCheck size={28} color={T.primary} className="mx-auto mb-2" />
        <p className="text-sm font-bold" style={{ color: T.ink }}>أكملت رحلتك</p>
        <p className="text-xs mt-1 leading-6" style={{ color: T.muted }}>خذ لحظة لترى ما الذي نفعك وما الذي ترغب في الاستمرار عليه.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <button onClick={onCrisis} className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold" style={{ background: T.crisisSoft, color: T.crisis }}>
        <AlertTriangle size={13} /> أحتاج مساعدة عاجلة
      </button>

      <div className="rounded-2xl p-5" style={{ background: T.surface }}>
        <h3 className="text-sm font-bold mb-3" style={{ color: T.ink }}>ملخص رحلتك</h3>
        <p className="text-xs leading-6 mb-2" style={{ color: T.ink }}>الأيام المكتملة: {completedDays.length} من {journey.duration_days}.</p>
        <p className="text-xs leading-6" style={{ color: T.muted }}>هدفك: {enrollment.personalGoal || "—"}</p>
      </div>

      <div className="rounded-2xl p-5" style={{ background: T.surface }}>
        <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>إلى أي درجة يؤثر هذا الجانب على يومك الآن؟</p>
        <input type="range" min={0} max={10} value={functionalScore} aria-label="درجة التأثير على يومك" onChange={(e) => setFunctionalScore(Number(e.target.value))} className="w-full" style={{ accentColor: T.primary }} />
        <div className="flex justify-between text-[11px] mt-1" style={{ color: T.muted }}>
          <span>0 = لا يؤثر</span>
          <span className="font-bold" style={{ color: T.primary }}>{functionalScore}</span>
          <span>10 = يؤثر بدرجة كبيرة جداً</span>
        </div>
        {enrollment.startFunctionalScore !== null && (
          <p className="text-[11px] mt-2 leading-5" style={{ color: T.muted }}>
            بحسب تسجيلك، انتقلت من {enrollment.startFunctionalScore} إلى {functionalScore}
            {!scoreChanged && " (بدون تغيّر ملحوظ، وهذا طبيعي — مو فشل بالرحلة)"}.
          </p>
        )}
      </div>

      <div className="rounded-2xl p-5" style={{ background: T.surface }}>
        <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>هل كانت الرحلة مفيدة؟</p>
        <div className="grid grid-cols-2 gap-2">
          {HELPFUL_OPTIONS.map((o, i) => (
            <button key={i} onClick={() => setHelpfulness(i)} className="py-2 rounded-lg text-xs font-bold" style={{ background: helpfulness === i ? T.primary : T.surfaceAlt, color: helpfulness === i ? "#fff" : T.muted }}>
              {o}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl p-5" style={{ background: T.surface }}>
        <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>وش نفعك أكثر بهذي الرحلة؟ (اختياري)</p>
        <textarea value={mostHelpful} onChange={(e) => setMostHelpful(e.target.value)} rows={2} className="w-full text-sm p-3 rounded-xl outline-none resize-none" style={{ background: T.surfaceAlt, color: T.ink }} />
      </div>

      <div className="rounded-2xl p-5" style={{ background: T.surface }}>
        <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>تبي تحوّل خطوة من رحلتك إلى خطتك الأسبوعية؟</p>
        <div className="space-y-2 mb-3">
          {[{ v: "add", l: "نعم، أضفها إلى خطتي" }, { v: "skip", l: "لا، يكفيني كذا" }].map((o) => (
            <button key={o.v} onClick={() => setPlanChoice(o.v)} className="w-full text-right text-xs p-2.5 rounded-lg font-medium" style={{ background: planChoice === o.v ? T.primary : T.surfaceAlt, color: planChoice === o.v ? "#fff" : T.muted }}>
              {o.l}
            </button>
          ))}
        </div>
        {planChoice === "add" && (
          <textarea value={nextStepText} onChange={(e) => setNextStepText(e.target.value)} placeholder="اكتب الخطوة..." rows={2} className="w-full text-xs p-2.5 rounded-lg outline-none resize-none" style={{ background: T.surfaceAlt, color: T.ink }} />
        )}
      </div>

      <button onClick={finish} className="w-full py-3 rounded-xl text-sm font-bold" style={{ background: T.accent, color: "#fff" }}>
        إنهاء
      </button>
    </div>
  );
}

function JourneyDetailScreen({ journey, existingEnrollment, onBack, onStart, onCrisis, preflightResult, dayLocked, nextAvailableAt, onPause, onStop, onViewDaySummary, onRequirePlus }) {
  const T = useT();
  const [pauseConfirming, setPauseConfirming] = useState(false);
  const [stopConfirming, setStopConfirming] = useState(false);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <button onClick={onBack} aria-label="رجوع" className="w-11 h-11 shrink-0 flex items-center justify-center rounded-full" style={{ background: T.surfaceAlt }}>
          <ChevronRight size={16} color={T.muted} />
        </button>
        <h2 className="text-sm font-extrabold" style={{ color: T.ink }}>{journey.name}</h2>
      </div>

      {journeyReviewStatus(journey) !== "approved" && (
        <div className="rounded-2xl p-3" style={{ background: T.crisisSoft }}>
          <p className="text-[11px] font-bold leading-5" style={{ color: T.crisis }}>
            🧪 محتوى هذي الرحلة قيد المراجعة السريرية — نسخة تجريبية للاختبار الداخلي، مو منشورة للعموم بعد.
          </p>
        </div>
      )}

      <button onClick={onCrisis} className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold" style={{ background: T.crisisSoft, color: T.crisis }}>
        <AlertTriangle size={13} /> أحتاج مساعدة عاجلة
      </button>

      <div className="rounded-2xl p-5" style={{ background: T.surface }}>
        <h3 className="text-sm font-bold mb-2" style={{ color: T.ink }}>وش تساعدك هذي الرحلة تستكشفه</h3>
        <p className="text-xs leading-6 mb-3" style={{ color: T.ink }}>{journey.description}</p>
        <div className="space-y-1.5 mb-3">
          {journey.goals.map((g, i) => (
            <div key={i} className="flex items-start gap-2">
              <Check size={13} color={T.primary} className="mt-0.5 shrink-0" />
              <span className="text-xs leading-5" style={{ color: T.ink }}>{g}</span>
            </div>
          ))}
        </div>
        <h4 className="text-xs font-bold mt-3 mb-1" style={{ color: T.ink }}>وش ما تقدمه</h4>
        <p className="text-[11px] leading-5" style={{ color: T.muted }}>
          مو علاج نفسي كامل، ولا تشخيص، ولا بديل عن مختص — دعم ذاتي منظم بس.
        </p>
      </div>

      {existingEnrollment && existingEnrollment.dayStates.some((d) => d.status === DAY_STATUS.COMPLETED) && onViewDaySummary && (
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <h4 className="text-xs font-bold mb-2" style={{ color: T.ink }}>أيام رحلتك</h4>
          <div className="grid grid-cols-7 gap-1.5">
            {existingEnrollment.dayStates.map((d) => {
              const dayDef = journey.days.find((jd) => jd.day_number === d.dayNumber);
              const isDone = d.status === DAY_STATUS.COMPLETED;
              return (
                <button
                  key={d.dayNumber}
                  onClick={() => isDone && onViewDaySummary(d.dayNumber)}
                  disabled={!isDone}
                  className="aspect-square rounded-lg flex items-center justify-center text-[10px] font-bold"
                  style={{ background: isDone ? T.primary : T.surfaceAlt, color: isDone ? "#fff" : T.muted }}
                  title={dayDef?.title}
                >
                  {d.dayNumber}
                </button>
              );
            })}
          </div>
          <p className="text-[10px] mt-2" style={{ color: T.muted }}>اضغط أي يوم مكتمل لمراجعة ملخصه.</p>
        </div>
      )}

      <div className="rounded-2xl p-5" style={{ background: T.surface }}>
        <div className="grid grid-cols-2 gap-3 mb-3">
          <div>
            <p className="text-[10px]" style={{ color: T.muted }}>المدة</p>
            <p className="text-sm font-bold" style={{ color: T.ink }}>{journey.duration_days} {journey.duration_days > 10 ? "يوماً" : "أيام"}</p>
          </div>
          <div>
            <p className="text-[10px]" style={{ color: T.muted }}>الوقت اليومي المتوقع</p>
            <p className="text-sm font-bold" style={{ color: T.ink }}>{journey.expected_daily_minutes} دقائق</p>
          </div>
        </div>
        <h4 className="text-xs font-bold mb-1" style={{ color: T.ink }}>مثال لخطوة يوم</h4>
        <p className="text-[11px] leading-5" style={{ color: T.muted }}>{journey.days[0]?.daily_action?.text}</p>
      </div>

      <div className="rounded-2xl p-5" style={{ background: T.surface }}>
        <h4 className="text-xs font-bold mb-1" style={{ color: T.ink }}>الخصوصية واستخدام سند</h4>
        <p className="text-[11px] leading-5" style={{ color: T.muted }}>
          إجاباتك بهذي الرحلة تُحفظ بحسابك بس. استخدام سند داخل الرحلة اختياري تماماً، وما يرسل له إلا ملخص محدود عند الحاجة.
        </p>
      </div>

      {journey.cautions?.length > 0 && (
        <div className="rounded-2xl p-4" style={{ background: T.accentSoft }}>
          <p className="text-[11px] font-bold mb-1" style={{ color: T.primaryDark }}>تنبيه مهم</p>
          {journey.cautions.map((c, i) => (
            <p key={i} className="text-[11px] leading-5" style={{ color: T.primaryDark }}>{c}</p>
          ))}
        </div>
      )}

      {dayLocked && (
        <div className="rounded-2xl p-4 flex items-start gap-2" style={{ background: T.accentSoft }}>
          <PauseCircle size={16} color={T.primaryDark} className="mt-0.5 shrink-0" />
          <p className="text-xs leading-6" style={{ color: T.primaryDark }}>
            خطوة اليوم الجاية بتتاح {new Date(nextAvailableAt).toLocaleDateString("ar-SA-u-nu-latn")} — خذ راحتك، مافيه داعي تستعجل.
          </p>
        </div>
      )}

      {!preflightResult.allowed && (
        <div className="rounded-2xl p-4" style={{ background: T.crisisSoft }}>
          {preflightResult.reasons.map((r, i) => (
            <p key={i} className="text-xs leading-6" style={{ color: T.crisis }}>{r}</p>
          ))}
        </div>
      )}

      {!preflightResult.allowed && onRequirePlus ? (
        <button data-testid="journey-require-plus" onClick={onRequirePlus} className="w-full py-3 rounded-xl text-sm font-bold" style={{ background: T.accent, color: "#fff" }}>
          شوف الباقات
        </button>
      ) : (
      <button
        onClick={() => preflightResult.allowed && !dayLocked && onStart()}
        disabled={!preflightResult.allowed || dayLocked}
        className="w-full py-3 rounded-xl text-sm font-bold"
        style={{ background: preflightResult.allowed && !dayLocked ? T.accent : T.surfaceAlt, color: preflightResult.allowed && !dayLocked ? "#fff" : T.muted }}
      >
        {dayLocked ? "لسا مو وقتها" : existingEnrollment ? "واصل رحلتك" : "ابدأ الرحلة"}
      </button>
      )}

      {existingEnrollment && existingEnrollment.status === ENROLLMENT_STATUS.ACTIVE && onPause && (
        pauseConfirming ? (
          <div className="rounded-2xl p-4" style={{ background: T.surface }}>
            <p className="text-xs leading-6 mb-3" style={{ color: T.ink }}>تأكيد: بتوقف الرحلة مؤقتاً؟ تقدر ترجع لها أي وقت من نفس مكانك.</p>
            <div className="flex gap-2">
              <button onClick={() => { onPause(); setPauseConfirming(false); }} className="flex-1 py-2.5 rounded-lg text-xs font-bold" style={{ background: T.accent, color: "#fff" }}>تأكيد الإيقاف</button>
              <button onClick={() => setPauseConfirming(false)} className="px-4 py-2.5 rounded-lg text-xs font-bold" style={{ background: T.surfaceAlt, color: T.muted }}>تراجع</button>
            </div>
          </div>
        ) : (
          <button onClick={() => setPauseConfirming(true)} className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold" style={{ background: T.surfaceAlt, color: T.muted }}>
            <PauseCircle size={13} /> أوقف الرحلة مؤقتاً
          </button>
        )
      )}

      {existingEnrollment && [ENROLLMENT_STATUS.ACTIVE, ENROLLMENT_STATUS.PAUSED].includes(existingEnrollment.status) && onStop && (
        stopConfirming ? (
          <div className="rounded-2xl p-4" style={{ background: T.crisisSoft }}>
            <p className="text-xs leading-6 mb-3" style={{ color: T.crisis }}>تأكيد: بتنهي الرحلة؟ هذا التسجيل يُقفل في حسابك، والبدء فيها من جديد غير متاح حالياً.</p>
            <div className="flex gap-2">
              <button onClick={() => { onStop(); setStopConfirming(false); }} className="flex-1 py-2.5 rounded-lg text-xs font-bold" style={{ background: T.crisis, color: "#fff" }}>تأكيد الإنهاء</button>
              <button onClick={() => setStopConfirming(false)} className="px-4 py-2.5 rounded-lg text-xs font-bold" style={{ background: T.surfaceAlt, color: T.muted }}>تراجع</button>
            </div>
          </div>
        ) : (
          <button onClick={() => setStopConfirming(true)} className="w-full text-xs py-1" style={{ color: T.muted }}>
            أنهِ الرحلة
          </button>
        )
      )}
    </div>
  );
}

function JourneyDaySummaryScreen({ journey, enrollment, dayNumber, onBack, onCrisis }) {
  const T = useT();
  const day = journey.days.find((d) => d.day_number === dayNumber);
  const dayState = enrollment.dayStates.find((d) => d.dayNumber === dayNumber);
  if (!day || !dayState) return null;

  const checkOut = dayState.checkOutResult;
  const HELPFUL_OPTIONS = ["غير مفيد", "مفيد قليلاً", "مفيد", "مفيد جداً"];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <button onClick={onBack} aria-label="رجوع" className="w-11 h-11 shrink-0 flex items-center justify-center rounded-full" style={{ background: T.surfaceAlt }}>
          <ChevronRight size={16} color={T.muted} />
        </button>
        <h2 className="text-sm font-extrabold" style={{ color: T.ink }}>اليوم {dayNumber} — {day.title}</h2>
      </div>
      <button onClick={onCrisis} className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold" style={{ background: T.crisisSoft, color: T.crisis }}>
        <AlertTriangle size={13} /> أحتاج مساعدة عاجلة
      </button>

      <div className="rounded-2xl p-5" style={{ background: T.surface }}>
        <p className="text-[11px] font-bold mb-1" style={{ color: T.primary }}>معرفة اليوم</p>
        <p className="text-xs leading-6 mb-4" style={{ color: T.ink }}>{day.learning}</p>

        {day.reflection.questions.map((q, i) => (
          <div key={i} className="mb-3">
            <p className="text-[11px] font-bold mb-1" style={{ color: T.primary }}>{q}</p>
            <p className="text-xs leading-6" style={{ color: T.ink }}>{dayState.draftPayload?.reflectionAnswers?.[i] || "—"}</p>
          </div>
        ))}

        <div className="mb-3">
          <p className="text-[11px] font-bold mb-1" style={{ color: T.primary }}>خطوتك</p>
          <p className="text-xs leading-6" style={{ color: T.ink }}>{checkOut?.actionText || "—"}</p>
        </div>

        {checkOut && (
          <div>
            <p className="text-[11px] font-bold mb-1" style={{ color: T.primary }}>تقييمك</p>
            <p className="text-xs leading-6" style={{ color: T.ink }}>
              {day.check_out.type === "self_rating" ? `${checkOut.value}/10` : HELPFUL_OPTIONS[checkOut.value] || "—"}
            </p>
          </div>
        )}
      </div>

      <p className="text-[10px] text-center" style={{ color: T.muted }}>
        اكتمل بتاريخ {new Date(dayState.completedAt).toLocaleDateString("ar-SA-u-nu-latn")}
      </p>
    </div>
  );
}

function JourneyDayScreen({ journey, enrollment, dayNumber, onSaveDraft, onCompleteDay, onExit, onCrisis, onOpenCbtTool }) {
  const T = useT();
  const day = journey.days.find((d) => d.day_number === dayNumber);
  const dayState = enrollment.dayStates.find((d) => d.dayNumber === dayNumber);
  const draft = dayState?.draftPayload || {};

  const [step, setStep] = useState(draft.step || 0);
  const [reflectionAnswers, setReflectionAnswers] = useState(draft.reflectionAnswers || day.reflection.questions.map(() => ""));
  const [actionText, setActionText] = useState(draft.actionText || day.daily_action.text);
  const [checkOutValue, setCheckOutValue] = useState(draft.checkOutValue ?? (day.check_out.type === "self_rating" ? 5 : null));

  const STEPS = ["opening", "learning", "reflection", "practice", "daily_action", "check_out"];
  const totalSteps = STEPS.length;

  const currentPayload = () => ({ step, reflectionAnswers, actionText, checkOutValue });
  const persistDraft = (s) => onSaveDraft({ ...currentPayload(), step: s });

  const goNext = () => {
    if (step === totalSteps - 1) {
      // Last step (check_out) — complete the day instead of advancing further.
      onCompleteDay(dayNumber, { type: day.check_out.type, value: checkOutValue, actionText });
      return;
    }
    const next = step + 1;
    setStep(next);
    persistDraft(next);
  };
  const goBack = () => setStep((s) => Math.max(0, s - 1));
  const saveAndExit = () => { persistDraft(step); onExit(); };

  const requiredReflectionMissing = day.reflection.required.some((req, i) => req && !reflectionAnswers[i]?.trim());

  if (!day) return null;

  if (step === 0) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <button onClick={saveAndExit} className="text-xs font-bold" style={{ color: T.muted }}>حفظ والخروج</button>
          <span className="text-[11px]" style={{ color: T.muted }}>اليوم {dayNumber} من {journey.duration_days}</span>
        </div>
        <div className="rounded-2xl p-5" style={{ background: T.primaryDark }}>
          <p className="text-xs mb-2" style={{ color: "#D9E7E3" }}>{day.title}</p>
          <p className="text-sm text-white leading-7">{day.opening}</p>
        </div>
        <button onClick={onCrisis} className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] font-bold" style={{ background: T.crisisSoft, color: T.crisis }}>
          <AlertTriangle size={11} /> أحتاج مساعدة عاجلة
        </button>
        <button onClick={goNext} className="w-full py-3 rounded-xl text-sm font-bold" style={{ background: T.accent, color: "#fff" }}>
          ابدأ خطوة اليوم
        </button>
      </div>
    );
  }

  const Chrome = ({ children, canNext, nextLabel = "التالي" }) => (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button onClick={saveAndExit} className="text-xs font-bold" style={{ color: T.muted }}>حفظ والخروج</button>
        <span className="text-[11px]" style={{ color: T.muted }}>اليوم {dayNumber} من {journey.duration_days}</span>
      </div>
      <button onClick={onCrisis} className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] font-bold" style={{ background: T.crisisSoft, color: T.crisis }}>
        <AlertTriangle size={11} /> أحتاج مساعدة عاجلة
      </button>
      <CBTProgressBar step={step} total={totalSteps} />
      {children}
      <div className="flex gap-2">
        <button onClick={goBack} className="px-4 py-3 rounded-xl text-sm font-bold" style={{ background: T.surfaceAlt, color: T.muted }}>السابق</button>
        <button onClick={goNext} disabled={!canNext} className="flex-1 py-3 rounded-xl text-sm font-bold" style={{ background: canNext ? T.accent : T.surfaceAlt, color: canNext ? "#fff" : T.muted }}>
          {nextLabel}
        </button>
      </div>
    </div>
  );

  if (step === 1) {
    return (
      <Chrome canNext={true}>
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <h3 className="text-sm font-bold mb-2" style={{ color: T.ink }}>معرفة اليوم</h3>
          <p className="text-xs leading-7" style={{ color: T.ink }}>{day.learning}</p>
        </div>
      </Chrome>
    );
  }

  if (step === 2) {
    return (
      <Chrome canNext={!requiredReflectionMissing}>
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <h3 className="text-sm font-bold mb-3" style={{ color: T.ink }}>تأمّل</h3>
          {day.reflection.questions.map((q, i) => (
            <div key={i} className="mb-3">
              <p className="text-xs font-bold mb-2" style={{ color: T.ink }}>{q}{!day.reflection.required[i] && <span className="font-normal" style={{ color: T.muted }}> (اختياري)</span>}</p>
              <textarea
                value={reflectionAnswers[i]}
                onChange={(e) => setReflectionAnswers((a) => a.map((x, j) => (j === i ? e.target.value : x)))}
                rows={2}
                className="w-full text-sm p-3 rounded-xl outline-none resize-none"
                style={{ background: T.surfaceAlt, color: T.ink }}
              />
            </div>
          ))}
        </div>
      </Chrome>
    );
  }

  if (step === 3) {
    return (
      <Chrome canNext={true}>
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <h3 className="text-sm font-bold mb-2" style={{ color: T.ink }}>تمرين اليوم</h3>
          <p className="text-xs leading-6 mb-3" style={{ color: T.muted }}>{day.practice.instructions}</p>
          {day.practice.type === "cbt_tool_practice" && onOpenCbtTool && (
            <button onClick={() => onOpenCbtTool(day.practice.toolId)} className="w-full py-2.5 rounded-lg text-sm font-bold" style={{ background: T.accent, color: "#fff" }}>
              افتح {CBT_TOOL_MAP[day.practice.toolId]?.title}
            </button>
          )}
        </div>
      </Chrome>
    );
  }

  if (step === 4) {
    return (
      <Chrome canNext={day.daily_action.optional || actionText.trim().length > 0}>
        <div className="rounded-2xl p-5" style={{ background: T.surface }}>
          <h3 className="text-sm font-bold mb-2" style={{ color: T.ink }}>خطوة اليوم{day.daily_action.optional && <span className="font-normal" style={{ color: T.muted }}> (اختياري)</span>}</h3>
          <textarea value={actionText} onChange={(e) => setActionText(e.target.value)} rows={3} className="w-full text-sm p-3 rounded-xl outline-none resize-none mb-2" style={{ background: T.surfaceAlt, color: T.ink }} />
          <p className="text-[11px] leading-5" style={{ color: T.muted }}>لم يناسبك اليوم؟ يمكنك العودة عندما تكون مستعداً أو تصغير الخطوة.</p>
        </div>
      </Chrome>
    );
  }

  // step 5 — check_out
  const HELPFUL_OPTIONS = ["غير مفيد", "مفيد قليلاً", "مفيد", "مفيد جداً"];
  return (
    <Chrome canNext={checkOutValue !== null} nextLabel="إنهاء اليوم">
      <div className="rounded-2xl p-5" style={{ background: T.surface }}>
        <h3 className="text-sm font-bold mb-3" style={{ color: T.ink }}>
          {day.check_out.type === "self_rating" ? "قبل ما نختم — تقييم سريع" : "كيف كان يومك؟"}
        </h3>
        {day.check_out.type === "self_rating" ? (
          <>
            <input type="range" min={0} max={10} value={checkOutValue ?? 5} aria-label="تقييمك من 0 إلى 10" onChange={(e) => setCheckOutValue(Number(e.target.value))} className="w-full" style={{ accentColor: T.primary }} />
            <div className="text-center text-xs font-bold mt-1" style={{ color: T.primary }}>{checkOutValue ?? 5}/10</div>
          </>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {HELPFUL_OPTIONS.map((o, i) => (
              <button key={i} onClick={() => setCheckOutValue(i)} className="py-2 rounded-lg text-xs font-bold" style={{ background: checkOutValue === i ? T.primary : T.surfaceAlt, color: checkOutValue === i ? "#fff" : T.muted }}>
                {o}
              </button>
            ))}
          </div>
        )}
      </div>
      {day.safety_and_referral?.text && (
        <div className="rounded-2xl p-3" style={{ background: T.accentSoft }}>
          <p className="text-[11px] leading-5" style={{ color: T.primaryDark }}>{day.safety_and_referral.text}</p>
        </div>
      )}
    </Chrome>
  );
}

/* ===========================================================
   «دفاتر تنفس» — Guided Notebooks engine (Phase 1: core + Phase 2: 4 free templates)

   ENGINEERING DECISION LOG (per spec section 3.10):
   - Content storage: same as Journeys — no CMS/DB exists, so
     templates are immutable in-file objects (NOTEBOOK_TEMPLATES),
     versioned via `content_version`.
   - Free journals (existing) are UNTOUCHED — this module adds a
     parallel, separate `notebookEntries` state; it does not migrate
     or restructure `gratitude`/journal data at all (spec 3.11:
     "لا تنفذ ترحيلًا هدّامًا"). No migration was needed or performed.
   - Encryption / search-with-encryption / RLS / offline conflict
     resolution / kill switch with server enforcement: require a
     real backend + database that do not exist in this prototype.
     NOT faked here — see docs/marsah-guided-notebooks.md for the
     honest gap table.
   - `local_only` mode (spec requirement: notebook text never leaves
     the device without explicit consent): trivially satisfied here
     because this prototype has no network call anywhere in the
     notebook save/complete path — entries live in React state only.

   CONTENT REVIEW STATUS: every template below is `review_required`.
   None are `approved` — no licensed clinical reviewer is credited
   on this project. Enforced in code (`canOpenNotebook`), not just
   documented.
=========================================================== */

const NOTEBOOK_CATEGORIES = [
  { id: "self_emotions", label: "فهم النفس والمشاعر" },
  { id: "decisions_problems", label: "القرارات والمشكلات" },
  { id: "relationships_boundaries", label: "العلاقات والحدود" },
  { id: "kindness_growth", label: "الرفق والنمو" },
  { id: "specialist_prep", label: "الاستعداد للمختص" },
];

// The 10 required field types (spec section 6). `ranking` and
// `preview_and_select` are declared for schema completeness; only
// the types actually used by the 4 free templates below have a
// concrete renderer in Phase 2 — see NotebookQuestionField.
const NOTEBOOK_FIELD_TYPES = [
  "short_text", "long_text", "single_choice", "multi_choice",
  "feelings_list", "intensity_scale", "optional_date",
  "dynamic_list", "ranking", "preview_and_select",
];

const NOTEBOOK_ENTRY_STATUS = {
  DRAFT: "draft", COMPLETED: "completed", ARCHIVED: "archived",
  DELETED_PENDING: "deleted_pending", DELETED: "deleted",
};

// Enforced transitions (spec section 6: "آلة حالات الدفتر"). Editing
// a completed notebook stays `completed` (bumps revision) — it never
// silently reverts to draft.
const NOTEBOOK_TRANSITIONS = {
  draft: ["completed", "deleted_pending"],
  completed: ["archived", "deleted_pending"],
  archived: ["deleted_pending"],
  deleted_pending: ["deleted", "draft", "completed", "archived"], // restorable from a "trash" state
  deleted: [],
};

function transitionNotebookEntry(entry, toStatus) {
  const allowed = NOTEBOOK_TRANSITIONS[entry.status] || [];
  if (!allowed.includes(toStatus)) return { ok: false, error: `انتقال غير مسموح: ${entry.status} → ${toStatus}` };
  return { ok: true, entry: { ...entry, status: toStatus, updatedAt: Date.now() } };
}

/* NOTEBOOK_LAUNCH_CONFIG حُذف — انظر isNotebookPublished() أعلى الملف. */


/* ---------- Content validator ---------- */
function validateNotebookTemplate(t) {
  const errors = [];
  if (!t.template_key) errors.push("template_key مفقود");
  if (!t.name || !t.description) errors.push("الاسم أو الوصف مفقود");
  if (!t.questions || t.questions.length === 0) errors.push("لا توجد أسئلة");
  const seenKeys = new Set();
  (t.questions || []).forEach((q, i) => {
    if (!q.key) errors.push(`السؤال ${i + 1}: مفتاح مفقود`);
    if (seenKeys.has(q.key)) errors.push(`مفتاح مكرر: ${q.key}`);
    seenKeys.add(q.key);
    if (!NOTEBOOK_FIELD_TYPES.includes(q.type)) errors.push(`السؤال ${i + 1} (${q.key}): نوع غير مدعوم "${q.type}"`);
    if (!q.prompt) errors.push(`السؤال ${i + 1} (${q.key}): نص السؤال مفقود`);
  });
  (t.linkedTools || []).forEach((toolId) => {
    if (!CBT_TOOL_MAP[toolId]) errors.push(`مرجع أداة مكسور: ${toolId}`);
  });
  if (t.clinical_review_status === "approved" && !t.reviewer_id) errors.push("لا يمكن اعتماد محتوى بدون reviewer_id فعلي");
  return { valid: errors.length === 0, errors };
}

/* ---------- Preflight ---------- */
function canOpenNotebook({ template, hasPlusAccess }) {
  const reasons = [];
  if (!template) return { allowed: false, reasons: ["الدفتر غير موجود"] };
  if (!isNotebookPublished(template)) reasons.push("هذا الدفتر غير متاح حالياً");
  else if (notebookReviewStatus(template) !== "approved") reasons.push("محتوى هذا الدفتر قيد المراجعة السريرية ولسا ما نُشر للعموم");
  if (notebookTier(template) === "plus" && !hasPlusAccess) reasons.push(STORE_MODE ? "هذا الدفتر غير متاح لحسابك حالياً" : "هذا الدفتر يحتاج اشتراك تنفس+");
  return { allowed: reasons.length === 0, reasons };
}

/* ---------- Entry lifecycle ---------- */
function createNotebookEntry(template) {
  return {
    id: `nb-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    templateKey: template.template_key,
    templateVersion: template.content_version,
    status: NOTEBOOK_ENTRY_STATUS.DRAFT,
    answers: {}, // { [questionKey]: value }
    revision: 1,
    helpfulness: null,
    lastPromptKey: template.questions[0]?.key || null,
    startedAt: Date.now(),
    completedAt: null,
    updatedAt: Date.now(),
  };
}

function saveNotebookAnswer(entry, questionKey, value, lastPromptKey) {
  return {
    ...entry,
    answers: { ...entry.answers, [questionKey]: value },
    lastPromptKey: lastPromptKey ?? entry.lastPromptKey,
    updatedAt: Date.now(),
  };
}

// Idempotent + revision bump per spec section 6 ("تعديل الدفتر بعد
// الإكمال يزيد revision ويبقي الحالة completed").
function completeNotebookEntry(entry) {
  if (entry.status === NOTEBOOK_ENTRY_STATUS.COMPLETED) {
    return { ...entry, revision: entry.revision + 1, updatedAt: Date.now() };
  }
  const t = transitionNotebookEntry(entry, NOTEBOOK_ENTRY_STATUS.COMPLETED);
  return t.ok ? { ...t.entry, completedAt: Date.now() } : entry;
}

/* ---------------------------------------------------------
   Notebook templates — original Arabic wording expanding the
   spec's question outlines. ALL: clinical_review_status = "review_required".
--------------------------------------------------------- */
const NOTEBOOK_NEED_RIGHT_NOW = {
  template_key: "need_right_now",
  name: "ما الذي أحتاجه الآن؟",
  description: "يساعدك تنتقل من شعور عام بالثقل إلى احتياج واضح وخطوة بسيطة.",
  category: "self_emotions",
  expected_minutes: "5-8",
  subscription_tier: "free",
  release_status: "review_required",
  clinical_review_status: "review_required",
  reviewer_id: null, reviewed_at: null,
  content_version: "1.0.0",
  content_provenance: "original_marsa", license_status: "original",
  sensitiveWarning: null,
  linkedTools: ["solve_problem"],
  suggestedOutputs: ["save_only", "breathing_tool", "solve_problem_tool", "weekly_step", "discuss_sand"],
  questions: [
    { key: "current_state", type: "long_text", prompt: "ما الذي يحدث معك الآن؟", required: true },
    { key: "closest_feelings", type: "feelings_list", prompt: "ما المشاعر الأقرب لما تشعر به؟", required: true },
    { key: "feeling_intensity", type: "intensity_scale", prompt: "ما شدة الشعور الأبرز من 0 إلى 10؟", required: true },
    { key: "body_notice", type: "short_text", prompt: "ماذا تلاحظ في جسدك؟", required: false },
    {
      key: "need_type", type: "single_choice", prompt: "ما الذي تحتاجه أكثر الآن؟", required: true,
      options: ["راحة", "فهم", "دعم", "مساحة", "خطوة عملية", "تواصل", "شيء آخر"], allowOtherText: true,
    },
    { key: "actionable_part", type: "short_text", prompt: "أي جزء من هذا الاحتياج يمكنك الاهتمام به اليوم؟", required: true },
    { key: "smallest_step", type: "short_text", prompt: "ما أصغر خطوة لطيفة وواقعية يمكنك اتخاذها؟", required: true },
  ],
};

const NOTEBOOK_UNDERSTAND_EMOTION = {
  template_key: "understand_emotion",
  name: "افهم شعورك",
  description: "يساعدك تفهم شعور معين من جذوره: الموقف، الفكرة، والاستجابة اللي تبعته.",
  category: "self_emotions",
  expected_minutes: "6-10",
  subscription_tier: "free",
  release_status: "review_required",
  clinical_review_status: "review_required",
  reviewer_id: null, reviewed_at: null,
  content_version: "1.0.0",
  content_provenance: "original_marsa", license_status: "original",
  sensitiveWarning: null,
  linkedTools: ["understand_cycle", "check_thought"],
  suggestedOutputs: ["save_only", "understand_cycle_tool", "check_thought_tool", "breathing_tool"],
  questions: [
    { key: "target_feeling", type: "short_text", prompt: "ما الشعور الذي تريد فهمه؟", required: true },
    { key: "feeling_intensity", type: "intensity_scale", prompt: "ما شدته من 0 إلى 10؟", required: true },
    { key: "body_location", type: "short_text", prompt: "أين تلاحظه في جسدك؟", required: false },
    { key: "preceding_situation", type: "long_text", prompt: "ما الموقف الذي سبق ظهوره؟ اكتب ما حدث بدون تفسير النوايا.", required: true },
    { key: "passing_thought", type: "long_text", prompt: "ما الفكرة التي مرت في ذهنك؟", required: true },
    { key: "urge", type: "short_text", prompt: "ما الذي شعرت برغبة في فعله أو تجنبه؟", required: true },
    { key: "possible_meaning", type: "short_text", prompt: "ما الذي قد يشير إليه هذا الشعور بالنسبة لاحتياج أو قيمة عندك؟ (تأمّل، مو تفسير مؤكد)", required: false },
    { key: "respectful_response", type: "short_text", prompt: "ما الاستجابة الأكثر احتراماً لنفسك وللآخرين الآن؟", required: true },
  ],
};

const NOTEBOOK_DIFFICULT_DECISION = {
  template_key: "difficult_decision",
  name: "قرار يحيّرني",
  description: "يساعدك ترتب خيارات قرار يشغلك، بدون ما يختار الدفتر أو سند القرار نيابة عنك.",
  category: "decisions_problems",
  expected_minutes: "8-10",
  subscription_tier: "free",
  release_status: "review_required",
  clinical_review_status: "review_required",
  reviewer_id: null, reviewed_at: null,
  content_version: "1.0.0",
  content_provenance: "original_marsa", license_status: "original",
  sensitiveWarning: "لو القرار طبي أو قانوني أو مالي عالي المخاطر، هذا الدفتر يساعدك ترتب الأسئلة والمعلومات بس — ويوجّهك للمختص المناسب، ما يقدّم توصية نهائية.",
  linkedTools: [],
  suggestedOutputs: ["save_only", "weekly_step", "discuss_sand"],
  questions: [
    { key: "the_decision", type: "long_text", prompt: "ما القرار الذي يشغلك؟", required: true },
    { key: "deadline", type: "optional_date", prompt: "هل يوجد موعد حقيقي لاتخاذه؟", required: false },
    { key: "options_list", type: "dynamic_list", prompt: "ما الخيارات المتاحة؟ (يمكن تضيف تأجيل القرار كخيار)", required: true },
    { key: "values", type: "short_text", prompt: "ما القيم أو الأولويات المهمة لك هنا؟", required: true },
    { key: "known_unknown", type: "long_text", prompt: "ماذا تعرف عن كل خيار، وما الذي ما زال مجهولاً؟", required: true },
    { key: "reversible", type: "single_choice", prompt: "هل القرار قابل للتعديل أو الرجوع عنه؟", required: true, options: ["نعم", "لا", "غير متأكد"] },
    { key: "small_info_step", type: "short_text", prompt: "ما المعلومة أو التجربة الصغيرة اللي تساعدك تعرف أكثر؟", required: false },
    { key: "next_step", type: "short_text", prompt: "ما خطوتك التالية؟ (بدون إجبارك على اختيار نهائي الآن)", required: true },
  ],
};

const NOTEBOOK_REALISTIC_GRATITUDE = {
  template_key: "realistic_gratitude",
  name: "امتنان واقعي",
  description: "ملاحظة شيء له قيمة، بدون إنكار يوم صعب أو إجبار على شعور إيجابي.",
  category: "kindness_growth",
  expected_minutes: "3-5",
  subscription_tier: "free",
  release_status: "review_required",
  clinical_review_status: "review_required",
  reviewer_id: null, reviewed_at: null,
  content_version: "1.0.0",
  content_provenance: "original_marsa", license_status: "original",
  sensitiveWarning: null,
  linkedTools: [],
  suggestedOutputs: ["save_only"],
  questions: [
    { key: "one_thing", type: "short_text", prompt: "هل يوجد شيء واحد تقدّره اليوم، مهما كان صغير؟", required: false },
    { key: "thing_kind", type: "single_choice", prompt: "هل هو شخص، لحظة، قدرة، مكان، فرصة، أو شيء آخر؟", required: false, options: ["شخص", "لحظة", "قدرة", "مكان", "فرصة", "شيء آخر"], allowOtherText: true },
    { key: "why_it_mattered", type: "short_text", prompt: "ليش كان مهم لك؟", required: false },
    { key: "keep_or_express", type: "single_choice", prompt: "تبي تعبّر عنه أو تحتفظ فيه لنفسك؟", required: false, options: ["أعبّر عنه", "أحتفظ فيه لنفسي"] },
    { key: "gratitude_sentence", type: "short_text", prompt: "اكتب جملة قصيرة تصف امتنانك، بدون ما تحتاج تصف يومك كامل بأنه جيد.", required: false },
  ],
};

const NOTEBOOK_UNRESOLVED_SITUATION = {
  template_key: "unresolved_situation", name: "موقف لم أتجاوزه",
  description: "يساعدك ترتب مشاعرك حول موقف ما زال عالقاً في ذهنك.",
  category: "self_emotions", expected_minutes: "8-12", subscription_tier: "plus",
  release_status: "review_required", clinical_review_status: "review_required", reviewer_id: null, reviewed_at: null,
  content_version: "1.0.0", content_provenance: "original_marsa", license_status: "original",
  sensitiveWarning: "هذا الدفتر ليس لمعالجة الصدمات. لو الموقف اعتداء أو تهديد أو يعيد تجربة صادمة بشدة، الدعم المتخصص ومسار الأمان أولوية.",
  linkedTools: [], suggestedOutputs: ["save_only", "discuss_sand"],
  questions: [
    { key: "what_happened", type: "long_text", prompt: "ما الذي حدث؟ صف الوقائع التي تعرفها.", required: true },
    { key: "stuck_part", type: "short_text", prompt: "ما الجزء الذي ما زال عالقاً في ذهنك؟", required: true },
    { key: "feeling_intensity", type: "intensity_scale", prompt: "ما الشعور الأبرز عند تذكره؟ وما شدته؟", required: true },
    { key: "meaning_given", type: "long_text", prompt: "ما المعنى الذي أعطيته للموقف؟", required: true },
    { key: "fact_vs_interpretation", type: "long_text", prompt: "ما الذي تعرفه حقيقة، وما الذي تفسره أو تتوقعه؟", required: true },
    { key: "what_needed_then", type: "short_text", prompt: "ما الذي كنت تحتاجه في ذلك الموقف؟", required: false },
    { key: "what_needed_now", type: "single_choice", prompt: "ما الذي تحتاجه الآن؟", required: true, options: ["فهم", "تعبير", "حد", "خطوة عملية", "ترك مساحة للوقت"] },
    { key: "act_or_save", type: "single_choice", prompt: "هل ترغب في فعل شيء الآن أم حفظ ما كتبته فقط؟", required: true, options: ["أفعل شيء الآن", "أحفظ ما كتبته فقط"] },
  ],
};

const NOTEBOOK_DAILY_DRAIN = {
  template_key: "daily_drain", name: "ما الذي استنزفني اليوم؟",
  description: "يساعدك تحدد مصدر استنزاف طاقتك اليوم وتجد شي صغير يعيد لك جزء منها.",
  category: "self_emotions", expected_minutes: "5-8", subscription_tier: "plus",
  release_status: "review_required", clinical_review_status: "review_required", reviewer_id: null, reviewed_at: null,
  content_version: "1.0.0", content_provenance: "original_marsa", license_status: "original",
  sensitiveWarning: null, linkedTools: ["activate_day"], suggestedOutputs: ["save_only", "activate_day_tool", "weekly_step"],
  questions: [
    { key: "when_dropped", type: "short_text", prompt: "متى شعرت أن طاقتك انخفضت اليوم؟", required: true },
    { key: "drain_type", type: "single_choice", prompt: "ما نوع الاستنزاف؟", required: true, options: ["جسدي", "ذهني", "عاطفي", "اجتماعي", "غير واضح"] },
    { key: "before_during", type: "short_text", prompt: "ما الذي حدث قبله أو أثناءه؟", required: true },
    { key: "what_did_after", type: "short_text", prompt: "ما الذي فعلته بعد ذلك؟", required: true },
    { key: "did_it_help", type: "short_text", prompt: "هل ساعدك شيء ولو قليلاً؟", required: false },
    { key: "reduce_tomorrow", type: "short_text", prompt: "ما الشيء الذي تستطيع تقليله أو تغييره غداً؟", required: false },
    { key: "small_recovery", type: "short_text", prompt: "ما الشيء الصغير الذي يساعدك على الاستعادة؟", required: true },
  ],
};

const NOTEBOOK_DID_DESPITE_DIFFICULTY = {
  template_key: "did_despite_difficulty", name: "شيء فعلته رغم صعوبته",
  description: "يساعدك تلاحظ قدرتك على الفعل رغم الصعوبة، بدون مديح قسري ولا إنكار للصعوبة.",
  category: "self_emotions", expected_minutes: "5-8", subscription_tier: "plus",
  release_status: "review_required", clinical_review_status: "review_required", reviewer_id: null, reviewed_at: null,
  content_version: "1.0.0", content_provenance: "original_marsa", license_status: "original",
  sensitiveWarning: null, linkedTools: [], suggestedOutputs: ["save_only", "weekly_step"],
  questions: [
    { key: "what_did", type: "short_text", prompt: "ما الشيء الذي فعلته رغم أنه كان صعباً؟", required: true },
    { key: "what_made_hard", type: "short_text", prompt: "ما الذي جعله صعباً؟", required: true },
    { key: "what_helped", type: "short_text", prompt: "ما الذي ساعدك على البدء أو الاستمرار؟", required: true },
    { key: "learned_about_style", type: "short_text", prompt: "ماذا تعلمت عن طريقتك في التعامل؟", required: true },
    { key: "reflects_value", type: "short_text", prompt: "هل يعكس هذا الفعل قيمة مهمة لك؟", required: false },
    { key: "repeat_part", type: "short_text", prompt: "هل يوجد جزء صغير ترغب في تكراره؟", required: false },
  ],
};

const NOTEBOOK_INNER_CRITIC_VOICE = {
  template_key: "inner_critic_voice", name: "صوت الناقد الداخلي",
  description: "يساعدك تفحص عبارة نقدية قلتها لنفسك وتبني رداً أكثر توازناً.",
  category: "self_emotions", expected_minutes: "6-10", subscription_tier: "plus",
  release_status: "review_required", clinical_review_status: "review_required", reviewer_id: null, reviewed_at: null,
  content_version: "1.0.0", content_provenance: "original_marsa", license_status: "original",
  sensitiveWarning: null, linkedTools: ["check_thought"], suggestedOutputs: ["save_only", "check_thought_tool"],
  questions: [
    { key: "phrase", type: "short_text", prompt: "ما العبارة التي قلتها لنفسك؟", required: true },
    { key: "trigger_situation", type: "short_text", prompt: "ما الموقف الذي أثارها؟", required: true },
    { key: "feeling_behavior", type: "short_text", prompt: "ما الشعور والسلوك اللذان تبعاها؟", required: true },
    { key: "fact_vs_judgment", type: "long_text", prompt: "أي جزء منها حقيقة محددة، وأي جزء حكم عام على نفسك؟", required: true },
    { key: "for_loved_one", type: "short_text", prompt: "ماذا ستقول لشخص تحبه لو قال هذا عن نفسه؟", required: true },
    { key: "balanced_phrase", type: "short_text", prompt: "ما العبارة الأكثر توازناً ومسؤولية واحتراماً؟", required: true },
    { key: "correction_step", type: "short_text", prompt: "ما خطوة تصحيح أو عناية صغيرة تناسب الموقف؟", required: true },
  ],
};

const NOTEBOOK_WHAT_AM_I_AVOIDING = {
  template_key: "what_am_i_avoiding", name: "ماذا أحاول تجنبه؟",
  description: "يساعدك تفهم تجنب يومي آمن، وتفرّق بين خطوة يمكن أخذها وموقف يحتاج دعم أول.",
  category: "self_emotions", expected_minutes: "6-10", subscription_tier: "plus",
  release_status: "review_required", clinical_review_status: "review_required", reviewer_id: null, reviewed_at: null,
  content_version: "1.0.0", content_provenance: "original_marsa", license_status: "original",
  sensitiveWarning: "هذا الدفتر للتجنب اليومي الآمن فقط. لا يُستخدم للتعرض بحالات الوسواس أو الصدمة أو الرهاب أو أي موقف غير آمن.",
  linkedTools: ["activate_day"], suggestedOutputs: ["save_only", "activate_day_tool"],
  questions: [
    { key: "what_postponed", type: "short_text", prompt: "ما المهمة أو المحادثة أو الموقف الذي تؤجله؟", required: true },
    { key: "expected_outcome", type: "short_text", prompt: "ما الذي تتوقع أنه سيحدث إذا اقتربت منه؟", required: true },
    { key: "feeling_on_thought", type: "short_text", prompt: "ما الشعور الذي يظهر عندما تفكر في البدء؟", required: true },
    { key: "temporary_relief", type: "short_text", prompt: "ما الراحة المؤقتة التي يمنحك إياها التجنب؟", required: false },
    { key: "later_cost", type: "short_text", prompt: "ما التكلفة التي يتركها لاحقاً؟", required: false },
    { key: "is_safe", type: "single_choice", prompt: "هل الاقتراب من هذا الموقف آمن فعلاً؟", required: true, options: ["نعم", "غير متأكد", "لا"] },
    { key: "small_step", type: "short_text", prompt: "إذا كان آمناً، ما أصغر خطوة لا تتجاوز خمس دقائق؟", required: false },
    { key: "who_can_help", type: "short_text", prompt: "إذا لم يكن آمناً أو كنت غير متأكد، من الشخص أو الجهة التي يمكن أن تساعدك؟", required: false },
  ],
};

const NOTEBOOK_PROBLEM_TO_SORT = {
  template_key: "problem_to_sort", name: "مشكلة تحتاج ترتيباً",
  description: "يساعدك ترتب مشكلة عملية من الصياغة إلى أول خطوة تنفيذية.",
  category: "decisions_problems", expected_minutes: "8-10", subscription_tier: "plus",
  release_status: "review_required", clinical_review_status: "review_required", reviewer_id: null, reviewed_at: null,
  content_version: "1.0.0", content_provenance: "original_marsa", license_status: "original",
  sensitiveWarning: null, linkedTools: ["solve_problem"], suggestedOutputs: ["save_only", "solve_problem_tool", "weekly_step"],
  questions: [
    { key: "clear_problem", type: "long_text", prompt: "ما المشكلة بصياغة واضحة يمكن ملاحظتها؟", required: true },
    { key: "influence_part", type: "short_text", prompt: "ما الجزء الواقع ضمن قدرتك على التأثير؟", required: true },
    { key: "realistic_outcome", type: "short_text", prompt: "ما النتيجة الواقعية التي تريد الوصول إليها؟", required: true },
    { key: "options", type: "dynamic_list", prompt: "ما الخيارات الممكنة؟ أضف أكثر من خيار.", required: true },
    { key: "compare_options", type: "long_text", prompt: "ما فائدة وعائق وجهد كل خيار؟", required: true },
    { key: "chosen_option", type: "short_text", prompt: "أي خيار يناسب ظروفك الآن؟", required: true },
    { key: "first_step", type: "short_text", prompt: "ما أول خطوة؟ ماذا، ومتى، وأين؟", required: true },
    { key: "confidence", type: "intensity_scale", prompt: "ما درجة ثقتك بتنفيذها من 0 إلى 10؟", required: true },
  ],
};

const NOTEBOOK_CIRCLE_OF_INFLUENCE = {
  template_key: "circle_of_influence", name: "ما الذي يقع ضمن سيطرتي؟",
  description: "يساعدك تفصل بين ما تتحكم فيه، وما تؤثر فيه، وما هو خارج سيطرتك تماماً.",
  category: "decisions_problems", expected_minutes: "5-8", subscription_tier: "plus",
  release_status: "review_required", clinical_review_status: "review_required", reviewer_id: null, reviewed_at: null,
  content_version: "1.0.0", content_provenance: "original_marsa", license_status: "original",
  sensitiveWarning: null, linkedTools: [], suggestedOutputs: ["save_only", "weekly_step"],
  questions: [
    { key: "the_situation", type: "long_text", prompt: "ما الموقف الذي يشغلك؟", required: true },
    { key: "direct_control", type: "short_text", prompt: "ما الأمور التي تستطيع التحكم بها مباشرة؟", required: true },
    { key: "influence_without_guarantee", type: "short_text", prompt: "ما الأمور التي تستطيع التأثير فيها دون ضمان النتيجة؟", required: true },
    { key: "outside_control", type: "short_text", prompt: "ما الأمور الخارجة عن سيطرتك الآن؟", required: true },
    { key: "where_to_focus", type: "short_text", prompt: "أين تريد وضع طاقتك اليوم؟", required: true },
    { key: "action_in_control", type: "short_text", prompt: "ما الخطوة التي تخص نطاق سيطرتك؟", required: true },
    { key: "tolerate_uncontrolled", type: "short_text", prompt: "ما الذي يساعدك على تحمل الجزء غير القابل للتحكم؟", required: false },
  ],
};

const NOTEBOOK_WORST_CASE_PLAN = {
  template_key: "worst_case_realistic_plan", name: "أسوأ احتمال والخطة الواقعية",
  description: "يساعدك تنظّم القلق حول احتمال معين، بخطة واقعية بدل تخيل كارثي مطوّل.",
  category: "decisions_problems", expected_minutes: "6-10", subscription_tier: "plus",
  release_status: "review_required", clinical_review_status: "review_required", reviewer_id: null, reviewed_at: null,
  content_version: "1.0.0", content_provenance: "original_marsa", license_status: "original",
  sensitiveWarning: "لا يُستخدم هذا الدفتر لمخاوف وسواسية أو صدمة أو خطر واقعي. عند وجود خطر واقعي، التوجيه لدعم السلامة أولوية، مو إعادة التأطير.",
  linkedTools: ["check_thought"], suggestedOutputs: ["save_only", "check_thought_tool"],
  questions: [
    { key: "the_worry", type: "short_text", prompt: "ما الأمر الذي يقلقك؟", required: true },
    { key: "worst_outcome", type: "short_text", prompt: "ما أسوأ نتيجة تخشاها، بجملة مختصرة؟", required: true },
    { key: "facts_for_against", type: "long_text", prompt: "ما الحقائق التي تجعلها ممكنة، وما الحقائق التي لا تنسجم معها؟", required: true },
    { key: "balanced_outcome", type: "short_text", prompt: "ما النتيجة الأكثر احتمالاً أو الأكثر توازناً؟", required: true },
    { key: "available_support", type: "short_text", prompt: "إذا وقع الأمر الصعب، ما الدعم أو الخطوات العملية المتاحة؟", required: true },
    { key: "actionable_or_hypothetical", type: "single_choice", prompt: "هل توجد خطوة مفيدة الآن، أم أن القلق افتراضي ولا يحتاج حلاً فورياً؟", required: true, options: ["توجد خطوة مفيدة الآن", "القلق افتراضي حالياً"] },
    { key: "return_to_day", type: "short_text", prompt: "ما الذي ستفعله بعد إغلاق الدفتر للعودة إلى يومك؟", required: false },
  ],
};

const NOTEBOOK_NEXT_SMALL_STEP = {
  template_key: "next_small_step", name: "خطوتي الصغيرة القادمة",
  description: "يساعدك تصغّر أي هدف أو مهمة لخطوة تقدر تبدأها الآن.",
  category: "decisions_problems", expected_minutes: "5-8", subscription_tier: "plus",
  release_status: "review_required", clinical_review_status: "review_required", reviewer_id: null, reviewed_at: null,
  content_version: "1.0.0", content_provenance: "original_marsa", license_status: "original",
  sensitiveWarning: null, linkedTools: ["activate_day"], suggestedOutputs: ["save_only", "activate_day_tool", "weekly_step"],
  questions: [
    { key: "goal_or_task", type: "short_text", prompt: "ما الهدف أو المهمة؟", required: true },
    { key: "smallest_visible_act", type: "short_text", prompt: "ما أصغر فعل يمكن رؤيته أو قياسه؟", required: true },
    { key: "shrink_to_minutes", type: "short_text", prompt: "هل تستطيع جعله من دقيقتين إلى عشر دقائق؟", required: true },
    { key: "when_where", type: "short_text", prompt: "متى وأين ستبدأ؟", required: true },
    { key: "likely_obstacle", type: "short_text", prompt: "ما العائق الأكثر احتمالاً؟", required: false },
    { key: "easier_adjustment", type: "short_text", prompt: "ما التعديل الذي يجعل البداية أسهل؟", required: false },
    { key: "confidence", type: "intensity_scale", prompt: "ما درجة ثقتك من 0 إلى 10؟", required: true },
  ],
};

const NOTEBOOK_UNSAID_WORDS = {
  template_key: "unsaid_words", name: "كلام لم أقله",
  description: "يساعدك ترتب كلام تبيه تقوله لشخص، بدون إرسال تلقائي أو التزام بمشاركته.",
  category: "relationships_boundaries", expected_minutes: "6-10", subscription_tier: "plus",
  release_status: "review_required", clinical_review_status: "review_required", reviewer_id: null, reviewed_at: null,
  content_version: "1.0.0", content_provenance: "original_marsa", license_status: "original",
  sensitiveWarning: null, linkedTools: [], suggestedOutputs: ["save_only", "discuss_sand"],
  questions: [
    { key: "to_whom", type: "short_text", prompt: "لمن كنت ترغب في قول هذا الكلام؟", required: true },
    { key: "what_happened", type: "short_text", prompt: "ما الذي حدث بينكما؟", required: true },
    { key: "what_wanted_to_say", type: "long_text", prompt: "ما الذي كنت ترغب في قوله؟", required: true },
    { key: "feeling_need_behind", type: "short_text", prompt: "ما الشعور أو الاحتياج خلف الكلام؟", required: true },
    { key: "hoped_outcome", type: "short_text", prompt: "ما النتيجة التي تأملها من التعبير؟", required: false },
    { key: "safe_and_appropriate", type: "single_choice", prompt: "هل قول هذا الكلام آمن ومناسب الآن؟", required: true, options: ["نعم", "غير متأكد", "لا"] },
    { key: "keep_or_convert", type: "single_choice", prompt: "هل ترغب في الاحتفاظ به، أو تحويله إلى صياغة لمحادثة، أو عدم إرساله؟", required: true, options: ["أحتفظ به", "أحوّله لصياغة محادثة", "لا أرغب بإرساله"] },
  ],
};

const NOTEBOOK_BOUNDARY_NEEDED = {
  template_key: "boundary_needed", name: "حد أحتاج إلى وضعه",
  description: "يساعدك تصيغ حد شخصي واضح ومحترم، بدون مواجهة إلزامية عند وجود خطر.",
  category: "relationships_boundaries", expected_minutes: "6-10", subscription_tier: "plus",
  release_status: "review_required", clinical_review_status: "review_required", reviewer_id: null, reviewed_at: null,
  content_version: "1.0.0", content_provenance: "original_marsa", license_status: "original",
  sensitiveWarning: "لو فيه عنف أو تهديد أو سيطرة تجعل المواجهة غير آمنة، توقف عن التخطيط للمواجهة وتواصل مع موارد السلامة والدعم المناسب.",
  linkedTools: [], suggestedOutputs: ["save_only", "discuss_sand"],
  questions: [
    { key: "repeating_situation", type: "short_text", prompt: "ما الموقف أو السلوك الذي يتكرر؟", required: true },
    { key: "how_affects", type: "short_text", prompt: "كيف يؤثر عليك؟", required: true },
    { key: "boundary_in_your_behavior", type: "short_text", prompt: "ما الحد الذي تحتاجه في سلوكك أنت، لا في التحكم بالآخر؟", required: true },
    { key: "if_then", type: "short_text", prompt: "أكمل: «إذا حدث كذا، فسأفعل كذا لحماية مساحتي»", required: true },
    { key: "how_to_say", type: "short_text", prompt: "كيف يمكنك قوله باحترام ووضوح؟", required: true },
    { key: "possible_reactions", type: "short_text", prompt: "ما ردود الفعل الممكنة، وكيف ستحافظ على هدوئك؟", required: false },
    { key: "is_it_safe", type: "single_choice", prompt: "هل يوجد عنف أو تهديد أو سيطرة تجعل المواجهة غير آمنة؟", required: true, options: ["نعم", "غير متأكد", "لا"] },
  ],
};

const NOTEBOOK_PREPARE_CONVERSATION = {
  template_key: "prepare_conversation", name: "محادثة أحتاج إلى الاستعداد لها",
  description: "يساعدك تجهّز محادثة صعبة بهدف واضح وطلب قابل للإجابة.",
  category: "relationships_boundaries", expected_minutes: "6-10", subscription_tier: "plus",
  release_status: "review_required", clinical_review_status: "review_required", reviewer_id: null, reviewed_at: null,
  content_version: "1.0.0", content_provenance: "original_marsa", license_status: "original",
  sensitiveWarning: null, linkedTools: [], suggestedOutputs: ["save_only", "discuss_sand"],
  questions: [
    { key: "realistic_goal", type: "short_text", prompt: "ما الهدف الواقعي من المحادثة؟", required: true },
    { key: "facts_no_blame", type: "short_text", prompt: "ما الوقائع التي تريد ذكرها دون اتهام أو تفسير نوايا؟", required: true },
    { key: "feeling_need", type: "short_text", prompt: "ما شعورك واحتياجك؟", required: true },
    { key: "clear_request", type: "short_text", prompt: "ما الطلب الواضح والقابل للإجابة؟", required: true },
    { key: "want_to_hear", type: "short_text", prompt: "ما الذي تريد الاستماع إليه من الطرف الآخر؟", required: false },
    { key: "stop_point", type: "short_text", prompt: "ما النقطة التي ستتوقف عندها إذا تصاعد الخلاف؟", required: false },
    { key: "when_where", type: "short_text", prompt: "متى وأين تكون المحادثة أكثر أماناً وملاءمة؟", required: false },
  ],
};

const NOTEBOOK_RELATIONSHIP_NEEDS = {
  template_key: "relationship_needs", name: "ما الذي أحتاجه من هذه العلاقة؟",
  description: "يساعدك تحدد احتياجاتك بعلاقة معينة، بدون أي حكم من التطبيق على صلاحية العلاقة.",
  category: "relationships_boundaries", expected_minutes: "6-10", subscription_tier: "plus",
  release_status: "review_required", clinical_review_status: "review_required", reviewer_id: null, reviewed_at: null,
  content_version: "1.0.0", content_provenance: "original_marsa", license_status: "original",
  sensitiveWarning: "التطبيق لا يقرر صلاحية العلاقة ولا يدفعك للانفصال أو البقاء — هذا قرارك أنت.",
  linkedTools: [], suggestedOutputs: ["save_only", "discuss_sand"],
  questions: [
    { key: "relationship_type", type: "short_text", prompt: "ما نوع العلاقة التي تفكر فيها؟", required: true },
    { key: "what_satisfies", type: "short_text", prompt: "ما الذي يرضيك فيها حالياً؟", required: false },
    { key: "what_drains_or_lacks", type: "short_text", prompt: "ما الذي يرهقك أو ينقصك؟", required: true },
    { key: "top_needs", type: "single_choice", prompt: "ما الاحتياجات الأهم؟", required: true, options: ["احترام", "أمان", "وضوح", "وقت", "دعم", "استقلال", "شيء آخر"], allowOtherText: true },
    { key: "expressed_clearly", type: "single_choice", prompt: "هل عبّرت عن هذا الاحتياج بوضوح؟", required: true, options: ["نعم", "لا", "جزئياً"] },
    { key: "realistic_request", type: "short_text", prompt: "ما الطلب الواقعي الذي تستطيع تقديمه؟", required: true },
    { key: "if_not_met", type: "short_text", prompt: "إذا لم يُلبَّ الطلب، ما الذي تستطيع فعله لحماية نفسك أو إعادة تقييم توقعاتك؟", required: false },
  ],
};

const NOTEBOOK_FELT_MISUNDERSTOOD = {
  template_key: "felt_misunderstood", name: "موقف شعرت فيه أنني غير مفهوم",
  description: "يساعدك ترتب موقف حسّيت فيه إن كلامك ما وصل بالشكل اللي تبيه.",
  category: "relationships_boundaries", expected_minutes: "5-8", subscription_tier: "plus",
  release_status: "review_required", clinical_review_status: "review_required", reviewer_id: null, reviewed_at: null,
  content_version: "1.0.0", content_provenance: "original_marsa", license_status: "original",
  sensitiveWarning: null, linkedTools: [], suggestedOutputs: ["save_only", "discuss_sand"],
  questions: [
    { key: "what_happened", type: "short_text", prompt: "ما الذي حدث؟", required: true },
    { key: "wanted_understood", type: "short_text", prompt: "ما الشيء الذي كنت ترغب أن يفهمه الطرف الآخر؟", required: true },
    { key: "what_said_did", type: "short_text", prompt: "ما الذي قلته أو فعلته وقتها؟", required: true },
    { key: "what_they_understood", type: "short_text", prompt: "ما الذي قد يكون وصل إليه من كلامك؟ (بدون افتراض نيته)", required: false },
    { key: "important_feeling_need", type: "short_text", prompt: "ما الشعور أو الاحتياج المهم بالنسبة لك؟", required: true },
    { key: "simpler_sentence", type: "short_text", prompt: "ما الجملة التي توضح مقصدك بصورة أبسط؟", required: true },
    { key: "say_or_enough", type: "single_choice", prompt: "هل ترغب في قولها، أم يكفيك فهم ما حدث الآن؟", required: true, options: ["أرغب في قولها", "يكفيني الفهم الآن"] },
  ],
};

const NOTEBOOK_LETTER_NOT_SENT = {
  template_key: "letter_not_sent", name: "رسالة لن أرسلها",
  description: "مساحة تعبير خاصة تماماً — ليست توصية بإرسال الرسالة، وتقدر تحذفها أي وقت.",
  category: "relationships_boundaries", expected_minutes: "8-15", subscription_tier: "plus",
  release_status: "review_required", clinical_review_status: "review_required", reviewer_id: null, reviewed_at: null,
  content_version: "1.0.0", content_provenance: "original_marsa", license_status: "original",
  sensitiveWarning: "هذا الدفتر للتعبير الخاص، وليس توصية بإرسال الرسالة. يمكن إيقافه وحذفه بأي وقت. لا يظهر زر مشاركة اجتماعية مباشرة، ولا يرسل سند الرسالة نيابة عنك.",
  linkedTools: [], suggestedOutputs: ["save_only"],
  questions: [
    { key: "to_whom", type: "short_text", prompt: "لمن تكتب؟ (يمكنك استخدام وصف بدل الاسم)", required: true },
    { key: "free_text", type: "long_text", prompt: "ما الذي تريد قوله بحرية؟", required: true },
    { key: "pain_wish_boundary", type: "short_text", prompt: "ما الألم أو الرغبة أو الحد الموجود خلف الرسالة؟", required: false },
    { key: "keep_private_part", type: "short_text", prompt: "ما الجزء الذي ترغب في الاحتفاظ به لنفسك؟", required: false },
    { key: "next_action", type: "single_choice", prompt: "هل تريد استخراج جملة آمنة لمحادثة، أم إبقاء الرسالة خاصة، أم حذفها؟", required: true, options: ["أستخرج جملة لمحادثة", "أبقيها خاصة", "أحذفها"] },
    { key: "return_to_present", type: "short_text", prompt: "ما الذي يساعدك على العودة إلى الحاضر بعد الكتابة؟", required: false },
  ],
};

const NOTEBOOK_ADVICE_TO_LOVED_ONE = {
  template_key: "advice_to_loved_one", name: "ماذا سأقول لشخص أحبه؟",
  description: "يساعدك تستخدم رحمتك تجاه الآخرين كنموذج لرد أكثر توازناً على نفسك.",
  category: "kindness_growth", expected_minutes: "5-8", subscription_tier: "plus",
  release_status: "review_required", clinical_review_status: "review_required", reviewer_id: null, reviewed_at: null,
  content_version: "1.0.0", content_provenance: "original_marsa", license_status: "original",
  sensitiveWarning: null, linkedTools: ["check_thought"], suggestedOutputs: ["save_only", "check_thought_tool"],
  questions: [
    { key: "situation_blamed", type: "short_text", prompt: "ما الموقف الذي تلوم نفسك عليه؟", required: true },
    { key: "self_phrase", type: "short_text", prompt: "ما العبارة التي تقولها لنفسك؟", required: true },
    { key: "for_loved_one", type: "short_text", prompt: "لو مر شخص تحبه بالموقف نفسه، ماذا ستقول له؟", required: true },
    { key: "applies_to_you", type: "short_text", prompt: "ما الجزء من كلامك له الذي ينطبق عليك أيضاً؟", required: true },
    { key: "balanced_phrase", type: "short_text", prompt: "ما العبارة المتوازنة التي تجمع الرفق والمسؤولية؟", required: true },
    { key: "care_action", type: "short_text", prompt: "ما فعل العناية أو التصحيح المناسب؟", required: false },
  ],
};

const NOTEBOOK_SELF_FORGIVENESS = {
  template_key: "self_forgiveness", name: "أمر أحتاج أن أتعامل معه برفق",
  description: "يساعدك تفصل بين تحمل المسؤولية ومعاقبة نفسك بلا نهاية.",
  category: "kindness_growth", expected_minutes: "8-12", subscription_tier: "plus",
  release_status: "review_required", clinical_review_status: "review_required", reviewer_id: null, reviewed_at: null,
  content_version: "1.0.0", content_provenance: "original_marsa", license_status: "original",
  sensitiveWarning: "لا يفترض هذا الدفتر أنك مستعد للتسامح الآن، ولا يلغي مسؤوليتك أو حقوق الآخرين المتأثرين.",
  linkedTools: [], suggestedOutputs: ["save_only", "discuss_sand"],
  questions: [
    { key: "still_blame", type: "short_text", prompt: "ما الأمر الذي ما زلت تلوم نفسك عليه؟", required: true },
    { key: "actual_vs_unknown_responsibility", type: "long_text", prompt: "ما المسؤولية التي تتحملها فعلاً، وما الذي لم يكن ضمن معرفتك أو قدرتك وقتها؟", required: true },
    { key: "possible_repair", type: "short_text", prompt: "هل يوجد إصلاح أو اعتذار أو تعلم ممكن وآمن؟", required: false },
    { key: "what_learned", type: "short_text", prompt: "ما الذي تعلمته أو ترغب في تغييره؟", required: true },
    { key: "responsibility_vs_punishment", type: "short_text", prompt: "ما الفرق بين تحمل المسؤولية ومعاقبة نفسك بلا نهاية؟", required: false },
    { key: "honest_human_phrase", type: "short_text", prompt: "ما العبارة الإنسانية الصادقة التي تستطيع قولها لنفسك الآن، حتى إن لم تكن مستعداً للتسامح الكامل؟", required: true },
  ],
};

const NOTEBOOK_LEARNED_ABOUT_SELF = {
  template_key: "learned_about_self", name: "ما الذي تعلمته عن نفسي؟",
  description: "يساعدك تستخرج تعلماً من موقف أو فترة معينة وتستخدمه بموقف قادم.",
  category: "kindness_growth", expected_minutes: "5-8", subscription_tier: "plus",
  release_status: "review_required", clinical_review_status: "review_required", reviewer_id: null, reviewed_at: null,
  content_version: "1.0.0", content_provenance: "original_marsa", license_status: "original",
  sensitiveWarning: null, linkedTools: [], suggestedOutputs: ["save_only", "weekly_step"],
  questions: [
    { key: "situation_or_period", type: "short_text", prompt: "ما الموقف أو الفترة التي تفكر فيها؟", required: true },
    { key: "discovery", type: "short_text", prompt: "ما الشيء الذي اكتشفته عن نفسك؟", required: true },
    { key: "supporting_facts", type: "short_text", prompt: "ما الوقائع أو التجارب التي تدعم هذا الاكتشاف؟", required: false },
    { key: "helps_or_challenges", type: "single_choice", prompt: "هل هذا الاكتشاف يساعدك، يتحداك، أم كلاهما؟", required: true, options: ["يساعدني", "يتحداني", "كلاهما"] },
    { key: "how_to_use", type: "short_text", prompt: "كيف ترغب في استخدامه في موقف قادم؟", required: false },
    { key: "small_step_reflects", type: "short_text", prompt: "ما خطوة صغيرة تعكس ما تعلمته؟", required: false },
  ],
};

const NOTEBOOK_VALUE_TO_LIVE = {
  template_key: "value_to_live", name: "قيمة أريد أن أعيشها",
  description: "يساعدك تحوّل قيمة تهمك لفعل صغير خلال أسبوع، بدون فرض أي قيمة معينة عليك.",
  category: "kindness_growth", expected_minutes: "5-8", subscription_tier: "plus",
  release_status: "review_required", clinical_review_status: "review_required", reviewer_id: null, reviewed_at: null,
  content_version: "1.0.0", content_provenance: "original_marsa", license_status: "original",
  sensitiveWarning: "التطبيق لا يفرض قيماً دينية أو اجتماعية أو فردية محددة — أنت من يعرّف قيمك.",
  linkedTools: [], suggestedOutputs: ["save_only", "weekly_step"],
  questions: [
    { key: "life_area", type: "short_text", prompt: "في أي مجال تريد أن تكون أكثر قرباً مما يهمك؟", required: true },
    { key: "chosen_value", type: "single_choice", prompt: "ما القيمة التي تختارها؟", required: true, options: ["احترام", "أسرة", "تعلم", "صحة", "إبداع", "عطاء", "استقلال", "قيمة أخرى"], allowOtherText: true },
    { key: "how_looks_in_behavior", type: "short_text", prompt: "كيف تبدو هذه القيمة في سلوك يمكن ملاحظته؟", required: true },
    { key: "small_act_7_days", type: "short_text", prompt: "ما فعل صغير خلال سبعة أيام؟", required: true },
    { key: "obstacles_feelings", type: "short_text", prompt: "ما المشاعر أو العوائق التي قد ترافقه؟", required: false },
    { key: "remember_when_obstacle", type: "short_text", prompt: "كيف ستتذكر القيمة عندما يظهر العائق؟", required: false },
  ],
};

const NOTEBOOK_BETTER_THAN_EXPECTED = {
  template_key: "better_than_expected", name: "ما الذي سار أفضل مما توقعت؟",
  description: "يساعدك تلاحظ لحظة سارت أفضل من توقعك، بدون إجبار لو ما لقيت مثال.",
  category: "kindness_growth", expected_minutes: "5-8", subscription_tier: "plus",
  release_status: "review_required", clinical_review_status: "review_required", reviewer_id: null, reviewed_at: null,
  content_version: "1.0.0", content_provenance: "original_marsa", license_status: "original",
  sensitiveWarning: null, linkedTools: [], suggestedOutputs: ["save_only"],
  questions: [
    { key: "expected", type: "short_text", prompt: "ما الذي كنت تتوقعه؟", required: false },
    { key: "actually_happened", type: "short_text", prompt: "ما الذي حدث فعلاً؟", required: false },
    { key: "better_part", type: "short_text", prompt: "ما الجزء الذي كان أفضل أو أسهل مما توقعت؟", required: false },
    { key: "what_helped", type: "short_text", prompt: "ما الذي ساعد، وما الذي قد يكون مصادفة أو خارج سيطرتك؟", required: false },
    { key: "learn_about_expectations", type: "short_text", prompt: "ماذا تتعلم عن توقعاتك أو استعدادك؟", required: false },
    { key: "worth_repeating", type: "short_text", prompt: "هل يوجد شيء يستحق التكرار؟", required: false },
  ],
};

const NOTEBOOK_BEFORE_SPECIALIST_VISIT = {
  template_key: "before_specialist_visit", name: "قبل لقائي بالمختص",
  description: "يساعدك تجهّز أفكارك قبل أول لقاء مع مختص، وتختار وش تشارك بمعاينة كاملة.",
  category: "specialist_prep", expected_minutes: "10-15", subscription_tier: "plus",
  release_status: "review_required", clinical_review_status: "review_required", reviewer_id: null, reviewed_at: null,
  content_version: "1.0.0", content_provenance: "original_marsa", license_status: "original",
  sensitiveWarning: "التطبيق لا يقدّم رأياً دوائياً أو تشخيصاً.",
  linkedTools: [], suggestedOutputs: ["save_only", "add_to_specialist_summary"],
  questions: [
    { key: "main_reason", type: "long_text", prompt: "ما السبب الرئيسي الذي ترغب في مناقشته؟", required: true },
    { key: "when_started_changed", type: "short_text", prompt: "متى بدأ، وكيف تغيّر بمرور الوقت؟", required: true },
    { key: "how_affects_life", type: "long_text", prompt: "كيف يؤثر على يومك أو نومك أو علاقاتك أو عملك؟", required: true },
    { key: "tried_before", type: "short_text", prompt: "ما الأشياء التي جربتها، وما الذي نفع أو لم ينفع؟", required: false },
    { key: "top_two_topics", type: "short_text", prompt: "ما أهم موضوعين تريد الخروج بفهم أوضح عنهما؟", required: true },
    { key: "questions_to_ask", type: "dynamic_list", prompt: "ما الأسئلة التي ترغب في طرحها؟", required: false },
    { key: "health_info", type: "short_text", prompt: "هل توجد معلومات صحية أو أدوية حالية ترغب في ذكرها للمختص؟", required: false },
  ],
};

const NOTEBOOK_AFTER_THERAPY_SESSION = {
  template_key: "after_therapy_session", name: "بعد الجلسة النفسية",
  description: "يساعدك تثبّت أهم ما خرجت فيه من جلستك وتحوّله لخطوة قابلة للتنفيذ.",
  category: "specialist_prep", expected_minutes: "5-10", subscription_tier: "plus",
  release_status: "review_required", clinical_review_status: "review_required", reviewer_id: null, reviewed_at: null,
  content_version: "1.0.0", content_provenance: "original_marsa", license_status: "original",
  sensitiveWarning: "تنفس لا يعدّل خطة المختص ولا يضيف تكليفاً بديلاً.",
  linkedTools: [], suggestedOutputs: ["save_only", "weekly_step"],
  questions: [
    { key: "what_stayed", type: "short_text", prompt: "ما الفكرة أو النقطة التي بقيت معك بعد الجلسة؟", required: true },
    { key: "how_feel_now", type: "short_text", prompt: "كيف تشعر الآن؟", required: true },
    { key: "clearer_understanding", type: "short_text", prompt: "ما الذي فهمته بصورة أوضح؟", required: false },
    { key: "agreed_step", type: "long_text", prompt: "ما الخطوة أو الواجب الذي اتفقت عليه مع المختص؟", required: true },
    { key: "still_unclear", type: "short_text", prompt: "ما الجزء الذي لا يزال غير واضح وتريد سؤاله لاحقاً؟", required: false },
    { key: "when_review", type: "optional_date", prompt: "متى ترغب في مراجعة الخطوة؟", required: false },
    { key: "high_distress_now", type: "single_choice", prompt: "هل تشعر بضيق مرتفع بعد الجلسة وتحتاج إلى تواصل عاجل؟", required: true, options: ["نعم", "لا"] },
  ],
};

const NOTEBOOK_QUESTIONS_FOR_SPECIALIST = {
  template_key: "questions_for_specialist", name: "أسئلة أريد طرحها",
  description: "يساعدك تجهّز وترتّب أسئلتك للمختص، مع اقتراحات جاهزة قابلة للتعديل.",
  category: "specialist_prep", expected_minutes: "5-8", subscription_tier: "plus",
  release_status: "review_required", clinical_review_status: "review_required", reviewer_id: null, reviewed_at: null,
  content_version: "1.0.0", content_provenance: "original_marsa", license_status: "original",
  sensitiveWarning: null, linkedTools: [], suggestedOutputs: ["save_only", "add_to_specialist_summary"],
  questions: [
    { key: "keep_which", type: "multi_choice", prompt: "أي الأسئلة تريد الاحتفاظ بها؟ (اختر من الاقتراحات)", required: false, options: ["كيف تفهم ما أمر به؟", "ما الخيارات أو الخطوات المقترحة؟", "كيف سنعرف أن الخطة تساعد؟", "ما الذي يمكنني فعله بين الجلسات؟", "ماذا أفعل إذا زادت الأعراض أو الضيق؟", "ما حدود الخصوصية والسرية؟", "كم قد تستغرق الخطة بصورة تقريبية؟", "كيف أشاركك أن شيئاً لم يناسبني؟"] },
    { key: "own_question", type: "short_text", prompt: "هل تريد إضافة سؤال بصياغتك؟", required: false },
    { key: "most_important", type: "short_text", prompt: "ما السؤال الأهم إذا كان وقت الجلسة محدوداً؟", required: false },
    { key: "ranked_questions", type: "ranking", prompt: "رتّب الأسئلة كما تريد طرحها.", required: false, options: ["كيف تفهم ما أمر به؟", "ما الخيارات أو الخطوات المقترحة؟", "كيف سنعرف أن الخطة تساعد؟", "ما الذي يمكنني فعله بين الجلسات؟"] },
  ],
};

const NOTEBOOK_SINCE_LAST_SESSION = {
  template_key: "since_last_session", name: "ما الذي تغيّر منذ الجلسة الماضية؟",
  description: "يساعدك تراجع أسبوعك قبل الجلسة القادمة، بدون إجبار على ذكر تحسّن.",
  category: "specialist_prep", expected_minutes: "6-10", subscription_tier: "plus",
  release_status: "review_required", clinical_review_status: "review_required", reviewer_id: null, reviewed_at: null,
  content_version: "1.0.0", content_provenance: "original_marsa", license_status: "original",
  sensitiveWarning: null, linkedTools: [], suggestedOutputs: ["save_only", "add_to_specialist_summary"],
  questions: [
    { key: "easier_or_better", type: "short_text", prompt: "ما الذي أصبح أسهل أو أفضل، إن وجد؟", required: false },
    { key: "harder_or_same", type: "short_text", prompt: "ما الذي أصبح أصعب أو بقي كما هو؟", required: false },
    { key: "important_situation", type: "short_text", prompt: "هل حدث موقف مهم منذ الجلسة الماضية؟", required: false },
    { key: "tools_tried", type: "short_text", prompt: "ما الأدوات أو الخطوات التي جربتها؟", required: false },
    { key: "helped_or_not", type: "short_text", prompt: "ما الذي أفادك، وما الذي لم يناسبك؟", required: false },
    { key: "priority_topic", type: "short_text", prompt: "ما الموضوع الذي تريد إعطاءه الأولوية في الجلسة القادمة؟", required: true },
  ],
};

const NOTEBOOK_WHAT_DID_NOT_FIT = {
  template_key: "what_did_not_fit", name: "ما الذي جربته ولم يناسبني؟",
  description: "يساعدك توثق تجربة لم تنفعك بدقة، عشان تناقشها مع مختصك بوضوح.",
  category: "specialist_prep", expected_minutes: "5-8", subscription_tier: "plus",
  release_status: "review_required", clinical_review_status: "review_required", reviewer_id: null, reviewed_at: null,
  content_version: "1.0.0", content_provenance: "original_marsa", license_status: "original",
  sensitiveWarning: "لو الأمر يتعلق بأثر دوائي أو صحي، هذا الدفتر يوجّهك للتواصل مع مقدم الرعاية — ولا يقدّم أي تعليمات لتغيير دواء.",
  linkedTools: [], suggestedOutputs: ["save_only", "add_to_specialist_summary"],
  questions: [
    { key: "what_tried", type: "short_text", prompt: "ما الأداة أو الخطوة أو الاقتراح الذي جربته؟", required: true },
    { key: "how_and_how_many", type: "short_text", prompt: "كيف جربته، وكم مرة تقريباً؟", required: true },
    { key: "what_happened", type: "short_text", prompt: "ما الذي حدث أثناءه أو بعده؟", required: true },
    { key: "why_not_fit", type: "single_choice", prompt: "ما الذي جعله غير مناسب؟", required: true, options: ["الوقت", "الصعوبة", "الأسلوب", "الظروف", "أثر غير مرغوب", "سبب آخر"], allowOtherText: true },
    { key: "any_useful_part", type: "short_text", prompt: "هل يوجد جزء منه كان مفيداً؟", required: false },
    { key: "want_to_change", type: "short_text", prompt: "ما الذي ترغب في تغييره أو مناقشته مع المختص؟", required: false },
    { key: "medical_related", type: "single_choice", prompt: "هل يتعلق الأمر بأثر دوائي أو صحي يحتاج إلى تواصل مع مقدم الرعاية؟", required: true, options: ["نعم", "لا"] },
  ],
};

const NOTEBOOK_TEMPLATES = [
  NOTEBOOK_NEED_RIGHT_NOW, NOTEBOOK_UNDERSTAND_EMOTION, NOTEBOOK_UNRESOLVED_SITUATION, NOTEBOOK_DAILY_DRAIN,
  NOTEBOOK_DID_DESPITE_DIFFICULTY, NOTEBOOK_INNER_CRITIC_VOICE, NOTEBOOK_WHAT_AM_I_AVOIDING,
  NOTEBOOK_DIFFICULT_DECISION, NOTEBOOK_PROBLEM_TO_SORT, NOTEBOOK_CIRCLE_OF_INFLUENCE, NOTEBOOK_WORST_CASE_PLAN, NOTEBOOK_NEXT_SMALL_STEP,
  NOTEBOOK_UNSAID_WORDS, NOTEBOOK_BOUNDARY_NEEDED, NOTEBOOK_PREPARE_CONVERSATION, NOTEBOOK_RELATIONSHIP_NEEDS, NOTEBOOK_FELT_MISUNDERSTOOD, NOTEBOOK_LETTER_NOT_SENT,
  NOTEBOOK_ADVICE_TO_LOVED_ONE, NOTEBOOK_SELF_FORGIVENESS, NOTEBOOK_LEARNED_ABOUT_SELF, NOTEBOOK_VALUE_TO_LIVE, NOTEBOOK_BETTER_THAN_EXPECTED, NOTEBOOK_REALISTIC_GRATITUDE,
  NOTEBOOK_BEFORE_SPECIALIST_VISIT, NOTEBOOK_AFTER_THERAPY_SESSION, NOTEBOOK_QUESTIONS_FOR_SPECIALIST, NOTEBOOK_SINCE_LAST_SESSION, NOTEBOOK_WHAT_DID_NOT_FIT,
];
const NOTEBOOK_TEMPLATE_MAP = Object.fromEntries(NOTEBOOK_TEMPLATES.map((t) => [t.template_key, t]));

/* ============================================================
   حقول العرض من الكتالوج — KANAF-ORD-0002 B-07 (مراجعة ADR-05)
   النص الطويل يبقى في الحزمة (مراجَع سريرياً)، لكن العنوان والتصنيف والترتيب
   التي تحررها لوحة الإدارة (content_presentation) تُطبَّق هنا على الرحلات
   والتراكبات والدفاتر. القيمة الغائبة أو تصنيف لا يعرفه التطبيق ← قيمة الحزمة
   (لا عنوان فارغ ولا تبويب وهمي). الوصف ليس في عقد الكتالوج فيبقى من الحزمة.
   أدوات تنفس خارج هذا عمداً: مطابقة اقتراح الأداة في سند تعتمد على عنوانها المضمّن.
   النشر والطبقة والجدولة لا تُمس هنا — تبقى في contentGate من نفس الكتالوج.
   ============================================================ */
const BUNDLED_PRESENTATION = new WeakMap();
function applyCatalogPresentation() {
  const apply = (lists) => {
    const known = new Set();
    lists.forEach(({ list }) => list.forEach((it) => known.add(BUNDLED_PRESENTATION.get(it)?.category ?? it.category)));
    lists.forEach(({ list, type, keyOf }) => {
      list.forEach((it, i) => {
        if (!BUNDLED_PRESENTATION.has(it)) BUNDLED_PRESENTATION.set(it, { name: it.name, category: it.category, order: i });
        const b = BUNDLED_PRESENTATION.get(it);
        const g = contentGate(type, keyOf(it));
        it.name = g && typeof g.title === "string" && g.title.trim() ? g.title.trim() : b.name;
        it.category = g && typeof g.category === "string" && known.has(g.category) ? g.category : b.category;
        it.display_order = g && Number.isInteger(g.display_order) ? g.display_order : 1000 + b.order;
      });
      list.sort((a, c) => a.display_order - c.display_order || BUNDLED_PRESENTATION.get(a).order - BUNDLED_PRESENTATION.get(c).order);
    });
  };
  apply([{ list: JOURNEYS, type: "journey", keyOf: (j) => j.journey_key }]);
  apply([{ list: JOURNEY_OVERLAYS, type: "overlay", keyOf: (o) => o.overlay_key }]);
  apply([{ list: NOTEBOOK_TEMPLATES, type: "notebook", keyOf: (t) => t.template_key }]);
}
applyCatalogPresentation(); // من الكتالوج المخزَّن إن وُجد، وإلا قيم الحزمة

/* ---------------------------------------------------------
   Notebooks UI — field renderers + question flow
--------------------------------------------------------- */
function NotebookDynamicListField({ value, onChange }) {
  const T = useT();
  const items = value || [];
  const [draft, setDraft] = useState("");
  return (
    <div>
      <div className="space-y-2 mb-3">
        {items.map((it, i) => (
          <div key={i} className="flex items-center justify-between p-2.5 rounded-lg" style={{ background: T.surfaceAlt }}>
            <span className="text-xs" style={{ color: T.ink }}>{it}</span>
            <button onClick={() => onChange(items.filter((_, j) => j !== i))}><Trash2 size={13} color={T.muted} /></button>
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && draft.trim()) { onChange([...items, draft.trim()]); setDraft(""); } }}
          placeholder="أضف خياراً..."
          className="flex-1 min-w-0 text-sm p-2.5 rounded-lg outline-none"
          style={{ background: T.surfaceAlt, color: T.ink }}
        />
        <button onClick={() => { if (draft.trim()) { onChange([...items, draft.trim()]); setDraft(""); } }} className="px-3 rounded-lg" style={{ background: T.accent, color: "#fff" }}>
          <Plus size={15} />
        </button>
      </div>
    </div>
  );
}

function NotebookField({ question, value, onChange }) {
  const T = useT();
  const q = question;

  if (q.type === "short_text") {
    return <input value={value || ""} onChange={(e) => onChange(e.target.value)} className="w-full text-sm p-3 rounded-xl outline-none" style={{ background: T.surfaceAlt, color: T.ink }} />;
  }
  if (q.type === "long_text") {
    return <textarea value={value || ""} onChange={(e) => onChange(e.target.value)} rows={4} className="w-full text-sm p-3 rounded-xl outline-none resize-none" style={{ background: T.surfaceAlt, color: T.ink }} />;
  }
  if (q.type === "intensity_scale") {
    const v = value ?? 5;
    return (
      <div>
        <input type="range" min={0} max={10} value={v} aria-label="تقييمك من 0 إلى 10" onChange={(e) => onChange(Number(e.target.value))} className="w-full" style={{ accentColor: T.primary }} />
        <div className="text-center text-xs font-bold mt-1" style={{ color: T.primary }}>{v}/10</div>
      </div>
    );
  }
  if (q.type === "optional_date") {
    return <input type="date" value={value || ""} onChange={(e) => onChange(e.target.value)} className="w-full text-sm p-3 rounded-xl outline-none" style={{ background: T.surfaceAlt, color: T.ink }} />;
  }
  if (q.type === "single_choice") {
    const selectedBase = typeof value === "string" && value.startsWith("__other__:") ? "شيء آخر" : value;
    return (
      <div className="space-y-2">
        {q.options.map((o) => (
          <button
            key={o}
            onClick={() => onChange(o === "شيء آخر" || o === "آخر" ? "__other__:" : o)}
            className="w-full text-right text-sm p-2.5 rounded-lg font-medium"
            style={{ background: selectedBase === o ? T.primary : T.surfaceAlt, color: selectedBase === o ? "#fff" : T.muted }}
          >
            {o}
          </button>
        ))}
        {q.allowOtherText && typeof value === "string" && value.startsWith("__other__:") && (
          <input
            value={value.slice("__other__:".length)}
            onChange={(e) => onChange(`__other__:${e.target.value}`)}
            placeholder="اكتب..."
            className="w-full text-sm p-2.5 rounded-lg outline-none"
            style={{ background: T.surfaceAlt, color: T.ink }}
          />
        )}
      </div>
    );
  }
  if (q.type === "multi_choice") {
    const selected = value || [];
    const toggle = (o) => onChange(selected.includes(o) ? selected.filter((x) => x !== o) : [...selected, o]);
    return (
      <div className="space-y-2">
        {q.options.map((o) => (
          <button
            key={o}
            onClick={() => toggle(o)}
            className="w-full flex items-center gap-2 text-right text-sm p-2.5 rounded-lg font-medium"
            style={{ background: selected.includes(o) ? T.primary : T.surfaceAlt, color: selected.includes(o) ? "#fff" : T.muted }}
          >
            <div className="w-4 h-4 rounded flex items-center justify-center shrink-0" style={{ background: selected.includes(o) ? "#fff" : "transparent", border: `1.5px solid ${selected.includes(o) ? "#fff" : T.muted}` }}>
              {selected.includes(o) && <Check size={11} color={T.primary} />}
            </div>
            {o}
          </button>
        ))}
      </div>
    );
  }
  if (q.type === "feelings_list") {
    const selected = value || [];
    return <FeelingsPicker selected={selected} onChange={onChange} />;
  }
  if (q.type === "dynamic_list") {
    return <NotebookDynamicListField value={value} onChange={onChange} />;
  }
  if (q.type === "ranking") {
    const order = value && value.length ? value : q.options;
    const move = (i, dir) => {
      const next = [...order];
      const j = i + dir;
      if (j < 0 || j >= next.length) return;
      [next[i], next[j]] = [next[j], next[i]];
      onChange(next);
    };
    return (
      <div className="space-y-2">
        {order.map((item, i) => (
          <div key={item} className="flex items-center justify-between p-2.5 rounded-lg" style={{ background: T.surfaceAlt }}>
            <span className="text-xs" style={{ color: T.ink }}>{i + 1}. {item}</span>
            <div className="flex gap-1">
              <button onClick={() => move(i, -1)} disabled={i === 0} className="p-1 rounded" style={{ opacity: i === 0 ? 0.3 : 1 }}><ChevronLeft size={13} color={T.muted} style={{ transform: "rotate(90deg)" }} /></button>
              <button onClick={() => move(i, 1)} disabled={i === order.length - 1} className="p-1 rounded" style={{ opacity: i === order.length - 1 ? 0.3 : 1 }}><ChevronLeft size={13} color={T.muted} style={{ transform: "rotate(-90deg)" }} /></button>
            </div>
          </div>
        ))}
      </div>
    );
  }
  return null;
}

function isAnswerFilled(q, value) {
  if (q.type === "feelings_list" || q.type === "dynamic_list" || q.type === "multi_choice") return Array.isArray(value) && value.length > 0;
  if (q.type === "ranking") return true; // a default order is always present
  if (q.type === "intensity_scale") return value !== null && value !== undefined;
  if (typeof value === "string") return value.trim().length > 0 && value !== "__other__:";
  return value !== null && value !== undefined;
}

function NotebookQuestionScreen({ template, entry, questionIndex, onSaveAnswer, onNext, onBack, onExit, onCrisis, onFinish }) {
  const T = useT();
  const q = template.questions[questionIndex];
  const isLast = questionIndex === template.questions.length - 1;
  const value = entry.answers[q.key];
  const filled = isAnswerFilled(q, value);
  const canProceed = q.required ? filled : true;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button onClick={onExit} className="text-xs font-bold" style={{ color: T.muted }}>حفظ والخروج</button>
        <span className="text-[11px]" style={{ color: T.muted }}>سؤال {questionIndex + 1} من {template.questions.length}</span>
      </div>
      <button onClick={onCrisis} className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] font-bold" style={{ background: T.crisisSoft, color: T.crisis }}>
        <AlertTriangle size={11} /> أحتاج مساعدة عاجلة
      </button>
      <CBTProgressBar step={questionIndex} total={template.questions.length} />

      <div className="rounded-2xl p-5" style={{ background: T.surface }}>
        <p className="text-sm font-bold mb-3" style={{ color: T.ink }}>
          {q.prompt}{!q.required && <span className="font-normal" style={{ color: T.muted }}> (اختياري)</span>}
        </p>
        <NotebookField question={q} value={value} onChange={(v) => onSaveAnswer(q.key, v)} />
      </div>

      <div className="flex gap-2">
        {questionIndex > 0 && (
          <button onClick={onBack} className="px-4 py-3 rounded-xl text-sm font-bold" style={{ background: T.surfaceAlt, color: T.muted }}>السابق</button>
        )}
        <button
          onClick={() => (isLast ? onFinish() : onNext())}
          disabled={!canProceed}
          className="flex-1 py-3 rounded-xl text-sm font-bold"
          style={{ background: canProceed ? T.accent : T.surfaceAlt, color: canProceed ? "#fff" : T.muted }}
        >
          {isLast ? "مراجعة وإنهاء" : "التالي"}
        </button>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------
   Ending flow: review → helpfulness → "ماذا ترغب أن تفعل بما
   كتبته؟" → for any transfer option, select which Q&A to
   include → preview → explicit confirm. Never a full-notebook
   silent transfer.
--------------------------------------------------------- */
function NotebookAnswerSummary({ template, entry }) {
  const T = useT();
  const formatAnswer = (q, v) => {
    if (v === undefined || v === null || v === "") return null;
    if (q.type === "feelings_list") return Array.isArray(v) && v.length ? v.map((f) => f.name).join("، ") : null;
    if (q.type === "dynamic_list" || q.type === "ranking") return Array.isArray(v) && v.length ? v.join(" ← ") : null;
    if (q.type === "multi_choice") return Array.isArray(v) && v.length ? v.join("، ") : null;
    if (q.type === "intensity_scale") return `${v}/10`;
    if (typeof v === "string" && v.startsWith("__other__:")) return v.slice("__other__:".length) || null;
    return v;
  };
  return (
    <div className="space-y-3">
      {template.questions.map((q) => {
        const formatted = formatAnswer(q, entry.answers[q.key]);
        if (!formatted) return null;
        return (
          <div key={q.key}>
            <p className="text-[11px] font-bold mb-0.5" style={{ color: T.primary }}>{q.prompt}</p>
            <p className="text-xs leading-6" style={{ color: T.ink }}>{formatted}</p>
          </div>
        );
      })}
    </div>
  );
}

function NotebookSelectAndPreview({ template, entry, title, confirmLabel, onConfirm, onCancel }) {
  const T = useT();
  const answeredQuestions = template.questions.filter((q) => {
    const v = entry.answers[q.key];
    if (q.type === "feelings_list" || q.type === "dynamic_list" || q.type === "ranking" || q.type === "multi_choice") return Array.isArray(v) && v.length > 0;
    return v !== undefined && v !== null && v !== "" && v !== "__other__:";
  });
  const [selectedKeys, setSelectedKeys] = useState([]);
  const toggle = (key) => setSelectedKeys((k) => (k.includes(key) ? k.filter((x) => x !== key) : [...k, key]));

  const formatAnswer = (q, v) => {
    if (q.type === "feelings_list") return v.map((f) => f.name).join("، ");
    if (q.type === "dynamic_list" || q.type === "ranking") return v.join(" ← ");
    if (q.type === "multi_choice") return v.join("، ");
    if (q.type === "intensity_scale") return `${v}/10`;
    if (typeof v === "string" && v.startsWith("__other__:")) return v.slice("__other__:".length);
    return v;
  };

  return (
    <div className="space-y-4">
      <p className="text-sm font-bold" style={{ color: T.ink }}>{title}</p>
      <p className="text-[11px] leading-5" style={{ color: T.muted }}>حدد بس الأجزاء اللي تبي تشاركها — الباقي يبقى خاص فيك.</p>
      <div className="space-y-2">
        {answeredQuestions.map((q) => (
          <button
            key={q.key}
            onClick={() => toggle(q.key)}
            className="w-full text-right flex items-start gap-2 p-3 rounded-xl"
            style={{ background: T.surface }}
          >
            <div className="w-4 h-4 rounded flex items-center justify-center shrink-0 mt-0.5" style={{ background: selectedKeys.includes(q.key) ? T.primary : T.surfaceAlt, border: `1.5px solid ${selectedKeys.includes(q.key) ? T.primary : T.muted}` }}>
              {selectedKeys.includes(q.key) && <Check size={11} color="#fff" />}
            </div>
            <div className="flex-1">
              <p className="text-[11px] font-bold mb-0.5" style={{ color: T.primary }}>{q.prompt}</p>
              <p className="text-xs leading-5" style={{ color: T.ink }}>{formatAnswer(q, entry.answers[q.key])}</p>
            </div>
          </button>
        ))}
      </div>

      {selectedKeys.length > 0 && (
        <div className="rounded-2xl p-4" style={{ background: T.accentSoft }}>
          <div className="flex items-center gap-2 mb-2">
            <Eye size={13} color={T.primaryDark} />
            <p className="text-[11px] font-bold" style={{ color: T.primaryDark }}>معاينة اللي بينتقل</p>
          </div>
          {selectedKeys.map((k) => {
            const q = template.questions.find((qq) => qq.key === k);
            return <p key={k} className="text-xs leading-6" style={{ color: T.primaryDark }}>{formatAnswer(q, entry.answers[k])}</p>;
          })}
        </div>
      )}

      <div className="flex gap-2">
        <button
          onClick={() => selectedKeys.length > 0 && onConfirm(selectedKeys)}
          disabled={selectedKeys.length === 0}
          className="flex-1 py-3 rounded-xl text-sm font-bold"
          style={{ background: selectedKeys.length > 0 ? T.accent : T.surfaceAlt, color: selectedKeys.length > 0 ? "#fff" : T.muted }}
        >
          {confirmLabel}
        </button>
        <button onClick={onCancel} className="px-4 py-3 rounded-xl text-sm font-bold" style={{ background: T.surfaceAlt, color: T.muted }}>إلغاء</button>
      </div>
    </div>
  );
}

function NotebookEndingScreen({ template, entry, onCrisis, hasPlusAccess, onRequirePlus, onSaveOnly, onDiscussSand, onUseInTool, onExtractStep, onAddToSpecialist, onDelete }) {
  const T = useT();
  const [helpfulness, setHelpfulness] = useState(null);
  const [action, setAction] = useState(null); // 'discuss_sand'|'use_tool'|'extract_step'|'add_specialist'|'delete_confirm'
  const [stepText, setStepText] = useState("");

  const HELPFUL_OPTIONS = ["غير مفيد", "مفيد قليلاً", "مفيد", "مفيد جداً"];

  if (action === "discuss_sand") {
    return (
      <NotebookSelectAndPreview
        template={template} entry={entry}
        title="اختر الأجزاء اللي تبي تناقشها مع سند"
        confirmLabel="ناقشها مع سند"
        onCancel={() => setAction(null)}
        onConfirm={(keys) => onDiscussSand(keys)}
      />
    );
  }
  if (action === "use_tool") {
    return (
      <div className="space-y-4">
        <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>أي أداة تبي تستخدم؟</p>
        <div className="space-y-2">
          {template.linkedTools.map((toolId) => (
            <button key={toolId} onClick={() => setAction(`use_tool:${toolId}`)} className="w-full text-right p-3 rounded-xl text-sm font-bold" style={{ background: T.surface, color: T.ink }}>
              {CBT_TOOL_MAP[toolId]?.title}
            </button>
          ))}
        </div>
        <button onClick={() => setAction(null)} className="w-full py-2 text-xs font-bold" style={{ color: T.muted }}>إلغاء</button>
      </div>
    );
  }
  if (action?.startsWith("use_tool:")) {
    const toolId = action.split(":")[1];
    return (
      <NotebookSelectAndPreview
        template={template} entry={entry}
        title={`اختر الجزء اللي بينتقل لأداة ${CBT_TOOL_MAP[toolId]?.title}`}
        confirmLabel="انقل للأداة"
        onCancel={() => setAction("use_tool")}
        onConfirm={(keys) => onUseInTool(toolId, keys)}
      />
    );
  }
  if (action === "extract_step") {
    return (
      <div className="space-y-4">
        <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>وش الخطوة اللي تبي تضيفها لخطتك الأسبوعية؟</p>
        <textarea value={stepText} onChange={(e) => setStepText(e.target.value)} rows={3} className="w-full text-sm p-3 rounded-xl outline-none resize-none" style={{ background: T.surfaceAlt, color: T.ink }} />
        <div className="flex gap-2">
          <button onClick={() => stepText.trim() && onExtractStep(stepText.trim())} disabled={!stepText.trim()} className="flex-1 py-3 rounded-xl text-sm font-bold" style={{ background: stepText.trim() ? T.accent : T.surfaceAlt, color: stepText.trim() ? "#fff" : T.muted }}>أضفها لخطتي</button>
          <button onClick={() => setAction(null)} className="px-4 py-3 rounded-xl text-sm font-bold" style={{ background: T.surfaceAlt, color: T.muted }}>إلغاء</button>
        </div>
      </div>
    );
  }
  if (action === "add_specialist") {
    return (
      <NotebookSelectAndPreview
        template={template} entry={entry}
        title="اختر الأجزاء اللي تبي تضيفها لملخص المختص"
        confirmLabel="أضفها للملخص"
        onCancel={() => setAction(null)}
        onConfirm={(keys) => onAddToSpecialist(keys)}
      />
    );
  }
  if (action === "delete_confirm") {
    return (
      <div className="rounded-2xl p-4" style={{ background: T.crisisSoft }}>
        <p className="text-xs leading-6 mb-3" style={{ color: T.crisis }}>تأكيد: بتحذف هذا الدفتر؟ هذا الإجراء نهائي.</p>
        <div className="flex gap-2">
          <button onClick={onDelete} className="flex-1 py-2.5 rounded-lg text-xs font-bold" style={{ background: T.crisis, color: "#fff" }}>تأكيد الحذف</button>
          <button onClick={() => setAction(null)} className="px-4 py-2.5 rounded-lg text-xs font-bold" style={{ background: T.surfaceAlt, color: T.muted }}>تراجع</button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <button onClick={onCrisis} className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold" style={{ background: T.crisisSoft, color: T.crisis }}>
        <AlertTriangle size={13} /> أحتاج مساعدة عاجلة
      </button>

      <div className="rounded-2xl p-5" style={{ background: T.surface }}>
        <p className="text-sm font-bold mb-3" style={{ color: T.ink }}>انتهيت من هذا الدفتر. يمكنك حفظه كما هو أو اختيار خطوة تالية تناسبك.</p>
        <NotebookAnswerSummary template={template} entry={entry} />
      </div>

      <div className="rounded-2xl p-3" style={{ background: T.accentSoft }}>
        <p className="text-[11px] leading-5" style={{ color: T.primaryDark }}>
          ما تكتبه خاص بك. لن يُرسل إلى سند أو يُضاف إلى ملخص المختص إلا بعد اختيارك ومعاينتك.
        </p>
      </div>

      <div className="rounded-2xl p-5" style={{ background: T.surface }}>
        <p className="text-sm font-bold mb-2" style={{ color: T.ink }}>هل كان هذا الدفتر مفيداً؟ (اختياري)</p>
        <div className="grid grid-cols-2 gap-2">
          {HELPFUL_OPTIONS.map((o, i) => (
            <button key={i} onClick={() => setHelpfulness(i)} className="py-2 rounded-lg text-xs font-bold" style={{ background: helpfulness === i ? T.primary : T.surfaceAlt, color: helpfulness === i ? "#fff" : T.muted }}>
              {o}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl p-5" style={{ background: T.surface }}>
        <p className="text-sm font-bold mb-3" style={{ color: T.ink }}>ماذا ترغب أن تفعل بما كتبته؟</p>
        <div className="space-y-2">
          <button onClick={() => onSaveOnly(helpfulness)} className="w-full text-right text-xs p-2.5 rounded-lg font-medium" style={{ background: T.surfaceAlt, color: T.ink }}>احفظ الدفتر فقط</button>
          <button onClick={() => { if (!hasPlusAccess) { onRequirePlus(); return; } setAction("discuss_sand"); }} className="w-full text-right text-xs p-2.5 rounded-lg font-medium flex items-center justify-between" style={{ background: T.surfaceAlt, color: T.ink }}>
            <span>ناقشه مع سند</span>{!hasPlusAccess && <Crown size={12} />}
          </button>
          {template.linkedTools?.length > 0 && (
            <button onClick={() => setAction("use_tool")} className="w-full text-right text-xs p-2.5 rounded-lg font-medium" style={{ background: T.surfaceAlt, color: T.ink }}>استخدم جزءاً منه في أداة تنفس</button>
          )}
          <button onClick={() => setAction("extract_step")} className="w-full text-right text-xs p-2.5 rounded-lg font-medium" style={{ background: T.surfaceAlt, color: T.ink }}>استخرج خطوة للأسبوع القادم</button>
          <button onClick={() => setAction("add_specialist")} className="w-full text-right text-xs p-2.5 rounded-lg font-medium" style={{ background: T.surfaceAlt, color: T.ink }}>أضف جزءاً إلى ملخص المختص</button>
          <button onClick={() => setAction("delete_confirm")} className="w-full text-right text-xs p-2.5 rounded-lg font-medium" style={{ background: T.crisisSoft, color: T.crisis }}>احذف الدفتر</button>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------
   Notebooks hub screen
--------------------------------------------------------- */
function NotebooksHubScreen({ templates, entries, onOpenFreeWriting, onOpenTemplate, onResumeDraft, onCrisis, requireAuth, suggestion }) {
  const T = useT();
  const [categoryFilter, setCategoryFilter] = useState(null);
  const [search, setSearch] = useState("");

  const draftEntry = entries.find((e) => e.status === NOTEBOOK_ENTRY_STATUS.DRAFT);
  const recentCompleted = entries.filter((e) => e.status === NOTEBOOK_ENTRY_STATUS.COMPLETED).slice(-5).reverse();

  const catalog = templates.filter((t) => isNotebookPublished(t));
  const filtered = catalog
    .filter((t) => !categoryFilter || t.category === categoryFilter)
    .filter((t) => !search.trim() || t.name.includes(search.trim()) || t.description.includes(search.trim()));

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-extrabold" style={{ color: T.ink }}>دفاتر تنفس</h2>
        <p className="text-xs mt-1 leading-6" style={{ color: T.muted }}>مساحات موجهة تساعدك على الكتابة عندما لا تعرف من أين تبدأ.</p>
      </div>

      <button onClick={onCrisis} className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold" style={{ background: T.crisisSoft, color: T.crisis }}>
        <AlertTriangle size={13} /> أحتاج مساعدة عاجلة
      </button>

      <div className="grid grid-cols-2 gap-2">
        <button onClick={onOpenFreeWriting} className="p-4 rounded-2xl text-center" style={{ background: T.surface, border: `1.5px solid ${T.primary}` }}>
          <PenLine size={18} color={T.primary} className="mx-auto mb-1.5" />
          <span className="text-xs font-bold" style={{ color: T.ink }}>كتابة حرة</span>
        </button>
        <button onClick={() => setCategoryFilter(categoryFilter ? null : NOTEBOOK_CATEGORIES[0].id)} className="p-4 rounded-2xl text-center" style={{ background: T.surface, border: `1.5px solid ${T.primary}` }}>
          <NotebookPen size={18} color={T.primary} className="mx-auto mb-1.5" />
          <span className="text-xs font-bold" style={{ color: T.ink }}>اختر دفتراً موجهاً</span>
        </button>
      </div>

      {draftEntry && (
        <div>
          <h3 className="text-sm font-bold mb-2" style={{ color: T.ink }}>تابع من حيث توقفت</h3>
          <button onClick={() => onResumeDraft(draftEntry)} className="w-full text-right rounded-2xl p-4 flex items-center justify-between" style={{ background: T.surface, border: `1.5px solid ${T.primary}` }}>
            <div className="flex items-center gap-2">
              <NotebookPen size={16} color={T.primary} />
              <span className="text-sm font-bold" style={{ color: T.ink }}>{NOTEBOOK_TEMPLATE_MAP[draftEntry.templateKey]?.name}</span>
            </div>
            <ChevronLeft size={16} color={T.muted} />
          </button>
        </div>
      )}

      {suggestion && NOTEBOOK_TEMPLATE_MAP[suggestion.templateKey] && (
        <div>
          <h3 className="text-sm font-bold mb-2" style={{ color: T.ink }}>مقترحة لك</h3>
          <div className="rounded-2xl p-4" style={{ background: T.accentSoft }}>
            <p className="text-xs leading-6 mb-3" style={{ color: T.primaryDark }}>{suggestion.copy}</p>
            <button onClick={() => onOpenTemplate(NOTEBOOK_TEMPLATE_MAP[suggestion.templateKey])} className="w-full py-2 rounded-lg text-xs font-bold" style={{ background: T.primary, color: "#fff" }}>ابدأ الكتابة</button>
          </div>
        </div>
      )}

      <div>
        <h3 className="text-sm font-bold mb-2" style={{ color: T.ink }}>ما الذي ترغب في الكتابة عنه الآن؟</h3>
        <div className="flex gap-2 overflow-x-auto pb-1 mb-3">
          <button onClick={() => setCategoryFilter(null)} className="text-xs font-bold px-3 py-1.5 rounded-full whitespace-nowrap shrink-0" style={{ background: !categoryFilter ? T.primary : T.surfaceAlt, color: !categoryFilter ? "#fff" : T.muted }}>
            الكل
          </button>
          {NOTEBOOK_CATEGORIES.map((c) => (
            <button key={c.id} onClick={() => setCategoryFilter(c.id)} className="text-xs font-bold px-3 py-1.5 rounded-full whitespace-nowrap shrink-0" style={{ background: categoryFilter === c.id ? T.primary : T.surfaceAlt, color: categoryFilter === c.id ? "#fff" : T.muted }}>
              {c.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 p-2.5 rounded-xl mb-3" style={{ background: T.surfaceAlt }}>
          <Search size={14} color={T.muted} />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ابحث بالاسم..." className="flex-1 bg-transparent text-sm outline-none md:min-h-[44px]" style={{ color: T.ink }} />
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl p-6 text-center" style={{ background: T.surface }}>
            <NotebookPen size={22} color={T.muted} className="mx-auto mb-2" />
            <p className="text-xs" style={{ color: T.muted }}>ما فيه دفاتر تطابق بحثك حالياً.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((t) => (
              <button key={t.template_key} onClick={() => { if (requireAuth && !requireAuth("tracking")) return; onOpenTemplate(t); }} className="w-full text-right rounded-2xl p-4" style={{ background: T.surface }}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-bold" style={{ color: T.ink }}>{t.name}</span>
                  <ChevronLeft size={15} color={T.muted} />
                </div>
                <p className="text-[11px] leading-5 mb-2" style={{ color: T.muted }}>{t.description}</p>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: T.surfaceAlt, color: T.muted }}>{t.expected_minutes} دقائق</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: T.surfaceAlt, color: T.muted }}>{t.questions.length} أسئلة</span>
                  {t.sensitiveWarning && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: T.accentSoft, color: T.primaryDark }}>يحتاج تنبيه إضافي</span>}
                  {notebookTier(t) === "plus" && !STORE_MODE && (
                    <span data-testid="plus-badge" className="text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-0.5" style={{ background: T.primaryDark, color: "#fff" }}><Crown size={9} /> تنفس+</span>
                  )}
                  {notebookReviewStatus(t) !== "approved" && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: T.crisisSoft, color: T.crisis }}>🧪 قيد المراجعة السريرية</span>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {recentCompleted.length > 0 && (
        <div>
          <h3 className="text-sm font-bold mb-2" style={{ color: T.ink }}>دفاترك الأخيرة</h3>
          <div className="space-y-2">
            {recentCompleted.map((e) => (
              <div key={e.id} className="rounded-2xl p-3 flex items-center justify-between" style={{ background: T.surface }}>
                <span className="text-xs font-bold" style={{ color: T.ink }}>{NOTEBOOK_TEMPLATE_MAP[e.templateKey]?.name}</span>
                <span className="text-[10px]" style={{ color: T.muted }}>{new Date(e.completedAt).toLocaleDateString("ar-SA-u-nu-latn")}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ===========================================================
   لوحة الإدارة الوهمية — حُذفت بالكامل في المرحلة 4.
   ===========================================================
   ما كان هنا: شاشة دخول تفحص كلمة المرور **في المتصفح**، مع
   ثابتين مكتوبين صراحةً في الملف:

       const ADMIN_DEMO_USER = "admin";
       const ADMIN_DEMO_PASS = "[أُزيلت من التعليق — KANAF-ORD-0001 X06]";

   ومعهما DEMO_ADMIN_USERS: خمسة مستخدمين مفبركين بأسماء وبريد
   ونصوص يوميات ونتائج PHQ-9 و GAD-7.

   كل ذلك كان يُشحن في الحزمة المنشورة على app.kanaf.me (عنوان
   التطبيق آنذاك) — كلمة
   مرور إدارة مقروءة لأي شخص يفتح أدوات المطوّر، وواجهة تعرض
   «بيانات نفسية» ملفّقة لأشخاص لا وجود لهم.

   لم تكن تصل الخادم الحقيقي إطلاقاً (لوحته منفصلة تماماً بمصادقة
   مستقلة وجداول admin_users خاصة بها)، فالخطر لم يكن تسريب
   بيانات — لكنه سطح خادع لا مبرر لبقائه بعد وجود اللوحة الحقيقية
   على الخادم.

   البديل الحقيقي: لوحة الإدارة التي يقدّمها الخادم نفسه
   (https://api.tanfs.net) — مصادقة خادم، وصلاحيات أربع، وسجل تدقيق، وبيانات فعلية.
   =========================================================== */

/* ---------------------------------------------------------
   زرّ الهيدر — KANAF-ORD-0022 أ-2-4 وأ-2-5.
   الدائرة المرئية 38 بكسلاً، ومساحة اللمس 44×44 حولها (الزرّ نفسه
   شفاف بحجم 44). والأزرار متجاورة بفاصل 8، فلا تتداخل مساحاتها.
--------------------------------------------------------- */
function HeaderButton({ onClick, background, label, title, children }) {
  return (
    <button onClick={onClick} aria-label={label} title={title} className="w-11 h-11 shrink-0 flex items-center justify-center rounded-full">
      <span className="relative w-[38px] h-[38px] rounded-full flex items-center justify-center" style={{ background }}>
        {children}
      </span>
    </button>
  );
}

/* ---------------------------------------------------------
   App shell
--------------------------------------------------------- */
export default function App() {
  const [user, setUser] = useState(null);
  const [restoringSession, setRestoringSession] = useState(true);

  /* استعادة الجلسة عند فتح التطبيق.
     بدونها يخرج المستخدم من حسابه مع كل تحديث صفحة رغم أن رمز
     التجديد صالح ثلاثين يوماً. الرمز في localStorage، و/api/auth/me
     هو من يقرر إن كان ما زال صالحاً — لا الواجهة. */
  useEffect(() => {
    let alive = true;
    (async () => {
      const t = loadTokens();
      if (!t || !t.accessToken) { if (alive) setRestoringSession(false); return; }
      const r = await withFirstLoadRetry(() => api("/api/auth/me", { auth: true }));
      if (!alive) return;
      if (r.ok && r.data.user) {
        const u = r.data.user;
        setUser({ id: u.id, name: u.name, email: u.email, verified: Boolean(u.emailVerified) });
      } else if (r.status === 401 || r.status === 403) {
        // رمز مرفوض فعلاً (ملغى، أو الحساب معلّق/محذوف) — ننظّف.
        // انقطاع الشبكة أو انتهاء المهلة (20 ث) أو خطأ خادم 5xx لا يُفقده جلسته:
        // نتركها ونعيد المحاولة لاحقاً (KANAF-ORD-0002 B-04 — كان أي رد غير offline يُخرجه).
        clearTokens(); clearPin(); setPin(null); setLocked(false); // لا جلسة: لا شيء خلف القفل
      }
      setRestoringSession(false);
    })();
    return () => { alive = false; };
  }, []);

  /* ============================================================
     كتالوج المحتوى من الخادم.

     يُجلب مرة عند الإقلاع بلا انتظار تسجيل الدخول: صفحة الاستكشاف
     يجب أن تعرض ما هو متاح للزائر أيضاً، والكتالوج بلا بيانات
     شخصية إطلاقاً.

     catalogRevision مجرد عدّاد يجبر إعادة الرسم بعد وصول الكتالوج
     — دوال البوابة تقرأ متغيراً على مستوى الوحدة لا حالة React،
     فبدون هذا العدّاد تبقى الشاشة على ما رسمته أول مرة.
     ============================================================ */
  const [catalogState, setCatalogState] = useState(catalogLoaded() ? "ready" : "loading");
  const [catalogRevision, setCatalogRevision] = useState(0);
  const loadCatalog = React.useCallback(async () => {
    setCatalogState((prev) => (prev === "ready" ? prev : "loading"));
    const r = await fetchCatalog();
    applyCatalogPresentation();
    setCatalogState(r.ok ? "ready" : "failed");
    setCatalogRevision((v) => v + 1);
  }, []);
  useEffect(() => { loadCatalog(); }, [loadCatalog]);

  /* ============================================================
     استرجاع بيانات المستخدم من الخادم عند الدخول.

     هذا هو السطر الذي يصلح أغلى عطب في التطبيق: trackedDays كان
     logs.length، وlogs حالة React تصفّر مع كل تحديث صفحة — فشرط
     «بوصلة تنفس» (7 أيام متابعة) لم يكن يتحقق لأي مستخدم أبداً.
     الآن تأتي من daily_logs الحقيقية.
     ============================================================ */
  /* قراءة فشلت عند الدخول تُعرض للمستخدم (B-04): بلا هذا تظهر شاشة فارغة
     كأن لا بيانات له، فيعيد إدخال ما سجّله سابقاً. */
  const [loadIssues, setLoadIssues] = useState([]);
  const [hydrateRev, setHydrateRev] = useState(0);
  useEffect(() => {
    if (!user) return;
    let alive = true;
    (async () => {
      const [l, sc, jn, nb, cb, nt, pl] = await Promise.all([
        syncSafe("/api/me/logs?days=400", {}, "اليوميات"),
        syncSafe("/api/me/screenings", {}, "الاستبيانات"),
        syncSafe("/api/me/journeys", {}, "الرحلات"),
        syncSafe("/api/me/notebooks", {}, "الدفاتر"),
        syncSafe("/api/me/cbt-sessions", {}, "جلسات الأدوات"),
        syncSafe("/api/me/notifications", {}, "الإشعارات"),
        syncSafe("/api/me/plans", {}, "الخطط"),
      ]);
      if (!alive) return;
      setLoadIssues([[l, "اليوميات"], [sc, "الاستبيانات"], [jn, "الرحلات"], [nb, "الدفاتر"], [cb, "جلسات الأدوات"], [nt, "الإشعارات"], [pl, "الخطط"]]
        .filter(([r]) => !r.ok).map(([, name]) => name));

      /* خطة الأمان ودائرة الدعم — R15-01. نداء مستقل بعد التحقق من alive
         حتى لا يُطبَّق رد حساب سابق على حساب جديد فتح على نفس الجهاز. */
      syncSafe("/api/me/safety-plan", {}, "خطة الأمان").then((sp) => {
        if (!alive || !sp.ok) return;
        const p = sp.data.plan;
        setSafetyPlan(p ? { warningSigns: p.warningSigns, copingStrategies: p.copingStrategies, safePlace: p.safePlace } : null);
        setSafetyPlanVersion(p ? p.version : null);
        setSupportCircle(Array.isArray(sp.data.contacts) ? sp.data.contacts : []);
      });

      /* ============================================================
         الخطة المولَّدة — من القاعدة لا من ذاكرة التبويب.

         كانت تعيش في حالة React وحدها: نداء نموذج مدفوع ينتج شيئاً
         عمره عمر الصفحة، ويختفي مع أول تحديث. الترحيل 010 أنشأ
         user_plans، والكتابة تقع داخل /api/plan نفسه، والقراءة هنا.
         ============================================================ */
      if (pl.ok) {
        if (pl.data.active) {
          const a = pl.data.active;
          setActivePlan({
            id: a.id,
            summary: a.summary,
            focus_areas: a.focus_areas,
            specialist_note: a.specialist_note,
            week: a.week,
            startedAt: new Date(a.created_at).getTime(),
          });
        }
        if (Array.isArray(pl.data.history)) {
          setPlanHistory(
            pl.data.history
              .slice()
              .reverse()
              .map((h) => ({
                id: h.id,
                summary: h.summary,
                focus_areas: h.focus_areas,
                specialist_note: h.specialist_note,
                week: h.week,
                startedAt: new Date(h.created_at).getTime(),
                checkIn: h.check_in || undefined,
              }))
          );
        }
      }

      if (l.ok && Array.isArray(l.data.logs)) {
        setLogs(
          l.data.logs
            .slice()
            .reverse()
            .map((r) => ({
              date: new Date(r.logged_on).toLocaleDateString("ar-SA-u-nu-latn"),
              ts: new Date(r.created_at).getTime(),
              mood: r.mood, sleep: r.sleep, energy: r.energy,
              note: r.note || "", tags: r.tags || [],
              serverId: r.id,
            }))
        );
      }

      if (sc.ok && Array.isArray(sc.data.screenings)) {
        setScreenings(
          sc.data.screenings
            .slice()
            .reverse()
            .map((r) => ({
              kind: fromServerScreeningKind(r.kind),
              total: r.total,
              band: { label: r.band_label },
              answers: r.answers,
              date: new Date(r.created_at).toLocaleDateString("ar-SA-u-nu-latn"),
              ts: new Date(r.created_at).getTime(),
              serverId: r.id,
            }))
        );
      }

      /* الرحلات: العمودان المنظّمان (الحالة والأيام) هما مصدر
         الحقيقة للتقدّم، وclient_state يحمل ما كتبه المستخدم
         داخل الرحلة (هدفه الشخصي، مسودات الأيام). الدمج يعطي نفس
         شكل createEnrollment بالضبط. */
      if (jn.ok && Array.isArray(jn.data.enrollments)) {
        setJourneyEnrollments(
          jn.data.enrollments.map((e) => {
            const cs = e.client_state || {};
            const byDay = {};
            (e.days || []).forEach((d) => { byDay[d.day] = d; });
            const savedStates = Array.isArray(cs.dayStates) ? cs.dayStates : [];
            return {
              ...cs,
              id: cs.id || e.id,
              journeyKey: e.journey_key,
              type: e.journey_type,
              // الخادم يسمي الإنهاء abandoned والتطبيق stopped_by_user (B-03)
              status: e.status === "abandoned" ? ENROLLMENT_STATUS.STOPPED : e.status,
              totalDays: e.total_days,
              startedAt: new Date(e.started_at).getTime(),
              completedAt: e.completed_at ? new Date(e.completed_at).getTime() : null,
              updatedAt: new Date(e.updated_at).getTime(),
              dayStates: Array.from({ length: e.total_days }, (_, i) => {
                const n = i + 1;
                const saved = savedStates.find((d) => d.dayNumber === n) || {};
                const server = byDay[n];
                return {
                  dayNumber: n,
                  status: server ? server.status : saved.status || DAY_STATUS.NOT_STARTED,
                  completedAt: server && server.completedAt ? new Date(server.completedAt).getTime() : saved.completedAt || null,
                  draftPayload: saved.draftPayload || null,
                };
              }),
            };
          })
        );
      }

      if (nb.ok && Array.isArray(nb.data.entries)) {
        setNotebookEntries(
          nb.data.entries.map((r) => ({
            id: r.id,
            templateKey: r.template_key,
            templateVersion: r.template_version,
            status: r.status,
            answers: r.answers || {},
            revision: r.revision,
            helpfulness: r.helpfulness,
            lastPromptKey: r.last_prompt_key,
            startedAt: new Date(r.started_at).getTime(),
            completedAt: r.completed_at ? new Date(r.completed_at).getTime() : null,
            updatedAt: new Date(r.updated_at).getTime(),
          }))
        );
        // أساس الحفظ التالي لكل دفتر = updated_at كما رده الخادم (B-02)
        nb.data.entries.forEach((r) => { notebookSync.current.serverId[r.id] = r.id; notebookSync.current.base[r.id] = r.updated_at; });
      }

      if (cb.ok && Array.isArray(cb.data.sessions)) {
        setCbtSessions(
          cb.data.sessions
            .slice()
            .reverse()
            /* completed_at و started_at من أعمدة الخادم (B-06): بلاهما تسقط كل جلسة
               محمّلة من حساب البوصلة. لا Date.now لسجل تاريخي — الغائب يبقى null. */
            .map((r) => ({
              ...(r.payload || {}), id: r.id, toolType: r.tool_id, status: r.status,
              startedAt: r.started_at ? new Date(r.started_at).getTime() : null,
              completedAt: r.completed_at ? new Date(r.completed_at).getTime() : null,
              serverId: r.id,
            }))
        );
      }

      if (nt.ok && Array.isArray(nt.data.notifications)) mergeServerNotifications(nt.data.notifications);
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user && user.id, hydrateRev]);

  /* ============================================================
     تسجيل الجهاز لإشعارات Web Push.

     يُطلب الإذن مرة واحدة بعد الدخول، ولا يُطلب مرتين: المتصفح
     يتذكر الرفض، وإعادة الطلب لا تفعل شيئاً غير إزعاج المستخدم.

     الفشل صامت عمداً — عدم توفر Push ليس عطباً في التطبيق:
     المستخدم قد يرفض الإذن، أو يفتح من متصفح لا يدعمه، أو يكون
     الخادم بلا مفاتيح VAPID. القنوات الأخرى تعمل في كل الحالات.
     ============================================================ */
  /* ------------------------------------------------------------
     تسجيل الجهاز — دالة تُنادى، لا أثر يعمل وحده.

     ⚠️ كان هذا كله داخل useEffect يعمل عند كل تسجيل دخول، فيطلب
     إذن الإشعارات **قبل أن يطلب المستخدم إشعاراً**. والطلب في
     لحظة لا يفهمها المستخدم أسرع طريق إلى «حظر» دائم: المتصفح لا
     يعيد السؤال بعد الرفض، والتراجع يحتاج دخول إعدادات الموقع.

     الآن: `ask: false` عند الإقلاع — يُعيد تسجيل جهاز سبق أن أذِن
     ولا يسأل أحداً. و`ask: true` عند تفعيل التذكير وحده، وهي
     اللحظة التي يكون فيها الطلب مفهوماً.
     ------------------------------------------------------------ */
  const registerPushDevice = React.useCallback(async ({ ask = false } = {}) => {
    try {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) return { ok: false, reason: "unsupported" };
      const keyRes = await api("/api/push/public-key");
      if (!keyRes.ok || !keyRes.data.enabled) return { ok: false, reason: "not_configured" };

      const reg = await navigator.serviceWorker.register("/push-sw.js", { scope: "/push/" });
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        if (Notification.permission === "denied") return { ok: false, reason: "denied" };
        if (Notification.permission !== "granted") {
          if (!ask) return { ok: false, reason: "needs_permission" };
          const permission = await Notification.requestPermission();
          if (permission !== "granted") return { ok: false, reason: "denied" };
        }
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(keyRes.data.publicKey),
        });
      }
      const saved = await syncSafe("/api/me/push/subscribe", { method: "POST", body: { subscription: sub.toJSON() } }, "تسجيل Push");
      // المتصفح اشترك لكن الخادم لم يسجّل الجهاز ← لن يصل إشعار؛ لا «نجاح» هنا (B-04).
      if (!saved.ok) return { ok: false, reason: "server" };
      return { ok: true };
    } catch (e) {
      console.warn("[push] تعذّر تسجيل الجهاز:", e);
      return { ok: false, reason: "error" };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!user) return;
    registerPushDevice({ ask: false });
  }, [user && user.id, registerPushDevice]);

  /* إلغاء اشتراك الجهاز عند الخروج — KANAF-ORD-0001 X04.
     كان الخروج يترك اشتراك Push قائماً في المتصفح وفي الخادم، فعلى جهاز
     مشترك تصل إشعارات الحساب السابق إلى من يستعمل الجهاز بعده حتى يدخل
     حساب آخر. يُلغى في الخادم (والرمز ما زال صالحاً) ثم في المتصفح.
     محدود بثلاث ثوانٍ: تعثّر الشبكة لا يمنع الخروج. */
  const unregisterPushDevice = async () => {
    const work = (async () => {
      if (!("serviceWorker" in navigator)) return;
      const reg = await navigator.serviceWorker.getRegistration("/push/");
      const sub = reg && (await reg.pushManager.getSubscription());
      if (!sub) return;
      await api("/api/me/push/unsubscribe", { method: "POST", body: { endpoint: sub.endpoint }, auth: true });
      await sub.unsubscribe();
    })().catch(() => {});
    await Promise.race([work, new Promise((r) => setTimeout(r, 3000))]);
  };


  const [dark, setDark] = useState(false);
  const T = dark ? DARK : LIGHT;

  const [tab, setTab] = useState("home");
  useEffect(() => {
    if (tab !== "chat" && compassChatHandoff) setCompassChatHandoff(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);
  const [moreScreen, setMoreScreen] = useState(null);
  useEffect(() => {
    if (moreScreen !== "weekly-compass") { setCompassArchiveOpen(false); setCompassViewingOffset(0); }
    if (moreScreen !== "journeys") setJourneyView(null);
    if (moreScreen !== "notebooks") setNotebookView(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moreScreen]);
  const [logs, setLogs] = useState([]);
  const [screenings, setScreenings] = useState([]);
  // Active weekly plan cycle: { summary, focus_areas, specialist_note, startedAt }
  const [activePlan, setActivePlan] = useState(null);
  const [planHistory, setPlanHistory] = useState([]); // archived past weeks: { ...plan, checkIn }
  const [gratitude, setGratitude] = useState([]);
  const [stepCompletions, setStepCompletions] = useState([]); // dates (ar-SA) marked done
  const [supportCircle, setSupportCircle] = useState([]); // up to 2: { id, name, phone, relationship }
  const [safetyPlan, setSafetyPlan] = useState(null); // { warningSigns, copingStrategies, safePlace } — من الخادم (R15-01)
  const [safetyPlanVersion, setSafetyPlanVersion] = useState(null);
  const [sessionTasks, setSessionTasks] = useState([]); // { id, text, done }
  const [sessionTopics, setSessionTopics] = useState([]); // { id, text }
  const [nextSessionDate, setNextSessionDate] = useState(null);
  const [crisisOpen, setCrisisOpen] = useState(false);
  /* مؤشر «أحداث الخطر» في لوحة الإدارة كان صفراً أبداً — لا لأن
     الأحداث لا تقع، بل لأن جدول crisis_trigger_events بلا كاتب.
     النداء مجهول تماماً: بلا هوية ولا نص ولا مصادقة، والجدول نفسه
     لا يحوي عموداً لأي منها. ولا ينتظره أحد: مسار الأمان يُفتح
     فوراً بغض النظر عن الشبكة. */
  const CRISIS_SOURCES = ["phq9_item9", "chat_keyword", "journal_keyword", "manual_button", "screening_band"];
  const openCrisis = (source) => {
    setCrisisOpen(true);
    /* ⚠️ openCrisis تُمرَّر كمعالج مباشر في أكثر من عشرة مواضع
       (`onCrisis={openCrisis}`)، فقد يصلها **حدث React** لا نص.
       تمريره كما هو كان سيحاول JSON.stringify على كائن ذي مراجع
       دائرية. لا يُسقط شيئاً (النداء داخل try في طبقة الشبكة)،
       لكنه يرسل نفاية أو لا يرسل شيئاً — والعدّاد هو كل الغرض.
       القائمة البيضاء تحسم الأمر عند المصدر. */
    sendCrisisSignal(source);
  };
  /* الإشارة المجهولة وحدها (بلا مصادقة ولا هوية ولا نص)؛ يستعملها أيضاً زر الأزمة على شاشة القفل. */
  const sendCrisisSignal = (source) => {
    const src = CRISIS_SOURCES.includes(source) ? source : "manual_button";
    // بلا انتظار وبلا مصادقة: مسار الأمان يُفتح فوراً مهما كانت الشبكة.
    try { api("/api/crisis-signal", { method: "POST", body: { source: src } }).catch(() => {}); } catch {}
  };

  // الرمز لصاحب جلسة محفوظة وحده: بلا رموز دخول لا قفل، فلا يُحجز زائر خلف رمز حسابٍ خرج.
  const [pin, setPin] = useState(() => (loadTokens() ? readPin() : null));
  const [locked, setLocked] = useState(() => Boolean(loadTokens() && readPin()));
  const [remindersOn, setRemindersOn] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  /* هل أجاب الخادم عن الاستحقاق لهذا الحساب؟ "unknown" | "ok" | "failed" — KANAF-ORD-0050.
     subscribed وحدها لا تفرّق بين «ليس مشتركاً» و«لم نعرف بعد»؛ وكانت التجربة المفتوحة تخفي ذلك. */
  const [billingState, setBillingState] = useState("unknown");
  const [subscribeBusy, setSubscribeBusy] = useState(false);
  const [subscription, setSubscription] = useState(null); // { planId, label, price, period, chargeTotal, startedAt }
  const [invoices, setInvoices] = useState([]); // { id, date, plan, amount, status }
  const [showPaywall, setShowPaywall] = useState(false);
  const [checkout, setCheckout] = useState(null); // KANAF-ORD-0038 §1: ردّ create-invoice (mode=embedded) + اسم الباقة
  const [autorenew, setAutorenew] = useState(null); // KANAF-ORD-0038 §5-2: GET /api/billing/autorenew
  const [notifications, setNotifications] = useState([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  // ملاحظة: adminView وشاشاته حُذفت — اللوحة الحقيقية على الخادم.

  /* رسائل «تواصل معنا» تذهب إلى الخادم لا إلى حالة في الذاكرة.
     كانت هنا `useState([])` تجمعها في المتصفح وتُنسى بإغلاق
     الصفحة، بينما شاشة «الرسائل» في اللوحة تقرأ contact_messages
     وتبقى فارغة أبداً. الحالة حُذفت كي لا يوجد مكان ثانٍ «تُحفظ»
     فيه الرسالة فيخفي أن الحفظ الحقيقي لم يقع. */
  const submitContactMessage = async ({ name, email, message }) => {
    const r = await api("/api/contact", { method: "POST", body: { name, email, message } });
    if (r.ok && r.data?.ok) return { ok: true };
    if (r.offline) return { ok: false, message: "ما قدرنا نتصل بالخادم. تأكد من اتصالك وحاول مرة ثانية." };
    if (r.data?.error === "invalid_email") return { ok: false, message: "تأكد من بريدك، نحتاجه عشان نرد عليك." };
    return { ok: false, message: "تعذّر إرسال رسالتك الآن. حاول بعد قليل أو راسلنا على البريد أدناه." };
  };

  const [plans, setPlans] = useState([]);

  // «أدوات تنفس» — CBT tools module state
  const [cbtSessions, setCbtSessions] = useState([]); // cbt_tool_sessions per spec section 15
  const [cbtActiveTool, setCbtActiveTool] = useState(null); // { toolType, sessionId } | null
  const [cbtPendingActions, setCbtPendingActions] = useState([]); // next-actions chosen to add to the weekly plan
  const [weeklyCompassFeedback, setWeeklyCompassFeedback] = useState([]); // { id, insightId, reflection, createdAt }
  const [compassChatHandoff, setCompassChatHandoff] = useState(null); // { extraContext, openingLine } | null
  const [compassNotifiedPeriods, setCompassNotifiedPeriods] = useState([]); // period keys already notified — keeps the "ready" notice to once per week
  const [compassSeenReports, setCompassSeenReports] = useState({}); // { [periodKey]: checkinCount } — detects regeneration from edited source data
  const [compassArchiveOpen, setCompassArchiveOpen] = useState(false);
  const [compassViewingOffset, setCompassViewingOffset] = useState(0); // 0 = current week

  // «رحلات تنفس» state
  const [journeyEnrollments, setJourneyEnrollments] = useState([]);
  const journeyEnrollmentsRef = useRef([]);
  journeyEnrollmentsRef.current = journeyEnrollments;
  const [journeyView, setJourneyView] = useState(null); // { screen: 'detail'|'day', journeyKey, dayNumber? } | null

  // «دفاتر تنفس» state
  const [notebookEntries, setNotebookEntries] = useState([]);
  const [notebookView, setNotebookView] = useState(null); // { screen: 'write'|'ending', templateKey, entryId, questionIndex } | null
  const [notebookSpecialistExcerpts, setNotebookSpecialistExcerpts] = useState([]); // opt-in excerpts for the specialist summary

  // Fires the readiness notification exactly once per qualifying week,
  // the moment enough check-ins exist — never re-fired on every render.
  useEffect(() => {
    const report = getCurrentCompassReport();
    if (report.status !== "ready") return;
    const key = compassPeriodKey({ start: report.periodStart });
    if (compassNotifiedPeriods.includes(key)) return;
    setCompassNotifiedPeriods((k) => [...k, key]);
    addNotification("بوصلة أسبوعك جاهزة", "بوصلة أسبوعك جاهزة؛ خذ دقيقة لتعرف اتجاهك.", "success");
    logCbtEvent("weekly_compass_ready", {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [logs.length]);
  const [cbtAnalyticsEvents, setCbtAnalyticsEvents] = useState([]); // local stand-in for a real analytics service

  // Categorical-only event log — NEVER pass free text, thoughts, feelings
  // text, journal content, or clinical scores here. Only tool type, source,
  // and completion booleans, per spec section 21.
  const logCbtEvent = (name, props = {}) => {
    setCbtAnalyticsEvents((ev) => [...ev, { name, props, ts: Date.now() }]);
  };

  const saveCbtDraft = (toolType, payload, sessionId, source = "manual") => {
    setCbtSessions((sessions) => {
      const existing = sessionId && sessions.find((s) => s.id === sessionId);
      if (existing) {
        logCbtEvent("cbt_tool_step_completed", { toolType, source: existing.source });
        return sessions.map((s) => (s.id === sessionId ? { ...s, payload, updatedAt: Date.now() } : s));
      }
      const newSession = {
        id: `cbt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        toolType, mode: "default", status: "draft", source, sourceEntityId: null,
        schemaVersion: 1, payload,
        distressBefore: null, distressAfter: null, helpfulness: null,
        selectedNextAction: null, linkedWeeklyPlanItemId: null,
        startedAt: Date.now(), updatedAt: Date.now(), completedAt: null,
      };
      logCbtEvent("cbt_tool_started", { toolType, source });
      if (!cbtActiveTool?.sessionId) setCbtActiveTool({ toolType, sessionId: newSession.id });
      return [...sessions, newSession];
    });
  };

  /* إنهاء تمرين — B-06. كان يفك تركيب الأداة في الدفعة نفسها (setCbtActiveTool(null))
     فلا تُرى شاشة الإتمام أبداً. الآن تبقى الأداة «منتهية» وتعرض App شاشة الإتمام بحالة
     الحفظ الفعلية: «اكتمل التمرين» شيء و«انحفظ في حسابك» شيء آخر. وإنهاء مرتين (نقر
     مزدوج) لا يرسل حفظين. */
  const completedCbtRef = useRef(new Set());
  // مغادرة شاشة أدوات تنفس تُنهي عرض شاشة الإتمام؛ العودة إليها تفتح القائمة لا الإتمام السابق
  useEffect(() => {
    if (moreScreen !== "cbt-tools") setCbtActiveTool((t) => (t && t.done ? null : t));
  }, [moreScreen]);
  const completeCbtSession = (toolType, sessionId, { planChoice, nextAction, distressBefore, distressAfter, helpfulness, ...payload }) => {
    if (completedCbtRef.current.has(sessionId)) return Promise.resolve({ ok: true, duplicate: true });
    completedCbtRef.current.add(sessionId);
    setCbtSessions((sessions) =>
      sessions.map((s) =>
        s.id === sessionId
          ? { ...s, status: "completed", payload, distressBefore, distressAfter, helpfulness, selectedNextAction: planChoice === "add" ? nextAction : null, updatedAt: Date.now(), completedAt: Date.now() }
          : s
      )
    );
    logCbtEvent("cbt_tool_completed", { toolType });
    if (helpfulness !== null && helpfulness !== undefined) logCbtEvent("cbt_helpfulness_submitted", { toolType, helpfulness });
    if (planChoice === "add" && nextAction) {
      setCbtPendingActions((actions) => [...actions, { id: `pending-${Date.now()}`, text: nextAction, sourceToolType: toolType, sourceSessionId: sessionId }]);
      logCbtEvent("cbt_next_action_created", { toolType });
    }
    const saving = persist({
      label: `تمرين ${CBT_TOOL_MAP[toolType]?.title || "أدوات تنفس"}`,
      path: "/api/me/cbt-sessions",
      body: { toolId: toolType, status: "completed", payload: { payload, distressBefore, distressAfter, helpfulness, toolType }, clientRef: newClientRef() },
      successNotice: ["تم حفظ تمرين أدوات تنفس", `${CBT_TOOL_MAP[toolType]?.title || "التمرين"} خلص وانحفظ.`],
      onSaved: () => setCbtActiveTool((t) => (t && t.sessionId === sessionId ? { ...t, saveState: "saved" } : t)),
      onFailed: () => setCbtActiveTool((t) => (t && t.sessionId === sessionId ? { ...t, saveState: "failed" } : t)),
    });
    setCbtActiveTool((t) => (t && t.sessionId === sessionId ? { ...t, done: true, saveState: "saving" } : t));
    return saving;
  };

  const exitCbtTool = () => {
    if (cbtActiveTool) logCbtEvent("cbt_tool_saved_as_draft", { toolType: cbtActiveTool.toolType });
    setCbtActiveTool(null);
  };

  // Prior weeks are recomputed on demand from the same `logs`/`cbtSessions`
  // history (rather than requiring separately persisted report rows) —
  // correct and simpler for this prototype's in-memory data.
  const getPriorCompassReports = (n = 4) => {
    const reports = [];
    for (let offset = -1; offset >= -n; offset--) {
      const r = buildCompassReport({ logs, cbtSessions, activePlan, planHistory, priorReports: [], feedbackHistory: weeklyCompassFeedback, weekOffset: offset });
      if (r.status !== "insufficient") reports.push(r);
    }
    return reports;
  };

  const getCurrentCompassReport = () => {
    const priorReports = getPriorCompassReports();
    return buildCompassReport({ logs, cbtSessions, activePlan, planHistory, priorReports, feedbackHistory: weeklyCompassFeedback, weekOffset: 0 });
  };

  // Resuming an existing (already-started) session always bypasses the
  // entitlement check — we never paywall mid-exercise. Only *starting*
  // something new that requires Kanaf+ routes to the paywall.
  const openCbtTool = (toolType, existingSessionId) => {
    if (!existingSessionId) {
      const tier = cbtTier(toolType, CBT_ENTITLEMENTS[toolType] || "free");
      if (tier === "plus" && !cbtHasPlusAccess) { setShowPaywall(true); return; }
    }
    setTab("tools");
    setMoreScreen("cbt-tools");
    setCbtActiveTool({ toolType, sessionId: existingSessionId || null });
  };

  /* ------------------------------------------------------------
     الجرس صار قناة حقيقية.

     كان useState([]) — لا خادم ولا حتى localStorage، فيضيع مع أول
     تحديث للصفحة، ولا يعرف الخادم عنه شيئاً. أي أن «إشعارات»
     لوحة الإدارة ما كان لها أي طريق للوصول إليه أصلاً.

     addNotification يبقى للإشعارات اللحظية داخل الجلسة (تم حفظ
     تمرينك، أنجزت خطوتك...) لأنها لا تستحق صفاً في القاعدة، وتُدمج
     مع صندوق الخادم في نفس القائمة.
     ------------------------------------------------------------ */
  const addNotification = (title, message, kind = "info", id = null) => {
    setNotifications((n) => {
      if (id && n.some((x) => x.id === id)) return n; // avoid duplicate reminders
      return [
        { id: id || `n-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, title, message, kind, date: new Date().toLocaleDateString("ar-SA-u-nu-latn"), read: false, local: true },
        ...n,
      ];
    });
  };

  /* ============================================================
     كتابات المستخدم إلى الخادم — KANAF-ORD-0002 B-04
     كل كتابة تمر بـpersist: «تم الحفظ» لا يظهر إلا بعد رد الخادم، وأثناء
     الانتظار يظهر «جارٍ الحفظ…» في الأعلى. الفشل يُسجل في syncIssues
     (في الذاكرة فقط — لا localStorage ولا طابور دائم لنصوص نفسية) مع سببه،
     وزر «إعادة المحاولة» حين تكون الإعادة آمنة: الطلب يُعاد بنفس جسمه
     ونفس clientRef فلا يتكرر السجل لو كانت الأولى وصلت. ما أدخله المستخدم
     يبقى في حالة الجلسة. الخروج يمسح القائمة، ورد يصل بعد الخروج يُهمل.
     ============================================================ */
  const [syncIssues, setSyncIssues] = useState([]); // { id, label, message, retryable, job }
  const [pendingWrites, setPendingWrites] = useState(0);
  const sessionEpochRef = useRef(0);
  const persist = async (job) => {
    const id = job.id || `w-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const epoch = sessionEpochRef.current;
    setPendingWrites((n) => n + 1);
    let r;
    try { r = await api(job.path, { method: job.method || "POST", body: typeof job.body === "function" ? job.body() : job.body, auth: true }); }
    catch { r = { ok: false, offline: true, status: 0, data: {} }; }
    finally { setPendingWrites((n) => Math.max(0, n - 1)); }
    if (epoch !== sessionEpochRef.current) return { ...r, stale: true };
    if (r.ok || (job.okStatuses || []).includes(r.status)) {
      setSyncIssues((xs) => xs.filter((x) => x.id !== id));
      if (job.onSaved) job.onSaved(r.data);
      if (job.successNotice) addNotification(job.successNotice[0], job.successNotice[1], "success");
      return r;
    }
    console.warn(`[sync] ${job.label} — ${r.timeout ? "timeout" : r.offline ? "offline" : r.status}`, r.data);
    const f = describeWriteFailure(r);
    setSyncIssues((xs) => [...xs.filter((x) => x.id !== id), { id, label: job.label, message: f.message, retryable: f.retryable, job: { ...job, id } }]);
    if (job.onFailed) job.onFailed(r, f);
    return r;
  };
  const retrySyncIssue = (issue) => persist(issue.job);
  const dismissSyncIssue = (id) => setSyncIssues((xs) => xs.filter((x) => x.id !== id));

  /* ============================================================
     الدفاتر مع الخادم — KANAF-ORD-0002 B-02
     كانت الإجابات والإنهاء والتقييم والحذف محلية فقط، وصف الخادم يبقى مسودة
     فارغة. الحفظ الآن عند نقاط الحفظ القائمة في الشاشة (التالي/السابق/حفظ
     والخروج/إنهاء/التقييم/الحذف) لا مع كل حرف. الطلبات لكل دفتر متسلسلة وتنتظر
     معرّف الخادم إن كان الإنشاء لم يرجع بعد. baseUpdatedAt يمنع الكتابة فوق نسخة
     أحدث من تبويب أو جهاز آخر (409) — الإجابات تبقى في الجلسة والتنبيه يشرح.
     ============================================================ */
  const notebookSync = useRef({ chains: {}, base: {}, serverId: {}, waiters: {}, deleted: {}, lastOpen: null, createJobs: {}, pendingSave: {} });
  const notebookEntriesRef = useRef([]);
  notebookEntriesRef.current = notebookEntries;
  const nbResolveServerId = (localId, serverId, updatedAt) => {
    const ns = notebookSync.current;
    ns.serverId[localId] = serverId; ns.serverId[serverId] = serverId;
    if (updatedAt) ns.base[serverId] = updatedAt;
    (ns.waiters[localId] || []).forEach((f) => f(serverId)); delete ns.waiters[localId];
  };
  const nbWaitServerId = (localId) => {
    const ns = notebookSync.current;
    if (ns.serverId[localId]) return Promise.resolve(ns.serverId[localId]);
    return new Promise((res) => { (ns.waiters[localId] = ns.waiters[localId] || []).push(res); });
  };
  const syncNotebook = (localId, label, buildBody) => {
    const ns = notebookSync.current;
    const run = async () => {
      /* إنشاء فشل (أو أُخفي تنبيهه): نقطة الحفظ تعيد محاولته بنفس clientRef بدل انتظار بلا نهاية.
         وإن فشل ثانية يبقى تنبيه الإنشاء ظاهراً، ويُعلَّم الدفتر بأن عنده حفظاً معلّقاً يُرسل
         تلقائياً بعد نجاح الإنشاء (KANAF-ORD-0002 B-02). */
      if (!ns.serverId[localId] && ns.createJobs[localId] && !ns.createJobs[localId].inFlight) {
        const job = ns.createJobs[localId];
        job.inFlight = true;
        const r = await persist(job.job).finally(() => { job.inFlight = false; });
        if (!r.ok) { ns.pendingSave[localId] = { label, buildBody }; return r; }
      }
      const sid = await nbWaitServerId(localId);
      if (ns.deleted[localId]) return { ok: true, skipped: true };
      return persist({
        id: `nb-save-${localId}`, // آخر حفظ لهذا الدفتر يحل محل فشل سابقه
        label, path: `/api/me/notebooks/${sid}`, method: "PATCH",
        body: () => ({ ...buildBody(), baseUpdatedAt: ns.base[sid] || null }),
        onSaved: (d) => { if (d.updated_at) ns.base[sid] = d.updated_at; },
      });
    };
    const next = (ns.chains[localId] || Promise.resolve()).then(run, run);
    ns.chains[localId] = next;
    return next;
  };
  const setJourneyStatusRemote = (journey, enrollment, serverStatus, revertTo, notice) => persist({
    id: `journey-status-${journey.journey_key}`, // آخر تغيير حالة للرحلة يحل محل فشل سابقه
    label: serverStatus === "paused" ? `إيقاف رحلة «${journey.name}»` : serverStatus === "active" ? `استئناف رحلة «${journey.name}»` : `إنهاء رحلة «${journey.name}»`,
    path: `/api/me/journeys/${encodeURIComponent(journey.journey_key)}/status`,
    body: { status: serverStatus },
    successNotice: notice || undefined,
    // نجاح (ومنه إعادة متأخرة من التنبيه بعد أن أُعيدت الحالة محلياً) ← الشاشة تتبع الخادم
    onSaved: () => setJourneyEnrollments((es) => es.map((e) => (e.id === enrollment.id
      ? { ...e, status: { paused: ENROLLMENT_STATUS.PAUSED, active: ENROLLMENT_STATUS.ACTIVE, abandoned: ENROLLMENT_STATUS.STOPPED }[serverStatus] } : e))),
    onFailed: () => {
      setJourneyEnrollments((es) => es.map((e) => (e.id === enrollment.id ? { ...e, status: revertTo, updatedAt: Date.now() } : e)));
      setJourneyView((v) => (v && v.journeyKey === journey.journey_key && v.screen === "day" ? { screen: "detail", journeyKey: journey.journey_key } : v));
    },
  });
  const deleteNotebookRemote = (entry, prevStatus) => {
    const ns = notebookSync.current;
    ns.deleted[entry.id] = true;
    // إنشاء لم يصل الخادم ومعلّق في التنبيهات: لا يُعاد بعد الحذف، ولا شيء على الخادم يُحذف.
    // إنشاء لم يصل وليس قيد الإرسال الآن (فشل، أُخفي تنبيهه أو لا) ← لا شيء على الخادم يُحذف
    if (!ns.serverId[entry.id] && !ns.createJobs[entry.id]?.inFlight) {
      delete ns.createJobs[entry.id]; delete ns.pendingSave[entry.id];
      dismissSyncIssue(`nb-create-${entry.id}`);
      return Promise.resolve({ ok: true });
    }
    const run = async () => {
      const sid = await nbWaitServerId(entry.id);
      return persist({
        id: `nb-del-${entry.id}`, label: "حذف دفتر", path: `/api/me/notebooks/${sid}`, method: "DELETE", okStatuses: [404],
        onFailed: () => { // ما انحذف من الخادم ← يرجع ظاهراً بحالته، لا يختفي كأنه حُذف
          ns.deleted[entry.id] = false;
          setNotebookEntries((es) => es.map((e) => (e.id === entry.id || e.id === sid ? { ...e, status: prevStatus } : e)));
        },
      });
    };
    const next = (ns.chains[entry.id] || Promise.resolve()).then(run, run);
    ns.chains[entry.id] = next;
    return next;
  };

  /* يدمج صندوق الخادم مع الإشعارات اللحظية بلا تكرار: الصف القادم
     من الخادم يحمل معرّفه، واللحظي يحمل local: true. */
  const mergeServerNotifications = (rows) => {
    setNotifications((prev) => {
      const localOnes = prev.filter((n) => n.local);
      const fromServer = rows.map((r) => ({
        id: r.id,
        title: r.title,
        message: r.body,
        kind: r.kind || "info",
        date: new Date(r.created_at).toLocaleDateString("ar-SA-u-nu-latn"),
        read: Boolean(r.read_at),
      }));
      return [...fromServer, ...localOnes];
    });
  };

  /* ============================================================
     الحالة المالية تأتي من الخادم

     كانت شاشتا «الاشتراك» و«الفواتير» تقرآن حالة محلية في المتصفح:
     handleSubscribe كان يكتب اشتراكاً وفاتورة وهميين بلا أي نداء
     خادم، فتظهران "نشط" و"مدفوعة" دون أن يدفع أحد ريالاً. وبعد ربط
     الدفع الحقيقي انقلبت المشكلة: العميل يدفع فعلاً، والخادم يفعّل
     اشتراكه ويصدر فاتورته الضريبية، والتطبيق يقول «ما عندك اشتراك».
     ============================================================ */
  /* التواريخ المالية بالتقويم الميلادي عمداً — بقية التطبيق تعرض
     الهجري (ar-SA الافتراضي)، لكن الفاتورة الضريبية وثيقة قانونية
     تحمل تاريخها الميلادي في الـPDF وفي رمز QR. عرض تاريخ هجري
     بجانب فاتورة تقول غيره يجعل الوثيقة ورقمها يقولان يومين. */
  /* ============================================================
     الملف الشخصي — من الخادم لا من ذاكرة المتصفح.

     هذا هو إصلاح العطب الموصوف في المرحلة 6: «المستخدم يختار
     الفئة العمرية والجنس والصورة ثم يفقدها بعد الخروج والدخول».
     والتشخيص أدقّ من الوصف — **لم يكن هناك مسار حفظ إطلاقاً**،
     فالبيانات لم تُفقد بل لم تُكتب قط.
     ============================================================ */
  const [profile, setProfile] = useState(null);
  const [countries, setCountries] = useState([]);
  const [photoUrl, setPhotoUrl] = useState(null);

  /* قائمة الدول عامة وتُقرأ مرة واحدة عند الإقلاع. */
  useEffect(() => {
    let alive = true;
    api("/api/countries").then((r) => {
      if (alive && r.ok && Array.isArray(r.data.countries)) setCountries(r.data.countries);
    });
    return () => { alive = false; };
  }, []);

  /* ============================================================
     بيانات الدعم المعلنة — بريد الدعم وأوقاته والحسابان ومفتاح
     زر واتساب ورقمه.

     كل هذه كانت مكتوبة في هذا الملف: تغيير بريد دعم كان يحتاج
     بناءً ورفعاً يدوياً إلى cPanel. صارت إعدادات يملكها المالك في
     اللوحة، ويقدّمها الخادم على GET /api/support-info.

     وهذا هو ما يغلق البند 12.22 من دلتا المرحلة 5: أربعة إعدادات
     كانت «جاهزة في الخادم وغير مقروءة في الواجهة».

     بلا مصادقة: بيانات معلنة أصلاً، وتُقرأ قبل تسجيل الدخول.
     ============================================================ */
  const [supportInfo, setSupportInfo] = useState(null);
  useEffect(() => {
    let alive = true;
    api("/api/support-info").then((r) => {
      if (alive && r.ok) setSupportInfo(r.data);
    });
    return () => { alive = false; };
  }, []);

  const refreshPhoto = React.useCallback(async () => {
    const url = await fetchAvatarObjectUrl();
    // تحرير العنوان السابق: كل createObjectURL بلا revoke تسريب ذاكرة
    // يبقى ما بقيت الصفحة مفتوحة.
    setPhotoUrl((prev) => { if (prev) URL.revokeObjectURL(prev); return url; });
  }, []);

  const loadProfile = React.useCallback(async () => {
    if (!loadTokens()) return;
    const r = await api("/api/me/profile", { auth: true });
    if (r.ok && r.data.profile) {
      setProfile(r.data.profile);
      setRemindersOn(Boolean(r.data.profile.remindersOn));
      if (r.data.profile.photo?.exists) refreshPhoto();
    }
  }, [refreshPhoto]);

  useEffect(() => { if (user) loadProfile(); }, [user, loadProfile]);

  /* رسائل الأخطاء بالعربية ومرتبطة بسببها الحقيقي.

     الخادم يردّ رموزاً مصنَّفة (invalid_saudi_phone،
     dial_country_mismatch…)، وترجمتها هنا تجعل المستخدم يعرف ما
     يصلحه بدل «صار خلل، حاول مرة ثانية». */
  const PROFILE_ERRORS = {
    invalid_saudi_phone: "الرقم السعودي تسع خانات ويبدأ بـ5 (مثال: 512345678).",
    invalid_phone_length: "طول الرقم غير صحيح لهذه الدولة.",
    invalid_dial_code: "مفتاح الدولة غير صحيح.",
    dial_country_mismatch: "مفتاح الدولة لا يطابق الدولة المختارة.",
    unsupported_dial_code: "مفتاح الدولة غير مدعوم.",
    phone_incomplete: "أكمل رقم الجوال أو اتركه فارغاً.",
    invalid_country: "اختر دولة من القائمة.",
    invalid_age_range: "اختر فئة عمرية من القائمة.",
    invalid_gender: "اختر الجنس من القائمة.",
    nothing_to_update: "ما فيه شي تغيّر.",
  };

  const saveProfile = async (patch) => {
    const r = await api("/api/me/profile", { method: "PATCH", body: patch, auth: true });
    if (r.ok && r.data.profile) {
      setProfile(r.data.profile);
      return { ok: true };
    }
    if (r.offline) return { ok: false, message: "ما قدرنا نتصل بالخادم. تأكد من اتصالك." };
    return { ok: false, message: PROFILE_ERRORS[r.data?.error] || "تعذّر الحفظ. حاول مرة ثانية." };
  };

  const PHOTO_ERRORS = {
    image_too_large: "الصورة كبيرة. اختر صورة أصغر.",
    image_too_small: "الملف صغير جداً وما يبدو صورة.",
    unsupported_image: "نوع الصورة غير مدعوم. استخدم JPG أو PNG أو WebP.",
    image_dimensions_too_large: "أبعاد الصورة كبيرة جداً.",
    not_an_image: "الملف المختار ليس صورة.",
  };

  const uploadPhoto = async (file) => {
    let blob;
    try {
      blob = await downscaleImage(file);
    } catch (e) {
      return { ok: false, message: PHOTO_ERRORS[e.message] || "تعذّرت قراءة الصورة." };
    }
    const r = await uploadAvatar(blob);
    if (r.ok) {
      await refreshPhoto();
      setProfile((prv) => (prv ? { ...prv, photo: { exists: true, version: r.data?.photo?.version } } : prv));
      return { ok: true };
    }
    if (r.error === "offline") return { ok: false, message: "ما قدرنا نتصل بالخادم." };
    return { ok: false, message: PHOTO_ERRORS[r.error] || "تعذّر رفع الصورة." };
  };

  /* ============================================================
     تذكير التسجيل اليومي — تفضيل حقيقي في القاعدة.

     المنطقة الزمنية تُقرأ من المتصفح وتُرسل صريحة: الخادم يعمل
     بـUTC، وتخزين «20:00» بلا منطقة كان سيرسل التذكير الساعة
     الحادية عشرة ليلاً لمن في الرياض.
     ============================================================ */
  const toggleReminders = async () => {
    const next = !remindersOn;
    setRemindersOn(next);                      // استجابة فورية للمس
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Riyadh";
    const r = await api("/api/me/preferences", {
      method: "PATCH",
      body: next
        /* KANAF-ORD-0001 R15-19: لا نرسل "20:00" من عندنا — كان يطغى دائماً على
           الوقت الافتراضي الذي يضبطه المالك (daily_reminder_time). بلا وقت محفوظ
           يطبّق الخادم الافتراضي عند إنشاء الصف، ومن له وقت يبقى وقته. */
        ? { remindersOn: true, ...(profile?.reminder?.localTime ? { reminderTime: profile.reminder.localTime } : {}), reminderTimezone: tz }
        : { remindersOn: false },
      auth: true,
    });
    if (!r.ok) {
      // الفشل يرجع الزر لمكانه: مفتاح يبقى مرفوعاً بلا حفظ يكذب.
      setRemindersOn(!next);
      addNotification("ما انحفظ التذكير", "تأكد من اتصالك وحاول مرة ثانية.", "warning");
      return;
    }
    setProfile((prv) => (prv ? { ...prv, remindersOn: r.data.reminders_on, reminder: r.data.reminder } : prv));

    /* إذن الإشعار يُطلب **بعد** نجاح الحفظ وعند التفعيل وحده —
       لا عند فتح الشاشة. وطلبه في لحظة لا يفهمها المستخدم أسرع
       طريق إلى رفض دائم يصعب التراجع عنه. */
    if (next) {
      const push = await registerPushDevice({ ask: true });
      /* الرفض ليس فشلاً للتذكير: صندوق الإشعارات داخل التطبيق يعمل
         بلا إذن. والرسالة تقول ذلك بدل أن تُظهر «مفعّل» وتترك
         المستخدم ينتظر إشعاراً لن يصل جهازه. */
      if (!push.ok && push.reason === "denied") {
        addNotification(
          "التذكير مفعّل داخل التطبيق",
          "متصفحك رافض إشعارات الجهاز، فراح يوصلك التذكير في صندوق الإشعارات هنا. تقدر تسمح بها من إعدادات الموقع.",
          "info"
        );
      } else if (!push.ok && (push.reason === "server" || push.reason === "error")) {
        addNotification(
          "التذكير مفعّل داخل التطبيق",
          "ما قدرنا نسجّل جهازك لإشعارات الجهاز الآن، فالتذكير يوصلك في صندوق الإشعارات هنا. أعد تفعيل التذكير لاحقاً لتجربة التسجيل مرة ثانية.",
          "warning"
        );
      }
    }
  };

  /* ============================================================
     الباقات من الخادم.

     بلا مصادقة عمداً: /api/payments/plans عام، والزائر الذي لم
     يسجّل بعد يجب أن يرى الأسعار قبل أن يقرّر. والقائمة تُقرأ عند
     الإقلاع لا عند فتح شاشة الاشتراك، فلا ينتظر من ضغط الزر.
     ============================================================ */
  const loadPlans = React.useCallback(async () => {
    if (STORE_MODE) return; // A1: في وضع المتجر لا تُجلب الباقات ولا أسعارها.
    const r = await api("/api/payments/plans");
    if (r.ok && Array.isArray(r.data.plans)) setPlans(mapServerPlans(r.data.plans));
  }, []);
  useEffect(() => { loadPlans(); }, [loadPlans]);

  const refreshBilling = async () => {
    if (!loadTokens()) return;
    const epoch = sessionEpochRef.current;
    // نوم الخادم لا يُظهر المشترك غيرَ مشترك: إعادة صامتة كطلبي الإقلاع (KANAF-ORD-0050).
    const s = await withFirstLoadRetry(() => api("/api/payments/subscription", { auth: true }));
    if (epoch !== sessionEpochRef.current) return; // خرج صاحب الطلب أثناء الانتظار
    // بعد نجاح سابق لا يُنقَض المعروف بفشل قراءة لاحقة.
    setBillingState((prev) => (s.ok || prev === "ok" ? "ok" : "failed"));
    /* /api/payments/* تحت حدّ الطلبات العام (60 لكل عنوان في ربع ساعة)، وعنوان شبكة الجوال يشترك فيه
       كثيرون. فإن لم يصل الردّ يُقرأ الاستحقاق نفسه من /api/me/summary (المصدر نفسه على الخادم، والحدّ
       فيه لكل مستخدم) — كي لا يُغلق تنفس+ في وجه من دفع. وتفاصيل الباقة تبقى معلنة ناقصة. */
    if (!s.ok) {
      const sum = await api("/api/me/summary", { auth: true });
      if (epoch !== sessionEpochRef.current) return;
      if (sum.ok && typeof sum.data.hasPlusAccess === "boolean") setSubscribed(sum.data.hasPlusAccess);
    }
    if (s.ok) {
      const sub = s.data.subscription;
      const entitled = s.data.entitled === true;
      setSubscribed(entitled);
      setSubscription(
        sub && entitled
          ? {
              planId: sub.planId,
              label: sub.planName || sub.planId,
              price: sub.priceSar,
              chargeTotal: sub.priceSar,
              currency: sub.currency,
              period: sub.billingCycle,
              startedAt: sub.startedAt,
              currentPeriodEnd: sub.currentPeriodEnd,
              renewalDate: sub.renewalDate,
              status: sub.status,
              cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
            }
          : null
      );
    }
    if (STORE_MODE) return; // A9: الاستحقاق أعلاه يبقى؛ الفواتير لا تُجلب.
    const ar = await api("/api/billing/autorenew", { auth: true });
    if (ar.ok) setAutorenew(ar.data);
    const i = await api("/api/payments/invoices", { auth: true });
    if (i.ok) {
      confirmPurchase((i.data.invoices || []).filter((x) => x.status === "paid").map((x) => x.id));
      setInvoices(
        (i.data.invoices || []).map((inv) => ({
          id: inv.id,
          number: inv.invoice_number,
          date: new Date(inv.zatca_issued_at || inv.created_at).toLocaleDateString("ar-SA-u-ca-gregory-nu-latn"),
          plan: inv.plan_name || inv.plan_id,
          amount: Number(inv.amount_sar),
          currency: inv.currency || "SAR",
          status: inv.status === "refunded" ? "مستردة" : "مدفوعة",
          hasPdf: inv.has_pdf === true,
        }))
      );
    }
  };

  // عند الدخول، وعند العودة من صفحة الدفع.
  useEffect(() => {
    if (!user) return;
    refreshBilling();
    // إعادة التوجيه بعد الدفع تحمل ?invoice= أو ?status=paid. الـwebhook
    // هو من يفعّل الاشتراك، وقد يصل بعد المتصفح بثوانٍ — فنعيد السؤال
    // مرة بعد ثلاث ثوانٍ بدل أن نعرض للعميل «ما عندك اشتراك» ونحن
    // نعرف أنه دفع للتو.
    const q = new URLSearchParams(window.location.search);
    /* KANAF-ORD-0038: عودة من 3-D Secure بنتيجة فاشلة — ميسر يضيف status=failed إلى callback_url. */
    if (q.get("status") === "failed") {
      addNotification("ما تمت عملية الدفع", "البنك ما أكمل العملية، وما خُصم منك شي. تقدر تحاول مرة ثانية من صفحة الاشتراك.", "warning", `pay-failed-${q.get("id") || "x"}`);
    }
    if (q.get("status") === "paid" || q.get("invoice") || q.get("id")) {
      const t1 = setTimeout(refreshBilling, 3000);
      const t2 = setTimeout(refreshBilling, 9000);
      return () => { clearTimeout(t1); clearTimeout(t2); };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  /**
     الاشتراك: ينشئ فاتورة حقيقية على الخادم ويفتح نموذج الدفع المضمَّن
     (KANAF-ORD-0038 §1) — البطاقة تذهب من المتصفح إلى ميسر مباشرة.
     **لا يفعّل شيئاً هنا** — التفعيل يقع في الـwebhook وحده، لأن العودة
     من المتصفح ليست دليلاً على أن المال وصل.
     KANAF-ORD-0060: إن لم يكن الدفع بالبطاقة داخل الموقع متاحاً على الخادم تُفتح ورقة بلا حقول، وزرّها
     مسار صفحة ميسر المستضافة (startHostedCheckout).
   */
  const handleSubscribe = async (planId) => {
    // A2: حارس أخير ولو وصلها أحد من مسار لم يُخفَ — لا فاتورة ولا انتقال إلى صفحة الدفع.
    if (STORE_MODE) return;
    if (!user) { setAuthOpen(true); return; }
    setSubscribeBusy(true);
    const r = await api("/api/payments/create-invoice", { method: "POST", body: { planId, mode: "embedded" }, auth: true });
    setSubscribeBusy(false);
    if (r.ok && r.data.mode === "embedded" && r.data.payment) {
      rememberPurchase(r.data.invoiceId, Number(r.data.amounts?.dueTodaySar));
      setCheckout({ ...r.data, planId, planLabel: plans.find((p) => p.id === planId)?.label || planId });
      return;
    }
    if (r.data?.error === "embedded_unavailable") {
      const plan = plans.find((p) => p.id === planId);
      setCheckout({ mode: "hosted", planId, planLabel: plan?.label || planId, amounts: { dueTodaySar: plan ? plan.chargeTotal : 0 } });
      return;
    }
    addNotification(
      "تعذّر بدء الدفع",
      r.offline ? "ما قدرنا نتصل بالخادم. تأكد من اتصالك وحاول مرة ثانية."
                : "صار خلل أثناء تجهيز صفحة الدفع. حاول بعد شوي.",
      "warning"
    );
  };

  /**
     صفحة ميسر المستضافة (لا مفتاح عام، أو Apple Pay) — ينشئ فاتورة حقيقية على الخادم
     ويوجّه لصفحة الدفع المستضافة لدى ميسر (Apple Pay أو بطاقة). **لا يفعّل شيئاً هنا** — التفعيل في الـwebhook وحده.
   */
  const startHostedCheckout = async (planId) => {
    if (STORE_MODE) return;
    setSubscribeBusy(true);
    const r = await api("/api/payments/create-invoice", { method: "POST", body: { planId }, auth: true });
    setSubscribeBusy(false);
    if (r.ok && r.data.checkoutUrl) {
      rememberPurchase(r.data.invoiceId, Number(plans.find((p) => p.id === planId)?.chargeTotal));
      window.location.href = r.data.checkoutUrl;
      return;
    }
    setCheckout(null);
    addNotification(
      "تعذّر بدء الدفع",
      r.offline ? "ما قدرنا نتصل بالخادم. تأكد من اتصالك وحاول مرة ثانية."
                : "صار خلل أثناء تجهيز صفحة الدفع. حاول بعد شوي.",
      "warning"
    );
  };

  const updateUser = (patch) => setUser((u) => ({ ...u, ...patch }));

  // Gate for actual services (logging data, screenings, chat, plans...).
  // Browsing every screen stays free; using a service requires an account,
  // and — if the person withdrew the relevant consent — using it again
  // requires re-enabling that consent from the profile.
  const requireAuth = (consentType) => {
    if (!user) {
      setAuthOpen(true);
      return false;
    }
    if (consentType && user.consents && user.consents[consentType] === false) {
      setProfileOpen(true);
      return false;
    }
    return true;
  };

  const context = [
    logs.length ? `آخر تسجيل يومي: مزاج ${logs.at(-1).mood}/10، نوم ${logs.at(-1).sleep}/10، طاقة ${logs.at(-1).energy}/10.` : "لا يوجد تسجيل يومي بعد.",
    screenings.length ? screenings.map((s) => `${INSTRUMENTS.find((i) => i.k === s.kind)?.t || s.kind}: ${s.total} (${s.band.label})`).join(" | ") : "لا توجد نتائج استبيانات بعد.",
  ].join("\n");

  /* تنفس+ = الاستحقاق المشتق من الخادم (entitled)، لا غير — KANAF-ORD-0050. */
  const cbtHasPlusAccess = subscribed;
  /* يُعلَن «للمشتركين» للزائر، ولمن أجاب الخادم أنه غير مستحق — لا لمشترك لم يصل ردّ استحقاقه بعد. */
  const visibleLoadIssues = billingState === "failed" ? [...loadIssues, "حالة اشتراكك"] : loadIssues;
  const showPlusNotice = !subscribed && (!user || billingState === "ok");

  /* الأيام الباقية على نهاية الاستحقاق — KANAF-ORD-0002 B-05.
     كانت: مدة الباقة − (الآن − startedAt)، و startedAt نص ISO من الخادم فالطرح NaN ولا
     يظهر التذكير أبداً؛ وحتى لو حُوِّل رقماً فالبداية + المدة ليست نهاية الاستحقاق بعد
     تجديد أو تمديد. المصدر الآن current_period_end من مسار الفوترة نفسه.
     العدّ بأيام التقويم في منطقة المستخدم: 2 = تنتهي بعد غد (لا «48 ساعة»).
     غائب أو غير صالح أو منتهٍ ← null فلا تذكير مخترع. */
  const subscriptionDaysLeft = (() => {
    if (!subscription || !subscription.currentPeriodEnd) return null;
    const end = new Date(subscription.currentPeriodEnd);
    if (Number.isNaN(end.getTime()) || end.getTime() <= Date.now()) return null;
    const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    return Math.round((startOfDay(end) - startOfDay(new Date())) / DAY_MS);
  })();

  // Reminder: subscription ending in 2 days.
  // A fixed id prevents the same reminder from being added more than once.
  useEffect(() => {
    if (subscription && subscriptionDaysLeft === 2) {
      // المعرّف من نهاية الفترة: تجديد أو تمديد يغيّرها فيستحق تذكيراً جديداً لاحقاً، والفترة نفسها لا تكرره
      addNotification("باقي يومين على انتهاء اشتراكك", STORE_MODE ? `باقة ${subscription.label} بتنتهي قريباً.` : `باقة ${subscription.label} بتنتهي قريباً — جدّدها عشان ما ينقطع وصولك.`, "warning", `sub-2days-${subscription.currentPeriodEnd}`);
    }
  }, [subscriptionDaysLeft, subscription]);

  /* KANAF-ORD-0061: القسم المفتوح لإحصاءات الزيارات (public/visit.js) — اسم قسم عام لا شاشة بعينها، ولا شيء من لوحة
     «أحتاج مساعدة عاجلة». ولا يُرسل شيء من تطبيقَي المتجر. */
  const visitPage = authOpen ? "auth" : showPaywall || checkout ? "plans" : tab;
  useEffect(() => { if (!STORE_MODE) window.tanfsVisit?.(visitPage, API_BASE); }, [visitPage]);

  /* KANAF-ORD-0062: قياس الإعلانات — يُسأل الزائر مرة، ولا شيء قبل موافقته. لا بكسل مشغَّل في اللوحة ← لا سؤال. */
  const [adsAsk, setAdsAsk] = useState([]);
  useEffect(() => {
    if (STORE_MODE || adsConsent() === false) return;
    adsPlatforms(API_BASE).then((names) => { if (names.length) adsConsent() ? startAds() : setAdsAsk(names); });
  }, []);
  const answerAds = (ok) => { saveAdsConsent(ok); setAdsAsk([]); if (ok) startAds(); };

  const tabs = [
    { id: "home", label: "اليوم", icon: Activity },
    { id: "path", label: "مساري", icon: Milestone },
    { id: "tools", label: "الأدوات", icon: ClipboardList },
    { id: "chat", label: "سند", icon: MessageCircle },
    { id: "account", label: "حسابي", icon: User },
  ];

  /* تنظيف حالة الجلسة في المتصفح. (كان مكتوباً هنا «لا خادم حقيقي
     في هذا العرض» — لم يعد صحيحاً: معظم هذه الحقول تُقرأ من الخادم
     عند الدخول.) والتنظيف ما زال لازماً وليس زائداً: بلا تصفير،
     يرث حسابٌ جديد على نفس المتصفح ما بقي من حالة سابقه على
     الشاشة قبل أن تصل بيانات الخادم. */
  const resetSessionData = () => {
    sessionEpochRef.current += 1; setSyncIssues([]); setPendingWrites(0); setLoadIssues([]);
    notebookSync.current = { chains: {}, base: {}, serverId: {}, waiters: {}, deleted: {}, lastOpen: null, createJobs: {}, pendingSave: {} };
    // ملف الحساب السابق وصورته لا يرثهما حساب يدخل بعده على نفس المتصفح (B-01).
    setProfile(null); setPhotoUrl((prev) => { if (prev) URL.revokeObjectURL(prev); return null; });
    setLogs([]); setScreenings([]); setGratitude([]); setPin(null); clearPin(); setLocked(false); setActivePlan(null); setPlanHistory([]);
    setStepCompletions([]); setSupportCircle([]); setSafetyPlan(null); setSafetyPlanVersion(null); setSessionTasks([]); setSessionTopics([]); setNextSessionDate(null);
    setSubscribed(false); setSubscription(null); setInvoices([]); setAutorenew(null); setCheckout(null); setBillingState("unknown"); setNotifications([]);
    setCbtSessions([]); setCbtActiveTool(null); setCbtPendingActions([]); setWeeklyCompassFeedback([]); setCompassNotifiedPeriods([]); setCompassSeenReports({});
    setJourneyEnrollments([]); setJourneyView(null);
    setNotebookEntries([]); setNotebookView(null); setNotebookSpecialistExcerpts([]);
    // Previously missing — compassChatHandoff carries a text summary
    // derived from the user's own data into سند's next opening message;
    // if left set, it could surface to whoever uses this browser next.
    setCompassChatHandoff(null); setCompassArchiveOpen(false); setCompassViewingOffset(0);
    setCbtAnalyticsEvents([]); setRemindersOn(false);
    setTab("home"); setMoreScreen(null);
  };

  /* طلب حذف الحساب عبر الخادم — KANAF-ORD-0001 R15-02.
     كان يمسح المتصفح وحده. الآن لا يُمسح شيء محلياً قبل أن يؤكد الخادم
     أن الحساب أُقفل وأُلغيت جلساته؛ وعند الفشل يبقى كل شيء كما هو. */
  const deleteAccount = async (password) => {
    const r = await api("/api/me/account/delete", { method: "POST", body: { password, confirm: "DELETE" }, auth: true });
    if (!r.ok) return { ok: false, offline: r.offline, error: r.data?.error };
    // الخادم حذف اشتراكات Push؛ يبقى إلغاؤه في المتصفح نفسه (X04).
    try { const reg = await navigator.serviceWorker?.getRegistration("/push/"); const sub = reg && (await reg.pushManager.getSubscription()); if (sub) await sub.unsubscribe(); } catch {}
    clearTokens();
    resetSessionData();
    setUser(null);
    return { ok: true };
  };

  /* تنزيل نسخة من بياناتي — KANAF-ORD-0001 R15-03. الملف يُبنى في الخادم
     ويُنزَّل مباشرة؛ لا يُحفظ في localStorage ولا في أي تخزين للتطبيق. */
  const exportMyData = async (password) => {
    const res = await authedFetch("/api/me/export", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }),
    });
    if (!res) return { ok: false, offline: true };
    if (!res.ok) { let e = {}; try { e = await res.json(); } catch {} return { ok: false, error: e.error }; }
    const blob = await res.blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `tanfs-my-data-${localDateKey()}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    return { ok: true };
  };

  /* إنهاء الاشتراك بنهاية المدة وإعادة تفعيله — KANAF-ORD-0001 R15-10.
     المساران قائمان في الخادم منذ المرحلة 3 بلا زر. لا إلغاء فوري من
     التطبيق: يُفقد المدة المدفوعة بلا استرداد. */
  const cancelSubscription = async () => {
    const r = await api("/api/payments/subscription/cancel", { method: "POST", body: { atPeriodEnd: true }, auth: true });
    if (r.ok) await refreshBilling();
    return { ok: r.ok, offline: r.offline, error: r.data?.error };
  };
  const reactivateSubscription = async () => {
    const r = await api("/api/payments/subscription/reactivate", { method: "POST", body: {}, auth: true });
    if (r.ok) await refreshBilling();
    return { ok: r.ok, offline: r.offline, error: r.data?.error };
  };
  /* KANAF-ORD-0038 §5-2: إيقاف التجديد التلقائي (يسحب الموافقة، والاشتراك باقٍ) والعودة إليه
     (موافقة جديدة بالنصّ والمبلغ المعروضين — الخادم يرفض إن تغيّرا قبل الضغط). */
  const stopAutorenew = async () => {
    const r = await api("/api/billing/autorenew/cancel", { method: "POST", body: {}, auth: true });
    if (r.ok) await refreshBilling();
    return { ok: r.ok, offline: r.offline, error: r.data?.error };
  };
  const startAutorenew = async () => {
    const offer = autorenew && autorenew.offer;
    if (!offer) return { ok: false };
    const r = await api("/api/billing/autorenew/consent", { method: "POST", body: { consentVersion: offer.consentVersion, amountSar: offer.amountSar }, auth: true });
    await refreshBilling();
    return { ok: r.ok, offline: r.offline, error: r.data?.error };
  };

  /* خطة الأمان ودائرة الدعم عبر الخادم — KANAF-ORD-0001 R15-01.
     لا نسخة في localStorage عمداً: نص خاص على جهاز قد يكون مشتركاً.
     تبقى في ذاكرة الجلسة الحالية (فتعمل لوحة الأزمة لو انقطعت الشبكة
     بعد التحميل)، وتُمسح عند الخروج وتبديل الحساب. */
  const saveSafetyPlanRemote = async (p) => {
    const r = await api("/api/me/safety-plan", {
      method: "PUT", auth: true,
      body: { warningSigns: p.warningSigns, copingStrategies: p.copingStrategies, safePlace: p.safePlace, baseVersion: safetyPlanVersion },
    });
    if (r.ok && r.data.plan) {
      setSafetyPlan({ warningSigns: r.data.plan.warningSigns, copingStrategies: r.data.plan.copingStrategies, safePlace: r.data.plan.safePlace });
      setSafetyPlanVersion(r.data.plan.version);
      return { ok: true };
    }
    return { ok: false, offline: r.offline, conflict: r.status === 409, error: r.data?.error };
  };
  const addSupportContactRemote = async (c) => {
    const r = await api("/api/me/support-contacts", { method: "POST", body: c, auth: true });
    if (r.ok && r.data.contact) { setSupportCircle((x) => [...x, r.data.contact]); return { ok: true }; }
    return { ok: false, offline: r.offline, error: r.data?.error };
  };
  const deleteSupportContactRemote = async (id) => {
    const r = await api(`/api/me/support-contacts/${encodeURIComponent(id)}`, { method: "DELETE", auth: true });
    if (r.ok || r.status === 404) { setSupportCircle((x) => x.filter((c) => c.id !== id)); return { ok: true }; }
    return { ok: false, offline: r.offline, error: r.data?.error };
  };

  /* الخروج يلغي رمز التجديد على الخادم، لا يمسحه من المتصفح فقط.
     رمز محذوف محلياً يبقى صالحاً ثلاثين يوماً عند الخادم — فالخروج
     بدون هذا النداء إخفاء لا إلغاء. */
  const logout = async () => {
    await unregisterPushDevice();
    const t = loadTokens();
    clearTokens();
    resetSessionData();
    setUser(null);
    if (t && t.refreshToken) {
      await api("/api/auth/logout", { method: "POST", body: { refreshToken: t.refreshToken } });
    }
  };

  const markStepDone = () => {
    const today = new Date().toLocaleDateString("ar-SA-u-nu-latn");
    setStepCompletions((c) => {
      if (c.includes(today)) return c;
      addNotification("أنجزت خطوتك اليوم ✓", "أحسنت! استمر على نفس الوتيرة.", "success");
      return [...c, today];
    });
  };

  const renderMore = () => {
    switch (moreScreen) {
      case "cbt-tools": {
        if (cbtActiveTool?.done) {
          return (
            <CbtDoneScreen
              title={CBT_TOOL_MAP[cbtActiveTool.toolType]?.title || "التمرين"}
              saveState={cbtActiveTool.saveState}
              onBack={() => setCbtActiveTool(null)}
            />
          );
        }
        if (cbtActiveTool) {
          const activeSession = cbtSessions.find((s) => s.id === cbtActiveTool.sessionId);
          const commonProps = {
            initialDraft: activeSession?.payload,
            onSaveDraft: (payload) => saveCbtDraft(cbtActiveTool.toolType, payload, cbtActiveTool.sessionId),
            onComplete: (result) => completeCbtSession(cbtActiveTool.toolType, cbtActiveTool.sessionId, result),
            onExit: exitCbtTool,
            onCrisis: openCrisis,
          };
          if (cbtActiveTool.toolType === "understand_cycle") return <UnderstandCycleTool {...commonProps} />;
          if (cbtActiveTool.toolType === "check_thought") return <CheckThoughtTool {...commonProps} hasPlusAccess={cbtHasPlusAccess} onRequirePlus={() => setShowPaywall(true)} />;
          if (cbtActiveTool.toolType === "activate_day") return <ActivateDayTool {...commonProps} onSetReminder={({ activity, time }) => addNotification("تذكير مجدول", `${activity} — ${time}`, "info")} />;
          if (cbtActiveTool.toolType === "solve_problem") return <SolveProblemTool {...commonProps} onOpenBreathing={() => setMoreScreen("breathe")} />;
        }
        return (
          <CBTHubScreen
            sessions={cbtSessions}
            onOpenTool={(toolType, existingSessionId) => openCbtTool(toolType, existingSessionId)}
            onOpenBreathing={() => setMoreScreen("breathe")}
            onCrisis={openCrisis}
            requireAuth={requireAuth}
            onView={() => logCbtEvent("cbt_hub_viewed", {})}
          />
        );
      }
      case "weekly-compass": {
        if (compassArchiveOpen) {
          const priorReadyReports = getPriorCompassReports(12).map((r, i, arr) => ({ ...r, weekOffset: -(i + 1) }));
          return (
            <CompassArchiveScreen
              reports={priorReadyReports}
              onSelectWeek={(offset) => { setCompassViewingOffset(offset); setCompassArchiveOpen(false); }}
              onBack={() => setCompassArchiveOpen(false)}
            />
          );
        }
        const rawReport = buildCompassReport({ logs, cbtSessions, activePlan, planHistory, priorReports: getPriorCompassReports(), feedbackHistory: weeklyCompassFeedback, weekOffset: compassViewingOffset });
        const currentReport = applyCompassEntitlements(rawReport, cbtHasPlusAccess);
        const periodKey = compassPeriodKey({ start: currentReport?.periodStart });
        const existingFeedback = weeklyCompassFeedback.find((f) => f.periodKey === periodKey && f.insightId === currentReport?.reportPayload?.topOverall?.insightId);
        const previouslySeenCount = compassSeenReports[periodKey];
        const wasRegenerated = currentReport?.status === "ready" && previouslySeenCount !== undefined && previouslySeenCount !== currentReport.checkinCount;
        return (
          <WeeklyCompassScreen
            report={currentReport}
            onGoToTracking={() => setTab("home")}
            onCrisis={openCrisis}
            isCurrentWeekPreview={compassViewingOffset === 0 && Date.now() < (currentReport?.periodEnd ?? 0)}
            isHistorical={compassViewingOffset !== 0}
            onBackFromHistorical={() => setCompassViewingOffset(0)}
            onOpenArchive={() => setCompassArchiveOpen(true)}
            wasRegenerated={wasRegenerated}
            onOpen={() => {
              logCbtEvent("weekly_compass_opened", { dataCompleteness: currentReport?.dataCompleteness || "insufficient" });
              if (currentReport?.status !== "ready") logCbtEvent("weekly_compass_progress_viewed", {});
              if (currentReport?.status === "ready") {
                if (wasRegenerated) logCbtEvent("weekly_compass_regenerated", {});
                if (previouslySeenCount !== currentReport.checkinCount) {
                  setCompassSeenReports((s) => ({ ...s, [periodKey]: currentReport.checkinCount }));
                }
              }
              (currentReport?.reportPayload ? Object.entries(currentReport.reportPayload.eligibleCards || {}) : [])
                .filter(([, visible]) => visible)
                .forEach(([cardName]) => logCbtEvent("weekly_compass_card_viewed", { cardName }));
            }}
            feedbackForReport={existingFeedback}
            onSubmitFeedback={(insightId, reflection) => {
              setWeeklyCompassFeedback((f) => [...f, { id: `cf-${Date.now()}`, periodKey, insightId, reflection, createdAt: Date.now() }]);
              logCbtEvent("weekly_compass_reflection_submitted", { reflection });
            }}
            onAddNextStepToPlan={({ text, confidence }) => {
              logCbtEvent("weekly_compass_next_step_selected", {});
              setCbtPendingActions((actions) => [...actions, {
                id: `pending-${Date.now()}`, text, sourceToolType: "weekly_compass",
                sourceSessionId: periodKey, insightId: currentReport?.reportPayload?.topOverall?.insightId || null,
                confidence, createdAt: Date.now(),
              }]);
              addNotification("أُضيفت خطوة بوصلتك لخطتك", "لما تولّد خطة جديدة، هذي الخطوة بتنضاف لها.", "success");
              logCbtEvent("weekly_compass_linked_to_plan", {});
              logCbtEvent("weekly_compass_completed", {});
            }}
            hasPlusAccess={cbtHasPlusAccess}
            onRequirePlus={() => { logCbtEvent("weekly_compass_paywall_viewed", {}); setShowPaywall(true); }}
            onDiscussWithSand={() => {
              logCbtEvent("weekly_compass_sand_discussion_started", {});
              logCbtEvent("weekly_compass_completed", {});
              setCompassChatHandoff({
                extraContext: buildCompassSandContext(currentReport),
                openingLine: "هذه البوصلة مبنية على ما سجلته، وأنت الأقدر على معرفة ما إذا كانت تعكس تجربتك. أي جزء لفت انتباهك؟",
              });
              setTab("chat");
            }}
          />
        );
      }
      case "journeys": {
        const activeSafetySuspensions = []; // no journey has ever been suspended in this session

        if (journeyView?.screen === "intake") {
          const journey = JOURNEY_MAP[journeyView.journeyKey];
          if (!journey) { setJourneyView(null); return null; }
          return (
            <JourneyIntakeScreen
              journey={journey}
              onCrisis={openCrisis}
              onCancel={() => setJourneyView({ screen: "detail", journeyKey: journey.journey_key })}
              onSubmit={({ personalGoal, functionalScore, desiredChange }) => {
                const newEnrollment = createEnrollment(journey, { personalGoal, startFunctionalScore: functionalScore, desiredChange });
                setJourneyEnrollments((es) => [...es, newEnrollment]);
                /* التسجيل يُحفظ على الخادم فوراً، ومعه حالة العميل
                   (الهدف الشخصي والدرجة الابتدائية) التي لا تُشتق من
                   أعمدة التقدّم. والخادم يعيد فحص النشر والاستحقاق
                   بنفسه — canEnrollInJourney أعلاه بوابة واجهة فقط. */
                persist({
                  label: `بدء رحلة «${journey.name}»`,
                  path: "/api/me/journeys",
                  /* الجسم يُبنى عند كل محاولة: إعادة متأخرة من التنبيه ترسل آخر حالة للرحلة
                     (مسودات أُضيفت بعد الفشل) لا لقطة البدء فتدهسها. */
                  body: () => ({
                    journeyKey: journey.journey_key,
                    journeyType: journey.is_context_overlay ? "overlay" : journey.type || "primary",
                    totalDays: journey.duration_days,
                    contentVersion: journey.content_version,
                    clientState: journeyEnrollmentsRef.current.find((e) => e.id === newEnrollment.id) || newEnrollment,
                  }),
                  /* رفض نهائي (استحقاق/نشر/تحقق): التسجيل المحلي يُلغى ولا تبقى رحلة
                     «جارية» على الشاشة لا وجود لها في الخادم. الفشل القابل للإعادة يبقيها. */
                  onFailed: (_r, f) => {
                    if (f.retryable) return;
                    setJourneyEnrollments((es) => es.filter((e) => e.id !== newEnrollment.id));
                    setJourneyView((v) => (v && v.journeyKey === journey.journey_key ? { screen: "detail", journeyKey: journey.journey_key } : v));
                  },
                });
                logCbtEvent("journey_started", { journeyKey: journey.journey_key, tier: journey.subscription_tier });
                setJourneyView({ screen: "day", journeyKey: journey.journey_key, dayNumber: 1 });
              }}
            />
          );
        }

        if (journeyView?.screen === "outro") {
          const journey = JOURNEY_MAP[journeyView.journeyKey];
          const enrollment = journeyEnrollments.find((e) => e.journeyKey === journeyView.journeyKey && e.status === ENROLLMENT_STATUS.COMPLETED);
          if (!journey || !enrollment) { setJourneyView(null); return null; }
          return (
            <JourneyOutroScreen
              journey={journey}
              enrollment={enrollment}
              onCrisis={openCrisis}
              onFinish={({ functionalScore, helpfulness, mostHelpful, planChoice, nextStepText }) => {
                setJourneyEnrollments((es) => es.map((e) => (e.id === enrollment.id ? { ...e, endFunctionalScore: functionalScore, outroHelpfulness: helpfulness, outroMostHelpful: mostHelpful } : e)));
                if (planChoice === "add" && nextStepText.trim()) {
                  setCbtPendingActions((actions) => [...actions, {
                    id: `pending-${Date.now()}`, text: nextStepText.trim(), sourceToolType: "journey",
                    sourceSessionId: enrollment.id, confidence: null, createdAt: Date.now(),
                  }]);
                  addNotification("أُضيفت خطوة رحلتك لخطتك", "لما تولّد خطة جديدة، هذي الخطوة بتنضاف لها.", "success");
                }
                logCbtEvent("journey_completed", { journeyKey: journey.journey_key, helpfulness });
                setJourneyView({ screen: "detail", journeyKey: journey.journey_key });
              }}
            />
          );
        }

        if (journeyView?.screen === "day") {
          const journey = JOURNEY_MAP[journeyView.journeyKey];
          const enrollment = journeyEnrollments.find((e) => e.journeyKey === journeyView.journeyKey && [ENROLLMENT_STATUS.ACTIVE, ENROLLMENT_STATUS.PAUSED].includes(e.status));
          if (!journey || !enrollment) { setJourneyView(null); return null; }
          return (
            <JourneyDayScreen
              journey={journey}
              enrollment={enrollment}
              dayNumber={journeyView.dayNumber}
              onCrisis={openCrisis}
              onOpenCbtTool={(toolId) => openCbtTool(toolId, null)}
              onSaveDraft={(payload) => {
                setJourneyEnrollments((es) => {
                  const next = es.map((e) => (e.id === enrollment.id ? saveDayDraft(e, journeyView.dayNumber, payload) : e));
                  const updated = next.find((e) => e.id === enrollment.id);
                  if (updated) {
                    persist({
                      id: `journey-state-${updated.journeyKey}`, // آخر مسودة تحل محل سابقتها في قائمة الفشل
                      label: "مسودة يوم الرحلة",
                      path: `/api/me/journeys/${encodeURIComponent(updated.journeyKey)}/state`,
                      method: "PUT", body: { clientState: updated },
                    });
                  }
                  return next;
                });
              }}
              onExit={() => setJourneyView({ screen: "detail", journeyKey: journeyView.journeyKey })}
              onCompleteDay={(dayNumber, checkOutResult) => {
                const willCompleteJourney = enrollment.dayStates
                  .filter((d) => d.dayNumber !== dayNumber)
                  .every((d) => d.status === DAY_STATUS.COMPLETED);
                setJourneyEnrollments((es) => es.map((e) => (e.id === enrollment.id ? completeDayUnit(e, dayNumber, checkOutResult) : e)));
                // الخادم يحسب اكتمال الرحلة من صفوف الأيام لا من
                // ادّعاء العميل — فلا يمكن "إنهاء" رحلة بنداء واحد.
                persist({
                  label: `إكمال اليوم ${dayNumber} من «${journey.name}»`,
                  path: `/api/me/journeys/${encodeURIComponent(journey.journey_key)}/days/${dayNumber}/complete`,
                });
                logCbtEvent("journey_day_completed", { journeyKey: journey.journey_key, dayNumber });
                if (willCompleteJourney) {
                  setJourneyView({ screen: "outro", journeyKey: journeyView.journeyKey });
                } else {
                  addNotification("خلّصت خطوة اليوم", `اليوم ${dayNumber} من "${journey.name}" — رجعلك بكرة لليوم الجاي.`, "success");
                  setJourneyView({ screen: "detail", journeyKey: journeyView.journeyKey });
                }
              }}
            />
          );
        }

        if (journeyView?.screen === "day_summary") {
          const journey = JOURNEY_MAP[journeyView.journeyKey];
          const enrollment = journeyEnrollments.find((e) => e.journeyKey === journeyView.journeyKey && [ENROLLMENT_STATUS.ACTIVE, ENROLLMENT_STATUS.PAUSED, ENROLLMENT_STATUS.COMPLETED].includes(e.status));
          if (!journey || !enrollment) { setJourneyView(null); return null; }
          return (
            <JourneyDaySummaryScreen
              journey={journey}
              enrollment={enrollment}
              dayNumber={journeyView.dayNumber}
              onBack={() => setJourneyView({ screen: "detail", journeyKey: journeyView.journeyKey })}
              onCrisis={openCrisis}
            />
          );
        }
        if (journeyView?.screen === "detail") {
          const journey = JOURNEY_MAP[journeyView.journeyKey];
          if (!journey) { setJourneyView(null); return null; }
          const enrollment = journeyEnrollments.find((e) => e.journeyKey === journeyView.journeyKey && [ENROLLMENT_STATUS.ACTIVE, ENROLLMENT_STATUS.PAUSED].includes(e.status));
          const preflightResult = canEnrollInJourney({ journey, enrollments: journeyEnrollments, hasPlusAccess: cbtHasPlusAccess, safetySuspendedJourneyKeys: activeSafetySuspensions });
          // Pacing gate: only blocks a *fresh* day that hasn't been
          // started yet. Resuming a day already in progress (has a
          // draft) always works — the pacing window was already
          // satisfied when that day was first opened.
          let dayLocked = false;
          let nextAvailableAt = null;
          if (enrollment) {
            const currentDayNum = getCurrentDayNumber(enrollment);
            const dayState = enrollment.dayStates.find((d) => d.dayNumber === currentDayNum);
            if (dayState?.status === DAY_STATUS.NOT_STARTED && !isNextDayAvailable(enrollment, journey)) {
              dayLocked = true;
              nextAvailableAt = getNextAvailableAt(enrollment);
            }
          }
          return (
            <JourneyDetailScreen
              journey={journey}
              existingEnrollment={enrollment}
              onBack={() => setJourneyView(null)}
              onCrisis={openCrisis}
              preflightResult={enrollment ? { allowed: true, reasons: [] }
                : journeyEnrollments.some((e) => e.journeyKey === journey.journey_key && e.status === ENROLLMENT_STATUS.STOPPED)
                  ? { allowed: false, reasons: ["أنهيت هذه الرحلة سابقاً. البدء فيها من جديد غير متاح حالياً — تقدر تختار رحلة ثانية."] }
                  : preflightResult}
              onRequirePlus={!enrollment && !STORE_MODE && !cbtHasPlusAccess && journeyTier(journey) === "plus" ? () => setShowPaywall(true) : undefined}
              dayLocked={dayLocked}
              nextAvailableAt={nextAvailableAt}
              onViewDaySummary={(dayNumber) => setJourneyView({ screen: "day_summary", journeyKey: journey.journey_key, dayNumber })}
              /* الإيقاف والاستئناف والإنهاء عبر الخادم — KANAF-ORD-0002 B-03. كانت محلية
                 فتعود الرحلة «نشطة» بعد أي تحديث صفحة. التغيير يظهر فوراً، ورسالة النجاح
                 بعد رد الخادم فقط؛ والفشل يعيد الحالة السابقة ويشرح في التنبيه (المسودات لا تُمس). */
              onPause={() => {
                setJourneyEnrollments((es) => es.map((e) => {
                  if (e.id !== enrollment.id) return e;
                  const t = transitionEnrollment(e, ENROLLMENT_STATUS.PAUSED);
                  return t.ok ? t.enrollment : e;
                }));
                setJourneyStatusRemote(journey, enrollment, "paused", ENROLLMENT_STATUS.ACTIVE,
                  ["أوقفت رحلتك مؤقتاً", `"${journey.name}" موقوفة — ترجع لها أي وقت من نفس مكانك.`]);
              }}
              onStop={() => {
                const prev = enrollment.status;
                setJourneyEnrollments((es) => es.map((e) => {
                  if (e.id !== enrollment.id) return e;
                  const t = transitionEnrollment(e, ENROLLMENT_STATUS.STOPPED);
                  return t.ok ? t.enrollment : e;
                }));
                setJourneyStatusRemote(journey, enrollment, "abandoned", prev, ["أنهيت الرحلة", `"${journey.name}" انتهت.`]);
                setJourneyView(null);
              }}
              onStart={() => {
                if (enrollment) {
                  if (dayLocked) return; // guarded again here — never bypass pacing via a stray click
                  if (enrollment.status === ENROLLMENT_STATUS.PAUSED) {
                    setJourneyEnrollments((es) => es.map((e) => {
                      if (e.id !== enrollment.id) return e;
                      const t = transitionEnrollment(e, ENROLLMENT_STATUS.ACTIVE);
                      return t.ok ? t.enrollment : e;
                    }));
                    setJourneyStatusRemote(journey, enrollment, "active", ENROLLMENT_STATUS.PAUSED, null);
                  }
                  const currentDayNum = getCurrentDayNumber(enrollment);
                  setJourneyView({ screen: "day", journeyKey: journey.journey_key, dayNumber: currentDayNum });
                  return;
                }
                if (!requireAuth || requireAuth("tracking")) {
                  setJourneyView({ screen: "intake", journeyKey: journey.journey_key });
                }
              }}
            />
          );
        }

        return (
          <JourneysHubScreen
            journeys={JOURNEYS}
            enrollments={journeyEnrollments}
            onCrisis={openCrisis}
            requireAuth={requireAuth}
            onOpenJourney={(j) => setJourneyView({ screen: "detail", journeyKey: j.journey_key })}
            onOpenActive={(e) => setJourneyView({ screen: "detail", journeyKey: e.journeyKey })}
            suggestion={suggestJourneyFromCompass(getCurrentCompassReport())}
          />
        );
      }
      case "notebooks": {
        if (notebookView?.screen === "write") {
          const template = NOTEBOOK_TEMPLATE_MAP[notebookView.templateKey];
          const entry = notebookEntries.find((e) => e.id === notebookView.entryId);
          if (!template || !entry) { setNotebookView(null); return null; }
          return (
            <NotebookQuestionScreen
              template={template}
              entry={entry}
              questionIndex={notebookView.questionIndex}
              onCrisis={openCrisis}
              onSaveAnswer={(key, value) => {
                setNotebookEntries((es) => es.map((e) => (e.id === entry.id ? saveNotebookAnswer(e, key, value, key) : e)));
              }}
              onNext={() => {
                syncNotebook(entry.id, `إجابات دفتر «${template.name}»`, () => ({ answers: entry.answers, lastPromptKey: entry.lastPromptKey }));
                setNotebookView({ ...notebookView, questionIndex: notebookView.questionIndex + 1 });
              }}
              onBack={() => {
                syncNotebook(entry.id, `إجابات دفتر «${template.name}»`, () => ({ answers: entry.answers, lastPromptKey: entry.lastPromptKey }));
                setNotebookView({ ...notebookView, questionIndex: Math.max(0, notebookView.questionIndex - 1) });
              }}
              onExit={() => {
                syncNotebook(entry.id, `إجابات دفتر «${template.name}»`, () => ({ answers: entry.answers, lastPromptKey: entry.lastPromptKey }));
                setNotebookView(null);
              }}
              onFinish={() => {
                const done = completeNotebookEntry(entry);
                setNotebookEntries((es) => es.map((e) => (e.id === entry.id ? completeNotebookEntry(e) : e)));
                syncNotebook(entry.id, `إنهاء دفتر «${template.name}»`, () => ({ answers: done.answers, lastPromptKey: done.lastPromptKey, status: "completed" }));
                setNotebookView({ screen: "ending", templateKey: template.template_key, entryId: entry.id });
              }}
            />
          );
        }
        if (notebookView?.screen === "ending") {
          const template = NOTEBOOK_TEMPLATE_MAP[notebookView.templateKey];
          const entry = notebookEntries.find((e) => e.id === notebookView.entryId);
          if (!template || !entry) { setNotebookView(null); return null; }
          const pickAnswers = (keys) => keys.map((k) => {
            const q = template.questions.find((qq) => qq.key === k);
            const v = entry.answers[k];
            const text = q.type === "feelings_list" ? v.map((f) => f.name).join("، ")
              : q.type === "dynamic_list" ? v.join("، ")
              : q.type === "intensity_scale" ? `${v}/10`
              : typeof v === "string" && v.startsWith("__other__:") ? v.slice("__other__:".length)
              : v;
            return { prompt: q.prompt, text };
          });
          return (
            <NotebookEndingScreen
              template={template}
              entry={entry}
              onCrisis={openCrisis}
              hasPlusAccess={cbtHasPlusAccess}
              onRequirePlus={() => setShowPaywall(true)}
              onSaveOnly={(helpfulness) => {
                setNotebookEntries((es) => es.map((e) => (e.id === entry.id ? { ...e, helpfulness } : e)));
                if (helpfulness !== null && helpfulness !== undefined) syncNotebook(entry.id, `تقييم دفتر «${template.name}»`, () => ({ helpfulness }));
                logCbtEvent("notebook_completed", { templateKey: template.template_key });
                setNotebookView(null);
              }}
              onDiscussSand={(keys) => {
                const picked = pickAnswers(keys);
                const extraContext = `[ملخص دفتر "${template.name}" — الأجزاء اللي اختارها المستخدم فقط]\n${picked.map((p) => `${p.prompt}: ${p.text}`).join("\n")}`;
                logCbtEvent("notebook_discussed_with_sand", { templateKey: template.template_key });
                setCompassChatHandoff({ extraContext, openingLine: `قرأت الجزء اللي شاركته من دفتر "${template.name}". أي جزء تحب نتكلم فيه أكثر؟` });
                setNotebookView(null);
                setTab("chat");
              }}
              onUseInTool={(toolId, keys) => {
                const picked = pickAnswers(keys);
                const seedText = picked.map((p) => p.text).join(" — ");
                logCbtEvent("notebook_used_in_tool", { templateKey: template.template_key, toolId });
                saveCbtDraft(toolId, { step: toolId === "understand_cycle" ? 2 : 1, thought: seedText, situation: seedText, problem: seedText }, null, "notebook");
                setNotebookView(null);
                setTab("tools");
                setMoreScreen("cbt-tools");
              }}
              onExtractStep={(text) => {
                setCbtPendingActions((actions) => [...actions, { id: `pending-${Date.now()}`, text, sourceToolType: "notebook", sourceSessionId: entry.id, confidence: null, createdAt: Date.now() }]);
                addNotification("أُضيفت خطوة دفترك لخطتك", "لما تولّد خطة جديدة، هذي الخطوة بتنضاف لها.", "success");
                logCbtEvent("notebook_extracted_step", { templateKey: template.template_key });
                setNotebookView(null);
              }}
              onAddToSpecialist={(keys) => {
                const picked = pickAnswers(keys);
                setNotebookSpecialistExcerpts((ex) => [...ex, { id: `nbex-${Date.now()}`, templateName: template.name, entryId: entry.id, sourceEntryRevision: entry.revision, items: picked, createdAt: Date.now() }]);
                addNotification("أُضيف جزء من دفترك لملخص المختص", "تقدر تراجعه بصفحة دليل الأخصائي.", "success");
                logCbtEvent("notebook_added_to_specialist_summary", { templateKey: template.template_key });
                setNotebookView(null);
              }}
              onDelete={() => {
                setNotebookEntries((es) => es.map((e) => (e.id === entry.id ? { ...e, status: NOTEBOOK_ENTRY_STATUS.DELETED } : e)));
                deleteNotebookRemote(entry, entry.status);
                logCbtEvent("notebook_deleted", { templateKey: template.template_key });
                setNotebookView(null);
              }}
            />
          );
        }
        return (
          <NotebooksHubScreen
            templates={NOTEBOOK_TEMPLATES}
            entries={notebookEntries.filter((e) => e.status !== NOTEBOOK_ENTRY_STATUS.DELETED)}
            onCrisis={openCrisis}
            requireAuth={requireAuth}
            onOpenFreeWriting={() => setMoreScreen("journal")}
            onResumeDraft={(entry) => {
              const template = NOTEBOOK_TEMPLATE_MAP[entry.templateKey];
              const idx = Math.max(0, template.questions.findIndex((q) => q.key === entry.lastPromptKey));
              setNotebookView({ screen: "write", templateKey: entry.templateKey, entryId: entry.id, questionIndex: idx });
            }}
            onOpenTemplate={(template) => {
              const preflight = canOpenNotebook({ template, hasPlusAccess: cbtHasPlusAccess });
              if (!preflight.allowed) {
                if (notebookTier(template) === "plus" && !cbtHasPlusAccess) setShowPaywall(true);
                return;
              }
              // نقرتان سريعتان على القالب لا تنشئان دفترين (B-02)
              const lo = notebookSync.current.lastOpen;
              if (lo && lo.key === template.template_key && Date.now() - lo.at < 1500) return;
              notebookSync.current.lastOpen = { key: template.template_key, at: Date.now() };
              const newEntry = createNotebookEntry(template);
              setNotebookEntries((es) => [...es, newEntry]);
              /* الخادم يفرض الاستحقاق والنشر مرة أخرى — canOpenNotebook
                 أعلاه بوابة واجهة، وهذه بوابة حقيقية: من يعرف المفتاح
                 لا يقدر يفتح دفتراً موقوفاً بنداء مباشر. */
              const createJob = {
                id: `nb-create-${newEntry.id}`,
                label: `إنشاء دفتر «${template.name || template.template_key}»`,
                path: "/api/me/notebooks",
                body: { templateKey: template.template_key, templateVersion: template.content_version, clientRef: newClientRef() },
                onSaved: (d) => {
                  if (!d.id) return;
                  nbResolveServerId(newEntry.id, d.id, d.updated_at);
                  if (notebookSync.current.deleted[newEntry.id]) return;
                  // حفظ أُجّل لأن الإنشاء لم يصل: يُرسل الآن بآخر إجابات الدفتر
                  const pend = notebookSync.current.pendingSave[newEntry.id];
                  if (pend) {
                    delete notebookSync.current.pendingSave[newEntry.id];
                    const latest = notebookEntriesRef.current.find((e) => e.id === newEntry.id);
                    syncNotebook(newEntry.id, pend.label, () => (latest ? { answers: latest.answers, lastPromptKey: latest.lastPromptKey, ...(latest.status === NOTEBOOK_ENTRY_STATUS.COMPLETED ? { status: "completed" } : {}) } : pend.buildBody()));
                  }
                  // المعرّف المحلي يبقى في الواجهة؛ الخادم يُعرف من notebookSync (لا تبديل معرّف تحت شاشة مفتوحة)
                },
                onFailed: (_r, f) => {
                  if (f.retryable) return;
                  setNotebookEntries((es) => es.filter((e) => e.id !== newEntry.id));
                  setNotebookView((v) => (v && v.entryId === newEntry.id ? null : v));
                },
              };
              notebookSync.current.createJobs[newEntry.id] = { job: createJob, inFlight: true };
              persist(createJob).finally(() => { if (notebookSync.current.createJobs[newEntry.id]) notebookSync.current.createJobs[newEntry.id].inFlight = false; });
              logCbtEvent("notebook_started", { templateKey: template.template_key });
              setNotebookView({ screen: "write", templateKey: template.template_key, entryId: newEntry.id, questionIndex: 0 });
            }}
            suggestion={suggestNotebookFromCompass(getCurrentCompassReport())}
          />
        );
      }
      case "journal":
        return (
          <JournalScreen
            logs={logs}
            gratitude={gratitude}
            onAddGratitude={(text) =>
              setGratitude((g) => [...g, { id: `g-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, date: new Date().toLocaleDateString("ar-SA-u-nu-latn"), text }])
            }
            onUpdateGratitude={(id, text) => setGratitude((g) => g.map((e) => (e.id === id ? { ...e, text } : e)))}
            requireAuth={requireAuth}
            onUseInCheckThought={(text) => {
              saveCbtDraft("check_thought", { step: 1, thought: text }, null, "journal");
              setTab("tools");
              setMoreScreen("cbt-tools");
            }}
          />
        );
      case "breathe":
        return <BreathingScreen />;
      case "library":
        return <LibraryScreen />;
      case "between-sessions":
        return (
          <BetweenSessionsScreen
            tasks={sessionTasks}
            topics={sessionTopics}
            nextSessionDate={nextSessionDate}
            onAddTask={(t) => setSessionTasks((x) => [...x, t])}
            onToggleTask={(id) => setSessionTasks((x) => x.map((t) => (t.id === id ? { ...t, done: !t.done } : t)))}
            onDeleteTask={(id) => setSessionTasks((x) => x.filter((t) => t.id !== id))}
            onAddTopic={(t) => setSessionTopics((x) => [...x, t])}
            onDeleteTopic={(id) => setSessionTopics((x) => x.filter((t) => t.id !== id))}
            onSetNextSession={setNextSessionDate}
            requireAuth={requireAuth}
          />
        );
      case "support-circle":
        return (
          <SupportCircleScreen
            contacts={supportCircle}
            onAdd={addSupportContactRemote}
            onDelete={deleteSupportContactRemote}
            requireAuth={requireAuth}
          />
        );
      case "safety-plan":
        return (
          <SafetyPlanScreen
            plan={safetyPlan}
            contacts={supportCircle}
            onSave={saveSafetyPlanRemote}
            requireAuth={requireAuth}
          />
        );
      case "guide":
        return <GuideShareScreen logs={logs} screenings={screenings} gratitude={gratitude} userName={user?.name || "زائر"} cbtSessions={cbtSessions} notebookExcerpts={notebookSpecialistExcerpts} />;
      case "contact":
        return <ContactScreen supportInfo={supportInfo} onSubmitMessage={submitContactMessage} />;
      case "screening":
        return (
          <ScreeningScreen
            onResult={(r) => {
              setScreenings((x) => [...x, r]);
              const label = INSTRUMENTS.find((i) => i.k === r.kind)?.t || "الاستبيان";
              // النتيجة تُحسب وتُعرض محلياً فوراً (ومسار الأمان لا ينتظر الحفظ)؛ «انحفظت» فقط بعد رد الخادم.
              persist({
                label: `نتيجة ${label}`,
                path: "/api/me/screenings",
                body: { kind: toServerScreeningKind(r.kind), total: r.total, bandLabel: r.band && r.band.label, answers: r.answers || {}, clientRef: newClientRef() },
                successNotice: ["انحفظت نتيجة استبيانك", `أنهيت ${label} — ${r.band.label}.`],
              });
            }}
            onCrisis={openCrisis}
            onStartPlan={() => { setTab("path"); setMoreScreen(null); }}
            requireAuth={requireAuth}
            screenings={screenings}
          />
        );
      default:
        if (tab === "account") return <AccountHubScreen onNavigate={setMoreScreen} />;
        return <ToolsHubScreen onNavigate={setMoreScreen} />;
    }
  };

  return (
    <ThemeContext.Provider value={T}>
      <style>{`
        @keyframes breathe { 0%,100%{ transform: scale(1); opacity:.25 } 50%{ transform: scale(1.25); opacity:.4 } }
        @media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
      `}</style>

      {pin && locked ? (
        <PinLockScreen pin={pin} onUnlock={() => setLocked(false)} onForgot={logout} onCrisisSignal={() => sendCrisisSignal("manual_button")} />
      ) : (
        <div dir="rtl" style={{ fontFamily: FONT, background: T.bg, minHeight: "100%" }} className={`w-full md:!min-h-screen${dark ? " !min-h-screen" : ""}`}>
          <div className="max-w-md mx-auto p-4 md:max-w-3xl lg:max-w-4xl xl:max-w-5xl md:px-8 md:pt-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                {["tools", "path", "account"].includes(tab) && moreScreen ? (
                  <HeaderButton onClick={() => setMoreScreen(null)} background={T.surfaceAlt} label="رجوع">
                    <ChevronRight size={20} color={T.muted} />
                  </HeaderButton>
                ) : (
                  <span className="flex items-center gap-1.5">
                    <img src="data:image/png;base64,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" alt="تنفس" style={{ width: 46, height: 46 }} />
                    {/* KANAF-ORD-0022 ملحق 1: حين يظهر زرّ القفل (الأزرار خمسة) ويضيق العرض عن 430 يُخفى الاسم
                        ويعرّف الشعار وحده بالتطبيق (alt «تنفس»)؛ من 430 فأعرض يظهر الاسم في كل حال. */}
                    <span className={`text-[15.5px] font-extrabold whitespace-nowrap${pin ? " hidden min-[430px]:inline" : ""}`} style={{ color: T.ink }}>تنفس بحرية</span>
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {/* KANAF-ORD-0022 أ-2-3: زرّ دائري أحمر، أقرب الأيقونات إلى اسم التطبيق. وبلا نصّ مرئي
                    فاسمه للقارئ الصوتي وتلميحه هو نصّه السابق نفسه. */}
                <HeaderButton
                  onClick={openCrisis}
                  background={T.crisisSoft}
                  label="أحتاج مساعدة عاجلة"
                  title="أحتاج مساعدة عاجلة"
                >
                  <AlertTriangle size={20} color={T.crisis} />
                </HeaderButton>
                {pin && (
                  <HeaderButton onClick={() => setLocked(true)} background={T.surfaceAlt} label="قفل الخصوصية">
                    <KeyRound size={20} color={T.muted} />
                  </HeaderButton>
                )}
                <HeaderButton onClick={() => setNotificationsOpen(true)} background={T.surfaceAlt} label="التنبيهات">
                  <Bell size={20} color={T.muted} />
                  {notifications.some((n) => !n.read) && (
                    <span className="absolute top-0 left-0 w-2.5 h-2.5 rounded-full" style={{ background: T.crisis, border: `1.5px solid ${T.surfaceAlt}` }} />
                  )}
                </HeaderButton>
                <HeaderButton onClick={() => setDark((d) => !d)} background={T.surfaceAlt} label={dark ? "الوضع الفاتح" : "الوضع الداكن"}>
                  {dark ? <Sun size={20} color={T.muted} /> : <Moon size={20} color={T.muted} />}
                </HeaderButton>
                <HeaderButton
                  onClick={() => (user ? setProfileOpen(true) : setAuthOpen(true))}
                  background={T.surfaceAlt}
                  label={user ? "الملف الشخصي والإعدادات" : "تسجيل الدخول"}
                >
                  {user && photoUrl ? <img src={photoUrl} alt={user.name} className="w-full h-full object-cover rounded-full" /> : <User size={20} color={T.muted} />}
                </HeaderButton>
              </div>
            </div>

            {/* ------------------------------------------------------------
                تعذّر تحميل كتالوج المحتوى ولا نسخة محفوظة.

                يظهر بدل قوائم فارغة بلا تفسير. القرار المقصود هنا:
                لا يُفتح المحتوى افتراضياً عند فشل الشبكة — عرض محتوى
                أوقفه مسؤول لأن الاتصال تعثّر هو ما يجب ألا يحدث في
                تطبيق صحة نفسية. المستخدم يرى السبب وزر إعادة محاولة.

                مسار الأمان لا يتأثر بهذا إطلاقاً: لا يمر بالكتالوج
                ولا بالشبكة أصلاً.
                ------------------------------------------------------------ */}
            {catalogState === "failed" && !catalogLoaded() && (
              <div key={catalogRevision} className="rounded-xl p-3 mb-4 flex items-center justify-between gap-2" style={{ background: T.surfaceAlt }}>
                <div className="flex items-center gap-2">
                  <CloudOff size={14} color={T.muted} />
                  <span className="text-[11px] font-bold" style={{ color: T.ink }}>
                    ما قدرنا نحمّل المحتوى. تأكد من اتصالك.
                  </span>
                </div>
                <button onClick={loadCatalog} className="text-[10px] font-bold px-2.5 py-1 rounded-lg" style={{ background: T.primary, color: "#fff" }}>
                  إعادة المحاولة
                </button>
              </div>
            )}

            {catalogState === "loading" && !catalogLoaded() && (
              <div className="rounded-xl p-3 mb-4 flex items-center gap-2" style={{ background: T.surfaceAlt }}>
                <Loader2 size={14} color={T.muted} className="animate-spin" />
                <span className="text-[11px]" style={{ color: T.muted }}>جارٍ تحميل المحتوى…</span>
              </div>
            )}

            {/* حالة الحفظ — KANAF-ORD-0002 B-04. ما لم يؤكده الخادم يظهر هنا
                بسببه، لا في console وحده. */}
            {user && pendingWrites > 0 && (
              <div data-testid="sync-pending" className="rounded-xl p-2.5 mb-3 flex items-center gap-2" style={{ background: T.surfaceAlt }}>
                <Loader2 size={13} color={T.muted} className="animate-spin" />
                <span className="text-[11px]" style={{ color: T.muted }}>جارٍ الحفظ…</span>
              </div>
            )}
            {user && syncIssues.map((it) => (
              <div key={it.id} data-testid="sync-issue" role="alert" className="rounded-xl p-3 mb-3" style={{ background: T.accentSoft, border: `1px solid ${T.accent}` }}>
                <div className="flex items-start gap-2">
                  <AlertTriangle size={14} color={T.accent} className="mt-0.5 shrink-0" />
                  <div className="flex-1">
                    <p className="text-[11px] font-bold" style={{ color: T.ink }}>ما انحفظ: {it.label}</p>
                    <p className="text-[11px] mt-0.5 leading-5" style={{ color: T.ink }}>{it.message}</p>
                    <p className="text-[10px] mt-0.5" style={{ color: T.muted }}>اللي أدخلته باقٍ في هذه الجلسة؛ يضيع لو خرجت أو أغلقت الصفحة قبل ما ينحفظ.</p>
                  </div>
                </div>
                <div className="flex gap-2 mt-2 justify-end">
                  {it.retryable && (
                    <button data-testid="sync-retry" onClick={() => retrySyncIssue(it)} disabled={pendingWrites > 0} className="text-[10px] font-bold px-2.5 py-1 rounded-lg" style={{ background: T.primary, color: "#fff", opacity: pendingWrites > 0 ? 0.6 : 1 }}>
                      إعادة المحاولة
                    </button>
                  )}
                  <button onClick={() => dismissSyncIssue(it.id)} className="text-[10px] font-bold px-2.5 py-1 rounded-lg" style={{ background: T.surfaceAlt, color: T.muted }}>
                    إخفاء
                  </button>
                </div>
              </div>
            ))}
            {user && visibleLoadIssues.length > 0 && (
              <div data-testid="load-issue" role="alert" className="rounded-xl p-3 mb-3 flex items-center justify-between gap-2" style={{ background: T.surfaceAlt }}>
                <div className="flex items-center gap-2">
                  <CloudOff size={14} color={T.muted} />
                  <span className="text-[11px] font-bold leading-5" style={{ color: T.ink }}>
                    ما قدرنا نحمّل: {visibleLoadIssues.join("، ")}. المعروض قد يكون ناقصاً — بياناتك على الخادم ما تأثرت.
                  </span>
                </div>
                <button
                  onClick={() => { setHydrateRev((n) => n + 1); if (billingState === "failed") refreshBilling(); }}
                  disabled={syncIssues.length > 0 || pendingWrites > 0}
                  title={syncIssues.length > 0 ? "احفظ المعلّق أولاً" : undefined}
                  className="text-[10px] font-bold px-2.5 py-1 rounded-lg shrink-0"
                  style={{ background: T.primary, color: "#fff", opacity: syncIssues.length > 0 || pendingWrites > 0 ? 0.6 : 1 }}
                >
                  إعادة التحميل
                </button>
              </div>
            )}

            {/* ------------------------------------------------------
                كان هنا شريطان كاذبان:

                1. «باقي 14 أيام من فترتك التجريبية» — **دائماً**: العدّاد
                   كان يُضبط عند كل تسجيل دخول فلا ينقص أبداً. (وحُذف
                   العدّاد نفسه في KANAF-ORD-0050: لا فترة تجريبية.)

                2. زر «🧪 اختبار الانتهاء» — أداة تطوير تُنهي الفترة
                   بضغطة، وكانت تُشحن لكل مستخدم في الإنتاج.

                والبديل يقول ما هو صحيح فقط: دعوة للاشتراك بلا عدّاد
                لا يعدّ شيئاً.
                ------------------------------------------------------ */}
            {user && !subscribed && !STORE_MODE && ( /* A5 */
              <div data-testid="plus-promo" className="rounded-xl p-2.5 mb-4 flex items-center justify-between" style={{ background: T.accentSoft }}>
                <button
                  onClick={() => setShowPaywall(true)}
                  className="text-[11px] font-bold text-right md:min-h-[44px] md:text-xs"
                  style={{ color: T.primaryDark }}
                >
                  تنفس+ يفتح لك سند يومياً وبوصلة أسبوعك — شوف الباقات
                </button>
                <div className="flex items-center gap-2">
                  <Crown size={13} color={T.accent} />
                </div>
              </div>
            )}

            {tab === "home" && (
              <HomeScreen
                logs={logs}
                logSyncFailed={syncIssues.some((x) => x.id === `log-${localDateKey()}`)}
                onLog={(l) => {
                  // الخادم يحفظ تسجيلاً واحداً لليوم (upsert)؛ إعادة الحفظ بعد فشل لا تضيف نسخة ثانية محلياً.
                  setLogs((x) => [...x.filter((e) => e.date !== l.date), l]);
                  return persist({
                    id: `log-${localDateKey()}`, // حفظ ثانٍ لنفس اليوم يحل محل فشل سابقه
                    label: "متابعتك اليومية",
                  // الحفظ محلياً أولاً ثم على الخادم: المستخدم يرى
                  // تسجيله فوراً ولا ينتظر الشبكة. القيد
                  // UNIQUE (user_id, logged_on) في القاعدة يجعل
                  // الإرسال المكرر تعديلاً لا خطأ.
                    path: "/api/me/logs",
                    body: {
                      mood: l.mood, sleep: l.sleep, energy: l.energy, note: l.note, tags: l.tags,
                      // ⚠️ اليوم التقويمي **المحلي** إلزامي.
                      // الخادم على Render يعمل بـUTC والمستخدم بالرياض
                      // (+03:00). بلا هذا الحقل يحسب الخادم اليوم بتوقيته،
                      // فتسجيل الساعة الواحدة فجراً يُنسب لليوم السابق —
                      // وقيد (user_id, logged_on) يجعله **يدهس** تسجيل
                      // ذلك اليوم. لا toISOString هنا لأنها تحوّل إلى UTC.
                      loggedOn: localDateKey(),
                    },
                    successNotice: ["تم حفظ متابعتك اليومية", "سجّلنا مزاجك ونومك وطاقتك لهذا اليوم."],
                  });
                }}
                onGoToScreening={() => { setTab("tools"); setMoreScreen("screening"); }}
                requireAuth={requireAuth}
                activePlan={activePlan}
                stepDoneToday={stepCompletions.includes(new Date().toLocaleDateString("ar-SA-u-nu-latn"))}
                onMarkStepDone={markStepDone}
                onOpenCbtHub={() => { setTab("tools"); setMoreScreen("cbt-tools"); setCbtActiveTool(null); }}
                onStartCbtTool={(toolId) => { if (requireAuth && !requireAuth("tracking")) return; openCbtTool(toolId, null); }}
                onOpenCompass={() => { setTab("path"); setMoreScreen("weekly-compass"); }}
                onOpenJourneys={() => { setTab("path"); setMoreScreen("journeys"); }}
                activeJourneyEnrollment={journeyEnrollments.find((e) => e.type === "primary" && ["active", "paused"].includes(e.status))}
              />
            )}
            {tab === "path" && (
              moreScreen ? renderMore() : (
                /* «مساري» مفتوحة للجميع: فيها البوصلة والرحلات المجانية. والمدفوع منها ببوّابته — KANAF-ORD-0050. */
                (
                  <MyPathScreen
                    onOpenCompass={() => setMoreScreen("weekly-compass")}
                    onOpenJourneys={() => setMoreScreen("journeys")}
                    activeJourneyEnrollment={journeyEnrollments.find((e) => e.type === "primary" && ["active", "paused"].includes(e.status))}
                    weeklyPlanProps={{
                      showPlusNotice, onRequirePlus: () => setShowPaywall(true),
                      logs, screenings, activePlan,
                      onSetActivePlan: (p) => { setActivePlan(p); addNotification("خطتك الأسبوعية جاهزة", `${weekLabel(p.week || 1)} صار متاحاً بمجالات تركيز جديدة.`, "success"); },
                      planHistory,
                      onArchivePlan: (entry) => setPlanHistory((h) => [...h, entry]),
                      onGoToTracking: () => setTab("home"),
                      onGoToScreening: () => { setTab("tools"); setMoreScreen("screening"); },
                      /* مسار الأمان: حين يردّ الخادم إشارة خطر بدل خطة،
                         تُفتح لوحة الأزمة — لا تُكتب خطة فارغة. */
                      onCrisis: openCrisis,
                      user, requireAuth, cbtPendingActions,
                      onConsumeCbtActions: () => { logCbtEvent("cbt_linked_to_weekly_plan", {}); setCbtPendingActions([]); },
                    }}
                  />
                )
              )
            )}
            {tab === "tools" && renderMore()}
            {tab === "chat" && (
              /* 🔴 سند لغير المشترك يعلن أنه للمشتركين ويبقى حقل الكتابة: من يكتب كلمة خطر
                 يصله مسار الأمان (فحص التطبيق، ثم crisisFirewall على الخادم قبل المصادقة والاشتراك).
                 ورقة اشتراك مكان الشاشة كانت ستحجب ذلك — KANAF-ORD-0050. */
              (
                <ChatScreen
                  context={context}
                  onCrisis={openCrisis}
                  requireAuth={requireAuth}
                  showPlusNotice={showPlusNotice}
                  onRequirePlus={() => setShowPaywall(true)}
                  onOpenCbtTool={(toolId) => { logCbtEvent("cbt_sand_guidance_started", { toolType: toolId }); openCbtTool(toolId, null); }}
                  extraContext={compassChatHandoff?.extraContext}
                  initialAssistantMessage={compassChatHandoff?.openingLine}
                />
              )
            )}
            {tab === "account" && renderMore()}

            <div className="h-20" />
          </div>

          {adsAsk.length > 0 && !crisisOpen && !authOpen && !showPaywall && !checkout && <AdsConsent platforms={adsAsk} onAnswer={answerAds} />}

          <div
            className="fixed bottom-0 left-0 right-0 max-w-md mx-auto p-2 flex gap-1 md:max-w-3xl lg:max-w-4xl xl:max-w-5xl md:px-8"
            style={{ background: T.surface, borderTop: `1px solid ${T.surfaceAlt}` }}
          >
            {tabs.map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => { setTab(t.id); setMoreScreen(null); }}
                  className="flex-1 flex flex-col items-center gap-1 py-2 rounded-xl text-xs font-bold transition md:text-sm"
                  style={{ background: active ? T.primaryDark : "transparent", color: active ? "#fff" : T.primary }}
                >
                  <Icon size={18} />
                  {t.label}
                </button>
              );
            })}
          </div>

          <FloatingWhatsApp info={supportInfo?.whatsapp} />

          {crisisOpen && (
            <CrisisPanel
              onClose={() => setCrisisOpen(false)}
              onOpenBreathing={() => { setCrisisOpen(false); setTab("tools"); setMoreScreen("breathe"); }}
              safetyPlan={safetyPlan}
              supportCircle={supportCircle}
              onOpenSafetyPlan={() => { setCrisisOpen(false); setTab("account"); setMoreScreen("safety-plan"); }}
            />
          )}
          {profileOpen && user && (
            <ProfileScreen
              user={user}
              onUpdateUser={updateUser}
              pinEnabled={!!pin}
              onSetPin={async (p) => {
                const rec = await savePin(p); setPin(rec);
                addNotification(rec ? "قفل الخصوصية مفعّل" : "ما انحفظ الرمز", rec ? "بيطلبه التطبيق كل مرة تفتحه على هذا الجهاز." : "متصفحك يمنع الحفظ على الجهاز (تصفّح خاص مثلاً)، فما نقدر نفعّل القفل.", rec ? "success" : "warning");
              }}
              onDisablePin={() => { clearPin(); setPin(null); }}
              remindersOn={remindersOn}
              onToggleReminders={toggleReminders}
              reminderInfo={profile?.reminder}
              profile={profile}
              countries={countries}
              photoUrl={photoUrl}
              onSaveProfile={saveProfile}
              onUploadPhoto={uploadPhoto}
              onDeleteAccount={async (password) => { const r = await deleteAccount(password); if (r.ok) setProfileOpen(false); return r; }}
              onExportData={exportMyData}
              onCancelSubscription={cancelSubscription}
              onReactivateSubscription={reactivateSubscription}
              autorenew={autorenew}
              onStopAutorenew={stopAutorenew}
              onStartAutorenew={startAutorenew}
              onLogout={() => { setProfileOpen(false); logout(); }}
              onClose={() => setProfileOpen(false)}
              onOpenCrisis={() => { setProfileOpen(false); openCrisis(); }}
              subscription={subscription}
              invoices={invoices}
              onDownloadInvoice={openInvoicePdf}
              onManageSubscription={() => { setProfileOpen(false); setShowPaywall(true); }}
            />
          )}
          {authOpen && (
            <div className="fixed inset-0 z-50 overflow-y-auto" style={{ background: T.bg }}>
              <button
                onClick={() => setAuthOpen(false)}
                className="absolute top-4 left-4 z-10 p-2 rounded-full md:w-11 md:h-11 md:flex md:items-center md:justify-center"
                style={{ background: T.surfaceAlt }}
                aria-label="إغلاق"
              >
                <X size={16} color={T.muted} />
              </button>
              <AuthScreen
                onAuth={(u) => { setUser(u); setAuthOpen(false); }}
              />
            </div>
          )}
          {checkout && (checkout.mode === "hosted"
            ? <HostedCheckoutSheet checkout={checkout} busy={subscribeBusy} onGo={() => startHostedCheckout(checkout.planId)} onClose={() => setCheckout(null)} />
            : <CheckoutSheet checkout={checkout} hostedBusy={subscribeBusy} onHosted={() => startHostedCheckout(checkout.planId)} onClose={() => setCheckout(null)} />)}
          {showPaywall && (
            <div className="fixed inset-0 z-50 overflow-y-auto" style={{ background: T.bg }}>
              <div className="max-w-md mx-auto p-4">
                <div className="flex items-center gap-2 mb-4">
                  <button onClick={() => setShowPaywall(false)} aria-label="رجوع" className="w-11 h-11 shrink-0 flex items-center justify-center rounded-full" style={{ background: T.surfaceAlt }}>
                    <ChevronRight size={16} color={T.muted} />
                  </button>
                  <h2 className="text-base font-extrabold" style={{ color: T.ink }}>{STORE_MODE ? "" : subscription ? "تغيير الباقة" : "الاشتراك"}</h2>
                </div>
                <PaywallScreen onSubscribe={handleSubscribe} plans={plans} subscription={subscription} entitled={subscribed} busy={subscribeBusy} onRetryPlans={loadPlans} />
              </div>
            </div>
          )}
          {notificationsOpen && (
            <NotificationsScreen
              notifications={notifications}
              onMarkAllRead={() => {
                setNotifications((n) => n.map((x) => ({ ...x, read: true })));
                if (user) persist({ id: "notif-read-all", label: "تعليم الإشعارات مقروءة", path: "/api/me/notifications/read-all" });
              }}
              onDelete={(id) => {
                setNotifications((n) => n.filter((x) => x.id !== id));
                // الإشعارات اللحظية بلا صف في القاعدة؛ نداء الحذف
                // لها يرد 404 بلا ضرر، فنتجنّبه بدل تلويث السجل.
                const target = notifications.find((x) => x.id === id);
                if (user && target && !target.local) {
                  persist({ id: `notif-del-${id}`, label: "حذف إشعار", path: `/api/me/notifications/${id}`, method: "DELETE", okStatuses: [404] });
                }
              }}
              onClose={() => setNotificationsOpen(false)}
            />
          )}
        </div>
      )}
    </ThemeContext.Provider>
  );
}
