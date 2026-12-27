/* اختبارات القبول 1 إلى 34 + قواعد ثابتة. التشغيل: node pricing.test.js */
const cfg = require("./pricing-config.js"), E = require("./pricing-engine.js");
let pass = 0, fail = 0; const out = [];
function q(level, services, extra) { return E.quote(Object.assign({ level: level, services: services }, extra || {}), cfg) }
function check(n, name, qt, exp) {
  const errs = [];
  const sum = qt.lines.reduce((a, l) => a + l.amount, 0);
  if (sum !== qt.total) errs.push("المجموع لا يطابق البنود " + sum + " vs " + qt.total);
  qt.lines.forEach(l => { if (l.amount % 1000 === 500 && cfg.fixedPriceList.indexOf(l.amount) < 0) errs.push("مبلغ ينتهي بـ500: " + l.amount) });
  qt.deposits.forEach(d => { if (qt.total > 0 && d.amount * 2 === qt.total) errs.push("تسبيق يساوي نصف السعر") });
  if (exp.total !== undefined && qt.total !== exp.total) errs.push("المجموع " + qt.total + " والمطلوب " + exp.total);
  if (exp.lines && JSON.stringify(qt.lines.map(l => l.amount)) !== JSON.stringify(exp.lines)) errs.push("البنود " + qt.lines.map(l => l.amount) + " والمطلوب " + exp.lines);
  if (exp.deposits !== undefined && JSON.stringify(qt.deposits.map(d => d.amount)) !== JSON.stringify(exp.deposits)) errs.push("التسبيقات " + qt.deposits.map(d => d.amount) + " والمطلوب " + exp.deposits);
  if (exp.duration !== undefined && qt.durationText !== exp.duration) errs.push("المدة " + qt.durationText + " والمطلوب " + exp.duration);
  if (exp.manual !== undefined && qt.manualReview.needed !== exp.manual) errs.push("manualReview=" + qt.manualReview.needed);
  if (exp.red !== undefined && JSON.stringify(qt.lines.map(l => l.red)) !== JSON.stringify(exp.red)) errs.push("الألوان الحمراء " + qt.lines.map(l => l.red));
  if (exp.fullPay !== undefined && qt.fullPayment !== exp.fullPay) errs.push("fullPayment=" + qt.fullPayment);
  if (exp.noWords) exp.noWords.forEach(w => { const all = JSON.stringify([qt.lines, qt.deposits, qt.redNotes, qt.notes]); if (all.indexOf(w) >= 0) errs.push("كلمة ممنوعة: " + w) });
  if (/(ماستر|ts|doctorate)/.test(exp.lv || "") && qt.durationText) errs.push("مدة ممنوعة");
  if (errs.length) { fail++; out.push("✗ " + n + " " + name + ": " + errs.join(" | ")) } else { pass++; out.push("✓ " + n + " " + name + " → " + qt.total + (qt.manualReview.needed ? " (مراجعة يدوية)" : "")) }
}
const M = { service: "memoir" };
check(1, "ماستر كامل 100 ص", q("master", [{ ...M, scope: "full", pagesRequested: 100 }]), { total: 30000, lines: [30000], deposits: [6000, 6000], duration: null });
check(2, "ماستر كامل 130 ص", q("master", [{ ...M, scope: "full", pagesRequested: 130 }]), { total: 40000, lines: [30000, 10000], red: [false, true], duration: null });
check(3, "ماستر نظري فقط", q("master", [{ ...M, scope: "theory" }]), { total: 13000, deposits: [6000] });
check(4, "ماستر تطبيقي فقط", q("master", [{ ...M, scope: "applied" }]), { total: 17000, deposits: [6000] });
check(5, "تقني سام كامل", q("ts", [{ ...M, scope: "full" }]), { total: 30000, duration: null });
check(6, "ليسانس كامل 45 ص", q("licence", [{ ...M, scope: "full", pagesRequested: 45 }]), { total: 20000, deposits: [6000], duration: "أسبوع" });
check(7, "ليسانس كامل 55 ص", q("licence", [{ ...M, scope: "full", pagesRequested: 55 }]), { total: 30000 });
check(8, "تكوين 40 ص", q("formation", [{ ...M, scope: "full", pagesRequested: 40 }]), { total: 20000 });
check(9, "تكوين 60 ص", q("formation", [{ ...M, scope: "full", pagesRequested: 60 }]), { total: 30000 });
check(10, "قانون ماستر بدون تطبيقي", q("master", [{ ...M, scope: "full", pagesRequested: 90, field: "قانون", noApplied: true }]), { total: 30000, deposits: [6000], noWords: ["تطبيق", "استبيان", "SPSS"] });
check(11, "دكتوراه كاملة", q("doctorate", [{ ...M, scope: "full" }]), { total: 100000, duration: null });
check(12, "دكتوراه نظري فقط", q("doctorate", [{ ...M, scope: "theory" }]), { total: 50000 });
check(13, "دكتوراه نظري + منهجي 3 متغيرات", q("doctorate", [{ ...M, scope: "theory" }, { ...M, scope: "methodological", variablesCount: 3 }]), { total: 75000 });
check(14, "دكتوراه منهجي 5 متغيرات", q("doctorate", [{ ...M, scope: "methodological", variablesCount: 5 }]), { total: 35000, lines: [35000] });
check(15, "دكتوراه طب", q("doctorate", [{ ...M, scope: "full", field: "طب وجراحة" }]), { manual: true });
check(16, "مقال موارد بشرية", q("master", [{ service: "article", field: "موارد بشرية" }]), { total: 25000, deposits: [6000], duration: "أسبوع" });
check(17, "مقال طب/هندسة", q("master", [{ service: "article", field: "هندسة" }]), { total: 30000 });
check(18, "مقال قانون", q("master", [{ service: "article", field: "قانون" }]), { total: 35000 });
check(19, "إعادة صياغة 20 ص", q("master", [{ service: "reformulation", pagesRequested: 20 }]), { total: 8000, noWords: ["400", "للصفحة"] });
check(20, "إعادة صياغة 32 ص", q("master", [{ service: "reformulation", pagesRequested: 32 }]), { total: 12800 });
check(21, "عرض ماستر", q("master", [{ service: "ppt" }]), { total: 5000, lines: [4000, 1000], red: [true, true], deposits: [], fullPay: true });
check(22, "عرض دكتوراه", q("doctorate", [{ service: "ppt" }]), { total: 4000 });
check(23, "بحث جامعي", q("licence", [{ service: "expose" }]), { total: 1500, fullPay: true, duration: "يومان" });
check(24, "عرض لبحث جامعي", q("licence", [{ service: "exposePPT" }]), { total: 2500 });
check(25, "مشروع أولي ماستر", q("master", [{ service: "avantProjet" }]), { total: 5000, fullPay: true });
check(26, "مشروع أولي ليسانس", q("licence", [{ service: "avantProjet" }]), { total: 2000 });
check(27, "مشروع أولي دكتوراه", q("doctorate", [{ service: "avantProjet" }]), { total: 25000 });
check(28, "تنسيق دكتوراه والعمل كاملا عندنا", q("doctorate", [{ service: "formatting", wholeWorkWithUs: true }]), { total: 0, noWords: ["مجاني"] });
check(29, "تنسيق دكتوراه والعمل ليس كاملا", q("doctorate", [{ service: "formatting", wholeWorkWithUs: false }]), { total: 15000 });
check(30, "استبيان ماستر 25 عبارة", q("master", [{ ...M, scope: "full", appliedType: "questionnaire", questionnaireItems: 25 }]), { manual: true });
check(31, "ماستر الزبون يرسل كل المادة", q("master", [{ ...M, scope: "full", clientProvidesAllMaterial: true }]), { total: 20000 });
check(32, "كتاب ISBN", q("master", [{ service: "bookISBN" }]), { total: 22000, deposits: [10000], duration: "من 15 إلى 20 يوما" });
const q33 = q("master", [{ ...M, scope: "full" }, { service: "ppt" }]);
check(33, "ماستر كامل + عرض", q33, { total: 35000, lines: [30000, 4000, 1000], duration: null });
check(34, "مبلغ ينتهي بـ500 يقرب للأعلى", q("master", [{ service: "formatting", pagesRequested: 35, formattingDensity: "mid" }]), { total: 4000 });
// قواعد إضافية
check("35", "تجزئة دكتوراه 3 فصول نظرية وفصل تطبيقي", q("doctorate", [{ ...M, scope: "chapters", theoryChaptersTotal: 3, theoryChaptersRequested: 3, appliedChaptersTotal: 1, appliedChaptersRequested: 1 }]), { total: 100000 });
check("36", "فصلان من ثلاثة نظرية دكتوراه", q("doctorate", [{ ...M, scope: "chapters", theoryChaptersTotal: 3, theoryChaptersRequested: 2 }]), { total: 34000 });
check("37", "خدمة غير معروفة", q("master", [{ service: "xyz" }]), { manual: true });
check("38", "ثابتة: 1500 لا تتغير", q("licence", [{ service: "expose" }]), { lines: [1500] });
check("39", "تجاوز مستوى الخدمة: ليسانس داخل طلب ماستر", q("master", [{ ...M, scope: "full", level: "licence", pagesRequested: 40 }]), { total: 20000 });
check("40", "المراجع مع الدراسات السابقة", q("master", [{ service: "refsOnly", withPreviousStudies: true }]), { total: 10500, fullPay: true });
check("41", "تنسيق ماستر بالصفحة تقريبي", q("master", [{ service: "formatting", pagesRequested: 50, formattingDensity: "low" }]), { total: 4000 });
console.log(out.join("\n")); console.log("\nنجح " + pass + " وفشل " + fail);
process.exit(fail ? 1 : 0);
