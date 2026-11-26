// KANAF-ORD-0017 §5.3: كشف وضع المتجر. node --test test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { detectStoreMode } from "../src/storeMode.js";

const IOS_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 tanaffus-store-shell/1 (platform=ios)";
const ANDROID_UA = "Mozilla/5.0 (Linux; Android 14; Pixel 7; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 tanaffus-store-shell/1 (platform=android)";
const BROWSER_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5 Mobile/15E148 Safari/604.1";
// مستعرضات داخل تطبيقات أخرى: «wv)» وبلا «Safari/». ليست تطبيقنا، ولا يجوز أن تُخفى عنها الباقات.
const IN_APP_BROWSER_UAS = [
  "Mozilla/5.0 (Linux; Android 14; Pixel 7; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 Instagram 350.0",
  "Mozilla/5.0 (iPhone; CPU iPhone OS 26_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS]",
];

/** نافذة اصطناعية. storage: قيمة، أو "throw" لـgetItem يرمي، أو "throw-access" لخاصية تُرمى عند الوصول. */
function fakeWindow({ ua = BROWSER_UA, storage = null, global = undefined, uaThrows = false } = {}) {
  const win = {};
  Object.defineProperty(win, "navigator", {
    get() { if (uaThrows) throw new Error("navigator"); return { userAgent: ua }; },
  });
  Object.defineProperty(win, "localStorage", {
    get() {
      if (storage === "throw-access") throw new DOMException("denied", "SecurityError");
      return {
        getItem(k) {
          if (storage === "throw") throw new DOMException("denied", "SecurityError");
          return k === "tanaffus-store-shell" ? storage : null;
        },
      };
    },
  });
  if (global === "throw") Object.defineProperty(win, "__TANAFFUS_STORE_SHELL__", { get() { throw new Error("global"); } });
  else if (global !== undefined) win.__TANAFFUS_STORE_SHELL__ = global;
  return win;
}

test("بلا أي إشارة: وضع الويب", () => {
  assert.equal(detectStoreMode(fakeWindow()), false);
  for (const ua of IN_APP_BROWSER_UAS) assert.equal(detectStoreMode(fakeWindow({ ua })), false, ua);
});

test("كل إشارة على حدة: وضع المتجر (iOS وأندرويد)", () => {
  assert.equal(detectStoreMode(fakeWindow({ ua: IOS_UA })), true);
  assert.equal(detectStoreMode(fakeWindow({ ua: ANDROID_UA })), true);
  assert.equal(detectStoreMode(fakeWindow({ storage: "1 (platform=ios)" })), true);
  assert.equal(detectStoreMode(fakeWindow({ storage: "1 (platform=android)" })), true);
  assert.equal(detectStoreMode(fakeWindow({ global: Object.freeze({ version: 1, platform: "ios" }) })), true);
  assert.equal(detectStoreMode(fakeWindow({ global: { version: 1, platform: "android" } })), true);
});

test("إشارة واحدة فقط من الثلاث، والأخريان معطوبتان: وضع المتجر", () => {
  assert.equal(detectStoreMode(fakeWindow({ ua: IOS_UA, storage: "throw", global: "throw" })), true);
  assert.equal(detectStoreMode(fakeWindow({ uaThrows: true, storage: "1 (platform=ios)", global: "throw" })), true);
  assert.equal(detectStoreMode(fakeWindow({ uaThrows: true, storage: "throw-access", global: { version: 1, platform: "ios" } })), true);
});

test("الثلاث معاً كما يرسلها الغلاف: وضع المتجر", () => {
  assert.equal(detectStoreMode(fakeWindow({ ua: IOS_UA, storage: "1 (platform=ios)", global: { version: 1, platform: "ios" } })), true);
});

test("إشارة مشوّهة أو ناقصة: وضع الويب", () => {
  const badUas = [
    `${BROWSER_UA} tanaffus-store-shell/1`,                       // بلا المنصة
    `${BROWSER_UA} tanaffus-store-shell/`,                        // بلا الإصدار
    `${BROWSER_UA} tanaffus-store-shell/2 (platform=ios)`,        // إصدار غير معروف
    `${BROWSER_UA} tanaffus-store-shell/1 (platform=windows)`,    // منصة غير معروفة
    `${BROWSER_UA} tanaffus-store-shell/1 (platform=ios`,         // قوس ناقص
    `${BROWSER_UA}tanaffus-store-shell/1 (platform=ios)`,         // ملتصق بلا مسافة
    `${BROWSER_UA} xtanaffus-store-shell/1 (platform=ios)`,       // اسم آخر
    `tanaffus-store-shell/1 (platform=ios) ${BROWSER_UA}`,        // ليس في الآخر
    `${BROWSER_UA} TANAFFUS-STORE-SHELL/1 (PLATFORM=IOS)`,        // حالة أحرف أخرى
  ];
  for (const ua of badUas) assert.equal(detectStoreMode(fakeWindow({ ua })), false, ua);

  const badStorage = ["", "1", "0", "true", "yes", "1 (platform=web)", " 1 (platform=ios)", "1 (platform=ios) ", "2 (platform=ios)"];
  for (const storage of badStorage) assert.equal(detectStoreMode(fakeWindow({ storage })), false, JSON.stringify(storage));

  const badGlobals = [null, true, 1, "1", "ios", {}, { version: 1 }, { platform: "ios" }, { version: "1", platform: "ios" },
    { version: 2, platform: "ios" }, { version: 1, platform: "web" }, [1, "ios"]];
  for (const global of badGlobals) assert.equal(detectStoreMode(fakeWindow({ global })), false, JSON.stringify(global));
});

test("حين يرمي localStorage، ولا إشارة غيره: وضع الويب", () => {
  assert.equal(detectStoreMode(fakeWindow({ storage: "throw" })), false);
  assert.equal(detectStoreMode(fakeWindow({ storage: "throw-access" })), false);
});

test("حين ترمي كل القراءات: وضع الويب", () => {
  assert.equal(detectStoreMode(fakeWindow({ uaThrows: true, storage: "throw-access", global: "throw" })), false);
  assert.equal(detectStoreMode({}), false);
});
