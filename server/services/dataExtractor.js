/**
 * Finds key facts in document text (English, Kannada and Hindi labels), and remembers
 * exactly where each one was found so it can be highlighted for the reader.
 */
const UNIT = String.raw`(?:sq\.?\s*ft|sqft|square\s*feet|sq\.?\s*m(?:trs?|eters?|etres?)?|acres?|guntas?|cents?|hectares?)`;
const AMOUNT = String.raw`\d[\d,]*(?:\.\d+)?`;
const AREA = String.raw`${AMOUNT}\s*${UNIT}\b(?:\s*(?:,|and|&)?\s*${AMOUNT}\s*${UNIT}\b)*`;

const PATTERNS = {
  surveyNumber: [
    /(?:Survey\s*(?:No|Number|#)|Sy\.?\s*No\.?|S\.?\s*No\.?|ಸರ್ವೆ\s*(?:ನಂ|ನಂಬರ್|ಸಂಖ್ಯೆ)\.?|सर्वे\s*(?:नंबर|सं\.?))\s*[:.\-\s]*([A-Z]{0,4}[-/]?\d+(?:\s?[/-]\s?[A-Z0-9]+)*)/di,
    /\b(SY-\d+(?:\/[A-Z0-9]+)?)\b/di
  ],
  ownerName: [
    /(?:Owner(?:['’]?s)?(?:\s*Name)?|Current\s*Owner|Registered\s*Owner|Khatedar|Vendor|Seller|Executant|Name|ಖಾತೆದಾರ(?:ರ\s*ಹೆಸರು)?|ಹೆಸರು|मालिक|नाम)\s*[:.\-\s]+([A-Za-z.\s]{3,50}?)(?=\s+(?:ID|Survey|Sy\.?\s*No|S\.?No|Area|Extent|Price|Date|Document|Consideration|UID|PAN|Aadhaar|\d)|[\n,;]|$)/di
  ],
  area: [
    new RegExp(String.raw`(?:Area|Extent|Measuring|Size|ವಿಸ್ತೀರ್ಣ|क्षेत्रफल)[^\d\n]{0,24}(${AREA})`, 'di'),
    new RegExp(`(${AREA})`, 'di')
  ],
  price: [
    /(?:Consideration|Sale\s*Price|Price|Valuation|Amount|Market\s*Value|ಬೆಲೆ|कीमत)\s*[:.\-\s]*(?:₹|Rs\.?|INR|\$)?\s*(\d[\d,]*(?:\.\d+)?)/di,
    /(?:₹|Rs\.?|INR)\s*(\d[\d,]*(?:\.\d+)?)/di
  ],
  docNumber: [
    /(?:Document|Doc|Deed|Certificate|EC|Receipt|Registration|Application|ದಾಖಲೆ)\s*(?:No|Number|ಸಂಖ್ಯೆ)\b\.?\s*[:.\-]?\s*([A-Z0-9]*\d[A-Z0-9/-]{2,30})/di
  ]
};
const DATES = /\b(?:\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{4}|\d{1,2}[-/]\d{1,2}[-/]\d{2}|\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4})\b/gi;

const tidy = (s) => s.trim().replace(/\s+/g, ' ');
const CLEAN = {
  surveyNumber: (v) => v.replace(/\s+/g, '').toUpperCase(),
  ownerName: tidy,
  area: tidy,
  price: (v) => (Number(v.replace(/,/g, '')) > 0 ? v.replace(/,/g, '') : null),
  docNumber: (v) => v.toUpperCase()
};

/** Each fact with the position of its text: { ownerName: { value, start, end } } */
export function extractSpans(text) {
  const raw = String(text || '').replace(/\r/g, '\n');
  const found = {};
  for (const [field, patterns] of Object.entries(PATTERNS)) {
    for (const re of patterns) {
      const m = re.exec(raw);
      const value = m && CLEAN[field](m[1]);
      if (value) {
        const [start, end] = m.indices[1];
        found[field] = { value, start, end };
        break;
      }
    }
  }
  return found;
}

export function extractFieldsFromText(text) {
  const spans = extractSpans(text);
  const value = (f) => spans[f]?.value ?? null;
  return {
    ownerName: value('ownerName'),
    surveyNumber: value('surveyNumber'),
    area: value('area'),
    price: value('price'),
    docNumber: value('docNumber'),
    dates: [...new Set(String(text || '').match(DATES) || [])]
  };
}

const SQFT = [[/^sq\.?\s*m/i, 10.7639], [/^sq|^square/i, 1], [/^acre/i, 43560], [/^gunta/i, 1089], [/^cent/i, 435.6], [/^hect/i, 107639]];

/** "2 acres 10 guntas" and "98,010 sq.ft" become the same number, so sizes can be compared. */
export function areaInSqft(value) {
  let total = 0;
  for (const [, n, unit] of String(value || '').matchAll(new RegExp(`(${AMOUNT})\\s*(${UNIT})`, 'gi'))) {
    total += Number(n.replace(/,/g, '')) * (SQFT.find(([re]) => re.test(unit))?.[1] || 0);
  }
  return total || null;
}

/** Turns text positions into boxes on the page (fractions of its width and height). */
export function locate(tokens, start, end) {
  const hits = tokens.filter((t) => t.s < end && t.s + t.t.length > start);
  if (!hits.length) return null;
  const page = hits[0].p;
  const boxes = hits.filter((t) => t.p === page).map((t) => {
    const from = Math.max(0, start - t.s) / t.t.length;
    const to = Math.min(t.t.length, end - t.s) / t.t.length;
    const [x, y, w, h] = t.b;
    return [x + w * from, y, w * (to - from), h].map((n) => Math.round(n * 10000) / 10000);
  });
  return { page, boxes, confidence: Math.round(hits.reduce((sum, t) => sum + t.c, 0) / hits.length) };
}
