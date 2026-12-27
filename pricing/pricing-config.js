/* MR_Mémoires Groupe - ملف الإعدادات الوحيد للأسعار والنسب والعتبات.
   كل تغيير في سعر أو قاعدة يتم هنا فقط. الرموز "=master" و"=licence" تعني الإحالة على سعر آخر داخل memoir. */
(function (root) {
  var PRICING = {
    deposit: 6000,
    depositISBN: 10000,
    roundingStep: 1000,

    memoir: {
      master: 30000,
      ts: "=master",
      startup: "=master",
      licence: 20000,
      licenceMaxPages: 50,
      formationMaxPagesAsLicence: 50,
      internshipReport: "=licence",
      masterExtraPagesThreshold: 120,
      masterExtraPagesFee: 10000,
      masterWritingOnly: 20000,
      masterQuestionnaireMaxItems: 20,
      split: { theory: 3 / 7, applied: 4 / 7 },
      licenceSplit: { theory: 5000, applied: 15000 }
    },
    chapter: { upTo25Pages: 6000, over25Pages: 8000 },

    doctorate: {
      full: 100000,
      theory: 50000,
      applied: 50000,
      methodologicalChapter: 25000,
      extraVariable: 5000,
      freeVariables: 3,
      introConclusion: 15000,
      formattingFlat: 15000,
      ppt: 4000,
      pptSummary: 4000,
      avantProjet: 25000,
      fullReviewPerPage: 150,
      chapterRewrite: 20000,
      clientWrittenTheoryTreatment: 40000,
      reformulationFull: { pages: 250, price: 80000 },
      medicineMin: 130000
    },

    article: {
      easy: 25000,
      technical: 30000,
      lawMax: 35000,
      reviewOfClientArticle: 25000,
      reformulation: { upTo20Pages: 8000, perPageInternal: 400 },
      humanization: 5000,
      resubmission: 15000,
      conferencePaper: 15000,
      conferencePPT: 4500
    },

    presentation: {
      pptMasterLicenceTS: 4000, summaryForPPT: 1000,
      expose: 1500, exposePPT: 2500,
      poster: 2000
    },

    avantProjet: { master: 5000, licence: 2000 },
    planOnly: 1500,
    planRefsQuestionnaire: 12000,
    refsOnly: 8000, previousStudies: 2500,
    stats: { basic: 10000, maxQuestions: 15, maxRespondents: 50 },
    questionnaire: { master: 3000, doctorate: 6000 },
    formatting: { perPageLow: 80, perPageMid: 100, perPageHigh: 120 },
    translationPerPage: 200,
    thesisSummary: 4000,
    pedagogicImages: { price: 3000, maxImages: 15 },
    pedagogicBook: 35000, pedagogicISBNOption: 10000,
    book: { isbn: 22000, isbnNumberOnly: 10000, update: 12000 },

    /* خدمات موجودة في المنصة وغير مذكورة في دليل الأسعار الأساسي، تبقى بسعرها السابق */
    other: { l3Summaries: 8000, webPlatform: 20000 },

    fixedPriceList: [1500, 2500, 4500, 10500]  /* 10500 = المراجع 8000 + الدراسات السابقة 2500 */
  };
  if (typeof module !== "undefined" && module.exports) module.exports = PRICING;
  else root.PRICING = PRICING;
})(typeof window !== "undefined" ? window : globalThis);
