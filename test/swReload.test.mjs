/* KANAF-ORD-0030 §4 — سقف إعادات عامل الخدمة في الجلسة (src/sw-reload.js).
   نافذة تُحاكى: sessionStorage مشترك بين «تحميلات الصفحة» في الجلسة الواحدة، وساعة مضبوطة،
   وعدّاد لـlocation.reload، والتقاط لـconsole.warn. كل «تحميل» نداء جديد لـinstallSwReload كما في main.jsx. */
import test from "node:test";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import path from "node:path";

const MOD = process.env.SW_RELOAD_MODULE ? path.resolve(process.env.SW_RELOAD_MODULE) : new URL("../src/sw-reload.js", import.meta.url).pathname;
const { installSwReload } = await import(pathToFileURL(MOD).href);

function makeSession({ blocked = false } = {}) {
  const store = new Map();
  const storage = blocked
    ? { getItem() { throw new Error("SecurityError"); }, setItem() { throw new Error("SecurityError"); } }
    : { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) };
  const s = { reloads: 0, warns: [], storage, store };
  /* تحميل صفحة: hadController كما يراه المتصفح لحظة التحميل. يعيد دالة تطلق controllerchange. */
  s.load = ({ controlled = true } = {}) => {
    const listeners = [];
    const win = {
      navigator: { serviceWorker: { controller: controlled ? {} : null, addEventListener: (t, f) => t === "controllerchange" && listeners.push(f) } },
      sessionStorage: storage,
      location: { reload: () => { s.reloads++; } },
      console: { warn: (...a) => s.warns.push(a.join(" ")) },
    };
    installSwReload(win);
    return () => listeners.forEach((f) => f());
  };
  return s;
}

let now = 1_000_000_000_000;
const realNow = Date.now;
test.beforeEach(() => { Date.now = () => now; });
test.afterEach(() => { Date.now = realNow; });
const advance = (ms) => { now += ms; };

test("التثبيت الأول (لا عامل عند التحميل): لا إعادة — كما كان", () => {
  const s = makeSession();
  s.load({ controlled: false })();
  assert.equal(s.reloads, 0);
});

test("نشر عادي: إعادة واحدة، والحدث الثاني في الصفحة نفسها لا يعيد — كما كان", () => {
  const s = makeSession();
  const fire = s.load();
  fire(); fire();
  assert.equal(s.reloads, 1);
  assert.equal(s.warns.length, 0);
});

test("نافذة الثواني العشر: حدث في الصفحة التالية بعد 5 ث لا يعيد، وبلا سطر سقف — كما كان", () => {
  const s = makeSession();
  s.load()(); advance(5_000);
  s.load()();
  assert.equal(s.reloads, 1);
  assert.equal(s.warns.length, 0);
});

test("🔴 السقف: حلقة أبطأ من النافذة (كل 15 ث، ستة تحميلات) → 3 إعادات ثم تتوقف، بسطر سبب واحد لكل صفحة", () => {
  const s = makeSession();
  const perLoad = [];
  for (let i = 0; i < 6; i++) {
    const before = s.reloads, warnsBefore = s.warns.length;
    const fire = s.load();
    fire(); fire(); // حدثان في الصفحة نفسها: لا سطر ثانٍ
    perLoad.push({ reloaded: s.reloads - before, warned: s.warns.length - warnsBefore });
    advance(15_000);
  }
  assert.deepEqual(perLoad.map((x) => x.reloaded), [1, 1, 1, 0, 0, 0]);
  assert.deepEqual(perLoad.map((x) => x.warned), [0, 0, 0, 1, 1, 1]);
  assert.equal(s.store.get("tanfs.swReloadCount"), "3");
  assert.match(s.warns[0], /^\[sw-reload\] /);
  assert.match(s.warns[0], /3 إعادات/);
  assert.match(s.warns[0], /السقف 3/);
});

test("جلسة جديدة (تخزين جديد): يبدأ العدّ من الصفر", () => {
  const s1 = makeSession();
  for (let i = 0; i < 4; i++) { s1.load()(); advance(15_000); }
  assert.equal(s1.reloads, 3);
  const s2 = makeSession();
  s2.load()();
  assert.equal(s2.reloads, 1);
});

test("تخزين محجوب: لا استثناء، وإعادة واحدة لكل صفحة بعلَم الذاكرة — كما كان قبل السقف", () => {
  const s = makeSession({ blocked: true });
  for (let i = 0; i < 4; i++) { const fire = s.load(); fire(); fire(); advance(15_000); }
  assert.equal(s.reloads, 4);
  assert.equal(s.warns.length, 0);
});
