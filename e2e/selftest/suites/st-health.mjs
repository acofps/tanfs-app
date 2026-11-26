/* اختبار المشغّل: يبقى SECONDS ثانية ويتحقق كل ثانية أن خادم تشغيله حيّ (للتشغيلين المتزامنين) */
import { API, finish } from "../../lib.mjs";
const R = []; const ok = (l, c, x = "") => { R.push([l, !!c, x]); console.log(`${c ? "PASS" : "FAIL"}  ${l}${x ? "  (" + x + ")" : ""}`); };
const secs = Number(process.env.ST_HEALTH_SECONDS || 25); let bad = 0;
for (let i = 0; i < secs; i++) { try { const r = await fetch(`${API}/api/health`); if (!r.ok) bad++; } catch { bad++; } await new Promise((r) => setTimeout(r, 1000)); }
ok(`S1 own server stayed healthy for ${secs}s`, bad === 0, `${bad} failed probes`);
finish(R);
