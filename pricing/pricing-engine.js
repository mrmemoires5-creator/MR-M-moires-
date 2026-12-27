/* MR_Mémoires Groupe - محرك تقدير الأسعار: دوال نقية بلا آثار جانبية.
   classify(service, order) ثم quote(order, config) يرجع كائنا واحدا يقرأ منه التقرير وتقرير Telegram. */
(function (root) {
  var RANK = { "من 15 إلى 20 يوما": 3, "أسبوع": 2, "يومان": 1 };
  var LAW = /قانون|حقوق|droit|law|juridi/i;
  var TECH = /طب|جراح|هندس|فيزياء|كيمياء|رياضيات|إعلام آلي|معلوماتية|بيولوجيا|صيدلة|علوم دقيقة|علوم الطبيعة|علوم الحياة|كهرباء|ميكانيك|مدنية|معمارية|جيولوجيا|زراعة|فلاحة|ذكاء اصطناعي|pharm|biolog|sant[ée]|v[ée]t[ée]rin|agronom|g[ée]olog|[ée]lectr|m[ée]can|g[ée]nie|architect|médec|chirurg|ing[ée]nie|informatique|math|physi|chimi|medicine|surgery|engineer/i;
  var MED = /طب|جراح|médec|chirurg|medicine|surgery/i;
  var ANALYTIC = /قانون|حقوق|تاريخ|أدب|فلسفة|لغة|شريعة|إسلامية|droit|histoire|littér|philosoph|law|history|literature/i;

  function val(cfg, key) {
    var v = cfg.memoir[key];
    return (typeof v === "string" && v.charAt(0) === "=") ? cfg.memoir[v.slice(1)] : v;
  }
  function ceilStep(x, cfg) { return Math.ceil(x / cfg.roundingStep) * cfg.roundingStep; }
  function nearestStep(x, cfg) { return Math.round(x / cfg.roundingStep) * cfg.roundingStep; }
  function no500(x, cfg) { return (x % 1000 === 500 && cfg.fixedPriceList.indexOf(x) < 0) ? x + 500 : x; }

  function classify(s, order, cfg) {
    var text = [s.field || order.field || "", s.titleText || order.titleText || ""].join(" ");
    var fieldClass = LAW.test(text) ? "law" : (TECH.test(text) ? "technical" : "easy");
    var analytic = ANALYTIC.test(text);
    var hasApplied = s.noApplied === true ? false : (s.appliedType ? true : !analytic);
    if (s.hasApplied === true) hasApplied = true;
    return { fieldClass: fieldClass, analytic: analytic, hasApplied: hasApplied,
             medicine: MED.test(s.field || order.field || "") || s.medicine === true };
  }

  /* توزيع جانب واحد على فصوله: التقريب إلى أقرب ألف، والفصل الأخير يضبط ليبقى المجموع مطابقا */
  function chapterAmount(side, total, requested, includesLast, cfg) {
    total = Math.max(1, total | 0); requested = Math.min(Math.max(1, requested | 0), total);
    if (requested === total) return side;
    var per = nearestStep(side / total, cfg), last = side - per * (total - 1);
    return includesLast ? per * (requested - 1) + last : per * requested;
  }

  function memoirLines(s, order, cfg, c, ctx) {
    var level = order.level, pages = s.pagesRequested || 0, scope = s.scope || "full", L = [];
    var isDoc = level === "doctorate", name;
    if (isDoc && c.medicine) { ctx.manual("أطروحة طب أو جراحة: لا سعر آلي، الحد الأدنى للمعلومة " + cfg.doctorate.medicineMin); return L; }
    var P, kindName = "مذكرة";
    if (isDoc) { P = cfg.doctorate.full; kindName = "أطروحة دكتوراه"; }
    else if (level === "licence" || level === "formation" || s.service === "internship") {
      var lim = level === "formation" ? cfg.memoir.formationMaxPagesAsLicence : cfg.memoir.licenceMaxPages;
      P = pages > lim ? cfg.memoir.master : val(cfg, "licence");
      kindName = s.service === "internship" ? "تقرير تربص" : (level === "formation" ? "مذكرة تكوين" : "مذكرة ليسانس");
    } else if (level === "startup") { P = val(cfg, "startup"); kindName = "ملف مؤسسة ناشئة"; }
    else if (level === "ts" || level === "paramedical") { P = val(cfg, "ts"); kindName = "مذكرة"; }
    else { P = cfg.memoir.master; kindName = "مذكرة ماستر"; }
    var isMasterLike = level === "master" || level === "ts" || level === "paramedical" || level === "startup";

    if (!isDoc && level === "master" && s.clientProvidesAllMaterial) { P = cfg.memoir.masterWritingOnly; ctx.assume("الزبون يرسل كل المادة ونحن نكتب فقط"); }
    if (!isDoc && isMasterLike && c.hasApplied && s.appliedType === "questionnaire" && s.questionnaireItems > cfg.memoir.masterQuestionnaireMaxItems) {
      ctx.manual("استبيان فيه أكثر من " + cfg.memoir.masterQuestionnaireMaxItems + " عبارة: يسعر التطبيقي كدكتوراه بعد مراجعة يدوية"); return L;
    }
    var theory, applied;
    if (isDoc) { theory = cfg.doctorate.theory; applied = cfg.doctorate.applied; }
    else if (level === "licence" || level === "formation") {
      if (P === val(cfg, "licence")) { theory = cfg.memoir.licenceSplit.theory; applied = P - theory; }
      else { theory = nearestStep(P * cfg.memoir.split.theory, cfg); applied = P - theory; }
    } else { theory = nearestStep(P * cfg.memoir.split.theory, cfg); applied = P - theory; }

    var full = (isDoc ? kindName : kindName + " كاملة");
    var base = no500(P, cfg);
    function deposits(th, ap) {
      if (level === "licence" || level === "formation") ctx.deposit("تسبيق قبل بدء المذكرة", cfg.deposit);
      else { if (th) ctx.deposit("تسبيق قبل بدء الجزء النظري", cfg.deposit); if (ap) ctx.deposit("تسبيق قبل بدء الجزء التطبيقي", cfg.deposit) }
    }
    if (scope === "full") {
      L.push({ label: isDoc ? "أطروحة دكتوراه كاملة" : kindName + " كاملة", amount: base, red: false, kind: "work" });
      deposits(true, c.hasApplied);
      if (level === "master" && pages > cfg.memoir.masterExtraPagesThreshold)
        L.push({ label: "يتجاوز " + cfg.memoir.masterExtraPagesThreshold + " صفحة", amount: cfg.memoir.masterExtraPagesFee, red: true, kind: "extra" });
      if (!isMasterLike && !isDoc && (level === "licence") && P === cfg.memoir.master) ctx.assume("ليسانس فوق " + cfg.memoir.licenceMaxPages + " صفحة يسعر كماستر");
      if (!isDoc && (level === "licence" || level === "formation") && P !== cfg.memoir.master) ctx.duration("أسبوع");
    } else if (scope === "theory") {
      var t = c.hasApplied ? theory : base;
      L.push({ label: (isDoc ? "الجزء النظري من الأطروحة" : "الجزء النظري من " + kindName), amount: t, red: false, kind: "work" }); deposits(true, false);
    } else if (scope === "applied") {
      if (!c.hasApplied) { ctx.manual("طلب جزء تطبيقي لعمل نظري تحليلي"); return L; }
      L.push({ label: (isDoc ? "الجزء التطبيقي من الأطروحة" : "الجزء التطبيقي من " + kindName), amount: applied, red: false, kind: "work" }); deposits(false, true);
    } else if (scope === "chapters") {
      var tt = s.theoryChaptersTotal || s.chaptersTotal || 0, ta = s.appliedChaptersTotal || 0;
      var tr = s.theoryChaptersRequested || 0, ar = s.appliedChaptersRequested || 0;
      if (!tt && !ta) { ctx.manual("عدد الفصول غير محدد"); return L; }
      var tSide = c.hasApplied ? theory : base;
      if (tr) { L.push({ label: "فصول نظرية (" + tr + " من " + tt + ")", amount: chapterAmount(tSide, tt, tr, !!s.theoryIncludesLast, cfg), red: false, kind: "work" }); ctx.deposit("تسبيق قبل بدء الجزء النظري", cfg.deposit) }
      if (ar && c.hasApplied) { L.push({ label: "فصول تطبيقية (" + ar + " من " + ta + ")", amount: chapterAmount(applied, ta, ar, !!s.appliedIncludesLast, cfg), red: false, kind: "work" }); if (!(level === "licence" || level === "formation")) ctx.deposit("تسبيق قبل بدء الجزء التطبيقي", cfg.deposit) }
      if ((level === "licence" || level === "formation") && L.length) { ctx.deposits.length = 0; ctx.deposit("تسبيق قبل بدء المذكرة", cfg.deposit) }
    } else if (scope === "methodological") {
      if (!isDoc) { ctx.manual("فصل منهجي خارج الدكتوراه"); return L; }
      var vars = s.variablesCount || 0, extra = Math.max(0, vars - cfg.doctorate.freeVariables) * cfg.doctorate.extraVariable;
      L.push({ label: "الفصل المنهجي: مقدمة عامة وإشكالية ودراسات سابقة", amount: cfg.doctorate.methodologicalChapter + extra, red: false, kind: "work" }); ctx.deposit("تسبيق قبل بدء العمل", cfg.deposit);
    } else if (scope === "intro_conclusion") {
      if (!isDoc) { ctx.manual("مقدمة وخاتمة عامة خارج الدكتوراه"); return L; }
      L.push({ label: "مقدمة عامة وخاتمة عامة", amount: cfg.doctorate.introConclusion, red: false, kind: "work" }); ctx.deposit("تسبيق قبل بدء العمل", cfg.deposit);
    } else { ctx.manual("نطاق غير معروف: " + scope); }
    return L;
  }

  function serviceLines(s, order, cfg, ctx) {
    var type = s.service, c = classify(s, order, cfg), lv = order.level, isDoc = lv === "doctorate", L = [], pages = s.pagesRequested || 0;
    var dep = function (label) { ctx.deposit(label || "تسبيق قبل بدء العمل", cfg.deposit) };
    function one(label, amount, opts) { opts = opts || {}; L.push({ label: label, amount: amount, red: !!opts.red, kind: opts.kind || "work" }); }
    switch (type) {
      case "memoir": case "internship": return memoirLines(s, order, cfg, c, ctx);
      case "chapter":
        one("فصل من المذكرة", pages > 25 ? cfg.chapter.over25Pages : cfg.chapter.upTo25Pages); dep(); break;
      case "article":
        one("مقال علمي", c.fieldClass === "law" ? cfg.article.lawMax : (c.fieldClass === "technical" ? cfg.article.technical : cfg.article.easy)); dep(); ctx.duration("أسبوع"); break;
      case "articleReview": one("مراجعة مقال كتبه الزبون", cfg.article.reviewOfClientArticle); dep(); ctx.duration("أسبوع"); break;
      case "reformulation": {
        if (!pages) { ctx.manual("عدد صفحات إعادة الصياغة غير محدد"); break }
        var r = Math.max(cfg.article.reformulation.upTo20Pages, pages * cfg.article.reformulation.perPageInternal);
        one("إعادة صياغة", no500(r, cfg)); dep(); ctx.duration("أسبوع"); break }
      case "humanization": one("أنسنة النص", cfg.article.humanization); dep(); break;
      case "resubmission": one("إعادة تقديم المقال بعد ملاحظات المجلة", cfg.article.resubmission); dep(); break;
      case "conference": one("مداخلة في ملتقى علمي", cfg.article.conferencePaper); dep(); ctx.duration("أسبوع"); break;
      case "conferencePPT": one("عرض تقديمي للمداخلة", cfg.article.conferencePPT); ctx.full(); break;
      case "ppt":
        if (isDoc) {
          one("عرض تقديمي للمناقشة", cfg.doctorate.ppt, { red: true });
          if (s.hasSummary && !s.wholeWorkWithUs) one("ملخص الأطروحة", cfg.doctorate.pptSummary, { red: true });
        } else { one("عرض تقديمي", cfg.presentation.pptMasterLicenceTS, { red: true }); one("ملخص المذكرة", cfg.presentation.summaryForPPT, { red: true }); }
        ctx.full(); ctx.duration("يومان"); break;
      case "expose": one("بحث جامعي", cfg.presentation.expose); ctx.full(); ctx.duration("يومان"); break;
      case "exposePPT": one("عرض تقديمي لبحث جامعي", cfg.presentation.exposePPT); ctx.full(); ctx.duration("يومان"); break;
      case "poster": one("ملصق علمي", cfg.presentation.poster); ctx.full(); break;
      case "avantProjet":
        if (isDoc) { one("مشروع أولي للدكتوراه", cfg.doctorate.avantProjet); dep() }
        else { one("مشروع أولي", (lv === "master" || lv === "ts" || lv === "paramedical" || lv === "startup") ? cfg.avantProjet.master : cfg.avantProjet.licence); ctx.full() }
        break;
      case "planOnly": one("خطة البحث", cfg.planOnly); ctx.full(); break;
      case "planRefsQuestionnaire": one("خطة ومراجع واستبيان", cfg.planRefsQuestionnaire); ctx.full(); break;
      case "refsOnly":
        one("المراجع", cfg.refsOnly + (s.withPreviousStudies ? cfg.previousStudies : 0)); ctx.full(); break;
      case "stats":
        one("تحليل إحصائي", cfg.stats.basic); dep();
        if (!s.questionnaireItems || !s.respondents) ctx.manual("عدد الأسئلة أو المستجوبين غير محدد");
        else if (s.questionnaireItems > cfg.stats.maxQuestions || s.respondents > cfg.stats.maxRespondents) ctx.manual("حجم التحليل الإحصائي يتجاوز الحد الأساسي، يحدد السعر بعد المراجعة");
        break;
      case "questionnaire": one("استبيان", isDoc ? cfg.questionnaire.doctorate : cfg.questionnaire.master); ctx.full(); break;
      case "formatting": {
        if (s.wholeWorkWithUs) { one("التنسيق النهائي ضمن العمل", 0, { kind: "included" }); break }
        if (isDoc) { one("التنسيق النهائي", cfg.doctorate.formattingFlat); ctx.full(); break }
        var per = { low: cfg.formatting.perPageLow, mid: cfg.formatting.perPageMid, high: cfg.formatting.perPageHigh }[s.formattingDensity || "high"];
        if (!pages) { ctx.manual("عدد صفحات التنسيق غير محدد"); break }
        one("التنسيق النهائي", no500(per * pages, cfg), { kind: "from" }); ctx.full(); ctx.approx(); break }
      case "translation": if (!pages) { ctx.manual("عدد صفحات الترجمة غير محدد"); break } one("ترجمة علمية", no500(pages * cfg.translationPerPage, cfg)); dep(); break;
      case "thesisSummary": one("ملخص الأطروحة", cfg.thesisSummary); ctx.full(); break;
      case "pedagogicImages":
        if ((s.imagesCount || 0) > cfg.pedagogicImages.maxImages) { ctx.manual("عدد الصور يتجاوز " + cfg.pedagogicImages.maxImages); break }
        one("إضافة صور مع مراجعها", cfg.pedagogicImages.price); ctx.full(); break;
      case "pedagogicBook": one("مؤلف أو مطبوعة بيداغوجية", cfg.pedagogicBook + (s.withISBN ? cfg.pedagogicISBNOption : 0)); dep(); ctx.duration("أسبوع"); break;
      case "bookISBN": one("تحويل إلى كتاب برقم ISBN", cfg.book.isbn); ctx.deposit("تسبيق كتاب ISBN", cfg.depositISBN); ctx.duration("من 15 إلى 20 يوما"); ctx.note("4 نسخ للمكتبة الوطنية و2 للمؤلف"); break;
      case "isbnOnly": one("رقم ISBN مع الشهادة", cfg.book.isbnNumberOnly); ctx.deposit("تسبيق كتاب ISBN", cfg.depositISBN); break;
      case "bookUpdate": one("تحيين الكتاب", cfg.book.update); dep(); break;
      case "fullReview": if (!pages) { ctx.manual("عدد صفحات المراجعة غير محدد"); break } one("مراجعة شاملة", pages * cfg.doctorate.fullReviewPerPage); dep(); break;
      case "chapterRewrite": one("تكملة أو إعادة كتابة فصل", cfg.doctorate.chapterRewrite); dep(); break;
      case "clientWrittenTheoryTreatment": one("معالجة جانب نظري كتبه الزبون", cfg.doctorate.clientWrittenTheoryTreatment); dep(); break;
      case "reformulationFull": {
        if (!pages) { ctx.manual("عدد الصفحات غير محدد"); break }
        one("إعادة صياغة الأطروحة", ceilStep(pages / cfg.doctorate.reformulationFull.pages * cfg.doctorate.reformulationFull.price, cfg)); dep(); break }
      case "l3Summaries": one("ملخصات دروس", cfg.other.l3Summaries); dep(); break;
      case "webPlatform": one("منصة ويب بسيطة", cfg.other.webPlatform); dep(); break;
      default: ctx.manual("خدمة غير معروفة: " + type);
    }
    return L;
  }

  function quote(order, cfg) {
    cfg = cfg || (typeof module !== "undefined" ? require("./pricing-config.js") : root.PRICING);
    var approx = false, lines = [], deposits = [], redNotes = [], assumptions = [], notes = [], durs = [], fullPay = false, manual = { needed: false, reason: "" };
    (order.services || []).forEach(function (s, idx) {
      var ctx = {
        deposits: deposits,
        deposit: function (label, amount) { deposits.push({ label: label, amount: amount, service: idx }) },
        full: function () { fullPay = true; s.__full = true },
        approx: function () { approx = true },
        duration: function (d) { durs.push(d) },
        assume: function (t) { assumptions.push(t) },
        note: function (t) { notes.push(t) },
        manual: function (r) { manual.needed = true; manual.reason = manual.reason ? manual.reason + "؛ " + r : r }
      };
      var o2 = s.level ? Object.assign({}, order, { level: s.level }) : order;
      serviceLines(s, o2, cfg, ctx).forEach(function (l) { l.key = s.key !== undefined ? s.key : idx; lines.push(l) });
    });
    var total = lines.reduce(function (a, l) { return a + l.amount }, 0);
    // التقسيم الأخير: لا تسبيق يساوي نصف السعر
    deposits.forEach(function (d) { if (total > 0 && d.amount * 2 === total) assumptions.push("التسبيق يساوي نصف السعر: يراجع") });
    var twoSided = deposits.some(function (d) { return /النظري/.test(d.label) }) && deposits.some(function (d) { return /التطبيقي/.test(d.label) });
    if (twoSided) redNotes.push("تسبيق " + cfg.deposit + " دج قبل بدء الجزء النظري وقبل بدء الجزء التطبيقي");
    if (lines.some(function (l) { return l.red && /عرض تقديمي|ملخص/.test(l.label) })) redNotes.push("العرض التقديمي وملخصه: دفع كامل قبل بدء العمل");
    lines.forEach(function (l) { if (l.kind === "extra") redNotes.push(l.label + ": مبلغ إضافي خارج الاتفاق الأول") });
    var duration = durs.sort(function (a, b) { return (RANK[b] || 0) - (RANK[a] || 0) })[0] || null;
    // لا مدة لماستر أو تقني سام أو دكتوراه حتى مع خدمات أخرى في الطلب نفسه
    var lvl = order.level;
    if ((lvl === "master" || lvl === "ts" || lvl === "doctorate") && (order.services || []).some(function (s) { return s.service === "memoir" })) duration = null;
    return {
      lines: lines, total: total, deposits: deposits, redNotes: redNotes,
      durationText: duration, notes: notes, fullPayment: fullPay && !deposits.length,
      manualReview: manual, assumptions: assumptions, approx: approx
    };
  }
  var API = { classify: classify, quote: quote };
  if (typeof module !== "undefined" && module.exports) module.exports = API; else root.PricingEngine = API;
})(typeof window !== "undefined" ? window : globalThis);
