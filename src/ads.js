/* ============================================================
   قياس الإعلانات بموافقة الزائر — KANAF-ORD-0062

   لا يُحمَّل شيء من أي منصة قبل «أوافق». وبعدها يُفتح إطار مخفي من نطاقنا الآخر (public/ads.html) فيه أكواد المنصات،
   ولا يُرسل إليه إلا اسم الحدث ورقم عشوائي، ومبلغ الاشتراك إن شغّل المالك إرساله. ولا يعمل في تطبيقَي المتجر.
   ============================================================ */
const KEY = "tanfs-ads-consent"; const BUY = "tanfs-ads-purchase";
const NAMES = { google: "Google", x: "X", snapchat: "Snapchat", meta: "Meta", tiktok: "TikTok" };
const FRAME = { "https://tanfs.net": "https://app.tanfs.net", "https://www.tanfs.net": "https://app.tanfs.net", "https://app.tanfs.net": "https://tanfs.net" };
const TAGS = /^(utm_[a-z]+|gclid|gbraid|wbraid|gad_source|twclid|sccid|fbclid|ttclid)$/i;

let api = ""; let frame = null; let ready = false; let queue = [];

export function adsConsent() { try { const v = JSON.parse(localStorage.getItem(KEY)); return v?.v === 1 ? v.ok === true : null; } catch { return null; } }
export function saveAdsConsent(ok) { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, ok, at: new Date().toISOString() })); } catch { /* يُسأل في الزيارة التالية */ } }

/** أسماء المنصات المشغَّلة، أو [] — وعندها لا يُسأل الزائر شيئاً. */
export async function adsPlatforms(base) {
  api = base;
  try { const r = await fetch(`${base}/api/public/pixels`, { credentials: "omit" }); return r.ok ? Object.keys((await r.json()).pixels || {}).map((k) => NAMES[k]).filter(Boolean) : []; } catch { return []; }
}

const post = (e) => frame.contentWindow?.postMessage({ tanfsAds: 1, ...e }, new URL(frame.src).origin);
export function startAds() {
  if (frame || adsConsent() !== true) return;
  const origin = FRAME[window.location.origin] || window.location.origin;
  const q = new URLSearchParams(); // وسوم الحملة وحدها؛ لا رقم فاتورة ولا غيره مما قد يكون في العنوان
  new URLSearchParams(window.location.search).forEach((v, k) => { if (TAGS.test(k)) q.set(k, v.slice(0, 300)); });
  if (origin === window.location.origin) q.set("api", api);
  frame = document.createElement("iframe");
  frame.src = `${origin}/ads.html?${q}`; frame.title = "قياس الإعلانات"; frame.tabIndex = -1; frame.setAttribute("aria-hidden", "true"); frame.referrerPolicy = "origin";
  frame.style.cssText = "position:absolute;width:1px;height:1px;border:0;opacity:0;pointer-events:none;left:0;top:0";
  window.addEventListener("message", (m) => { if (frame && m.source === frame.contentWindow && m.data?.tanfsAds === 1 && m.data.ready) { ready = true; queue.forEach(post); queue = []; } });
  document.body.appendChild(frame);
}
function send(e) { if (adsConsent() !== true) return; startAds(); if (ready) post(e); else if (queue.length < 5) queue.push(e); }

const randomId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
export const adsSignup = () => send({ event: "signup", id: randomId() });
/** قبل الانتقال إلى الدفع: تُحفظ الفاتورة، ولا يُرسل شيء حتى يؤكد الخادم أنها دُفعت. */
export function rememberPurchase(invoiceId, value) { if (adsConsent() === true && invoiceId && value > 0) try { localStorage.setItem(BUY, JSON.stringify({ invoiceId, value, at: Date.now() })); } catch { /* */ } }
export function confirmPurchase(paidInvoiceIds) {
  let b = null; try { b = JSON.parse(localStorage.getItem(BUY)); } catch { /* */ }
  if (!b) return;
  const paid = paidInvoiceIds.includes(b.invoiceId);
  if (!paid && Date.now() - b.at < 864e5) return;
  try { localStorage.removeItem(BUY); } catch { /* */ }
  if (paid) send({ event: "purchase", id: randomId(), value: b.value });
}
