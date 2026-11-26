/* اختبار المشغّل: مجموعة تفشل بالرمز 7 بعد سطر PAGEERROR اصطناعي (يجب أن يبقى في السجل الخام) */
import "../../lib.mjs";
console.log("PASS  S1 an assertion that passed before the failure");
console.log("PAGEERROR SYNTHETIC_RUNTIME_FAILURE");
console.error("stderr: synthetic failure reason");
process.exit(7);
