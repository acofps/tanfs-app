/* إحصاءات الزيارات — KANAF-ORD-0061. يرسل القسم المفتوح ونوع الجهاز وجهة القدوم إلى خادمنا وحده، برقم عشوائي
   يتبدّل كل يوم. لا حساب ولا بريد ولا محتوى. ولا يعمل داخل تطبيقَي المتجر. */
(function () {
  "use strict";
  var KEY = "tanfs-visit", API = "https://api.tanfs.net", page = null, last = 0, timer = null, wait = null, mem = null;
  function inStoreApp() {
    try { if (/tanaffus-store-shell/.test(navigator.userAgent) || window.__TANAFFUS_STORE_SHELL__) return true; } catch (e) { /* */ }
    try { return !!localStorage.getItem("tanaffus-store-shell"); } catch (e) { return false; }
  }
  function newId() {
    var a = new Uint8Array(16); crypto.getRandomValues(a);
    return Array.prototype.map.call(a, function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
  }
  function idOfToday() {
    var d = new Date(), day = d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(), v = mem;
    try { v = JSON.parse(localStorage.getItem(KEY)) || v; } catch (e) { /* تخزين محجوب: يبقى للصفحة وحدها */ }
    if (!v || v.day !== day || !/^[a-f0-9]{32}$/.test(v.id)) { v = { day: day, id: newId() }; try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { /* */ } }
    mem = v; return v.id;
  }
  // جهة القدوم: اسم النطاق المحيل وحده لا عنوان الصفحة، ووسم الرابط، ونوع معرّف النقرة لا قيمته.
  var from = (function () {
    var o = {}, q;
    try { q = new URLSearchParams(location.search); o.utm = (q.get("utm_source") || "").slice(0, 60); } catch (e) { q = null; }
    if (q) q.forEach(function (_, k) { if (/^(gclid|gbraid|wbraid|sccid|twclid|fbclid|igshid|ttclid)$/i.test(k)) o.click = k; });
    try { if (document.referrer) o.ref = new URL(document.referrer).hostname.slice(0, 80); } catch (e) { /* */ }
    return o;
  })();
  function send() {
    if (!page || document.visibilityState !== "visible") return;
    last = Date.now();
    var tz = "", installed = false;
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) { /* */ }
    try { installed = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true; } catch (e) { /* */ }
    try {
      fetch(API + "/api/public/visit", { method: "POST", credentials: "omit", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: idOfToday(), page: page, touch: navigator.maxTouchPoints || 0, tz: tz, installed: installed, utm: from.utm, click: from.click, ref: from.ref }) }).catch(function () {});
    } catch (e) { /* الإحصاء لا يعطّل الموقع أبداً */ }
  }
  window.tanfsVisit = function (p, api) {
    if (api) API = api;
    if (p === page || inStoreApp()) return;
    page = p;
    clearTimeout(wait); wait = setTimeout(send, 700); // تنقّل سريع بين الأقسام ← آخرها
    if (timer) return;
    timer = setInterval(send, 60000);
    document.addEventListener("visibilitychange", function () { if (Date.now() - last > 30000) send(); });
  };
  var me = document.currentScript, own = me && me.getAttribute("data-page");
  if (own) window.tanfsVisit(own);
})();
