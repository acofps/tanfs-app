/* اختبار المشغّل: مجموعة ناجحة */
import { API, finish } from "../../lib.mjs";
const R = []; const ok = (l, c) => { R.push([l, !!c]); console.log(`${c ? "PASS" : "FAIL"}  ${l}`); };
const r = await fetch(`${API}/api/health`); ok("S1 own server answers health", r.ok);
finish(R);
