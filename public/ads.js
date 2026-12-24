/* بكسلات منصات الإعلان — KANAF-ORD-0062.
   تعمل هنا داخل إطار مخفي من نطاقنا الآخر (tanfs.net ↔ app.tanfs.net)، بعد موافقة الزائر وحدها. فأكواد المنصات لا ترى
   صفحة الموقع ولا ما يُكتب فيها ولا التخزين المحلي، وكل ما يصلها: زيارة، وتسجيل، واشتراك بمبلغه إن شغّله المالك. */
(function () {
  "use strict";
  var HOSTS = ["https://tanfs.net", "https://www.tanfs.net", "https://app.tanfs.net"];
  var dev = /^(127\.0\.0\.1|localhost)$/.test(location.hostname);
  var q = new URLSearchParams(location.search), API = (dev && q.get("api")) || "https://api.tanfs.net";
  if (window.top === window) return; // لا يعمل إلا إطاراً
  var parentOrigin = null; try { parentOrigin = new URL(document.referrer).origin; } catch (e) { return; }
  if (HOSTS.indexOf(parentOrigin) < 0 && !(dev && parentOrigin === location.origin)) return;
  var HOME = "https://tanfs.net/"; // العنوان المرسل دائماً: الرئيسية، ومعه وسوم الحملة وحدها
  function load(src) { var s = document.createElement("script"); s.async = true; s.src = src; document.head.appendChild(s); }

  var MAKE = {
    google: function (c) {
      window.dataLayer = window.dataLayer || []; window.gtag = function () { window.dataLayer.push(arguments); };
      gtag("consent", "default", { ad_storage: "granted", ad_user_data: "granted", ad_personalization: "denied", analytics_storage: "denied" });
      gtag("set", "allow_ad_personalization_signals", false);
      gtag("js", new Date()); gtag("config", c.id, { page_location: HOME + location.search, page_title: "tanfs.net" });
      load("https://www.googletagmanager.com/gtag/js?id=" + c.id);
      var send = function (to, o) { if (to) gtag("event", "conversion", Object.assign({ send_to: to.indexOf("/") > 0 ? to : c.id + "/" + to }, o)); };
      return { signup: function (e) { send(c.signup, { transaction_id: e.id }); }, purchase: function (e) { send(c.purchase, { value: e.value, currency: "SAR", transaction_id: e.id }); } };
    },
    x: function (c) {
      if (!window.twq) { var t = window.twq = function () { t.exe ? t.exe.apply(t, arguments) : t.queue.push(arguments); }; t.version = "1.1"; t.queue = []; load("https://static.ads-twitter.com/uwt.js"); }
      twq("config", c.id);
      return { signup: function (e) { if (c.signup) twq("event", c.signup, { conversion_id: e.id }); }, purchase: function (e) { if (c.purchase) twq("event", c.purchase, { value: e.value, currency: "SAR", conversion_id: e.id }); } };
    },
    snapchat: function (c) {
      if (!window.snaptr) { var a = window.snaptr = function () { a.handleRequest ? a.handleRequest.apply(a, arguments) : a.queue.push(arguments); }; a.queue = []; load("https://sc-static.net/scevent.min.js"); }
      snaptr("init", c.id); snaptr("track", "PAGE_VIEW");
      return { signup: function (e) { snaptr("track", "SIGN_UP", { client_dedup_id: e.id }); }, purchase: function (e) { snaptr("track", "PURCHASE", { price: e.value, currency: "SAR", transaction_id: e.id }); } };
    },
    meta: function (c) {
      if (!window.fbq) { var n = window.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }; window._fbq = n; n.push = n; n.loaded = true; n.version = "2.0"; n.queue = []; load("https://connect.facebook.net/en_US/fbevents.js"); }
      fbq("set", "autoConfig", false, c.id); fbq("init", c.id); fbq("track", "PageView");
      return { signup: function (e) { fbq("track", "CompleteRegistration", {}, { eventID: e.id }); }, purchase: function (e) { fbq("track", "Purchase", { value: e.value, currency: "SAR" }, { eventID: e.id }); } };
    },
    tiktok: function (c) {
      window.TiktokAnalyticsObject = "ttq"; var q2 = window.ttq = window.ttq || [];
      q2.methods = ["page", "track", "identify", "instances", "debug", "on", "off", "once", "ready", "alias", "group", "enableCookie", "disableCookie", "holdConsent", "revokeConsent", "grantConsent"];
      q2.setAndDefer = function (t, m) { t[m] = function () { t.push([m].concat(Array.prototype.slice.call(arguments, 0))); }; };
      q2.methods.forEach(function (m) { q2.setAndDefer(q2, m); });
      q2.instance = function (id) { var i = q2._i[id] || []; q2.methods.forEach(function (m) { q2.setAndDefer(i, m); }); return i; };
      var url = "https://analytics.tiktok.com/i18n/pixel/events.js";
      q2._i = {}; q2._i[c.id] = []; q2._i[c.id]._u = url; q2._t = {}; q2._t[c.id] = +new Date(); q2._o = {}; q2._o[c.id] = {};
      load(url + "?sdkid=" + c.id + "&lib=ttq"); ttq.page();
      return { signup: function (e) { ttq.track("CompleteRegistration", {}, { event_id: e.id }); }, purchase: function (e) { ttq.track("Purchase", { value: e.value, currency: "SAR" }, { event_id: e.id }); } };
    },
  };

  fetch(API + "/api/public/pixels", { credentials: "omit" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
    if (!d) return;
    var on = [];
    Object.keys(d.pixels || {}).forEach(function (k) { try { if (MAKE[k]) on.push(MAKE[k](d.pixels[k])); } catch (e) { /* عطل منصة لا يوقف غيرها */ } });
    window.addEventListener("message", function (m) {
      if (m.origin !== parentOrigin || m.source !== window.parent || !m.data || m.data.tanfsAds !== 1) return;
      var e = { id: String(m.data.id || "").slice(0, 64), value: Number(m.data.value) || 0 };
      if (m.data.event === "signup" || (m.data.event === "purchase" && d.purchase === true)) on.forEach(function (p) { try { p[m.data.event](e); } catch (x) { /* */ } });
    });
    window.parent.postMessage({ tanfsAds: 1, ready: true }, parentOrigin);
  }).catch(function () {});
})();
