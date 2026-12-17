/**
 * Lightweight rule/keyword-based Document Classifier.
 * Identifies the likely statutory document type from OCR text and filename,
 * warning if a user uploads the wrong document into the wrong slot.
 */

const DOC_RULES = [
  {
    type: 'ec',
    label: 'Encumbrance Certificate (EC)',
    keywords: ['encumbrance', 'form 15', 'form 16', 'nil encumbrance', 'mortgage', 'lien', 'ಋಣಭಾರ']
  },
  {
    type: 'sale_deed',
    label: 'Sale Deed / Title Deed',
    keywords: ['sale deed', 'title deed', 'conveyance', 'vendor', 'vendee', 'schedule of property', 'ಕ್ರಯಪತ್ರ']
  },
  {
    type: 'tax_receipt',
    label: 'Property Tax Receipt',
    keywords: ['tax receipt', 'property tax', 'bbmp', 'municipal tax', 'sas', 'financial year', 'ತೆರಿಗೆ']
  },
  {
    type: 'khata_rtc',
    label: 'Khata / RTC / Survey Records',
    keywords: ['khata', 'rtc', 'pahani', 'mutation', 'hissa', 'bhoomi', 'ಪಹಣಿ', 'ಖಾತೆ', 'ಸರ್ವೆ']
  },
  {
    type: 'sale_agreement',
    label: 'Sale Agreement',
    keywords: ['sale agreement', 'agreement to sell', 'earnest money', 'advance paid', 'ಒಪ್ಪಂದ']
  },
  {
    type: 'buyer_id',
    label: 'ID Proof (Aadhaar / PAN)',
    keywords: ['aadhaar', 'uidai', 'pan', 'income tax department', 'permanent account', 'govt of india', 'ind-uid']
  }
];

export function classifyDocument(ocrText = '', fileName = '', requestedSlot = null) {
  const haystack = `${fileName} ${ocrText}`.toLowerCase();
  let bestType = null;
  let bestScore = 0;

  for (const rule of DOC_RULES) {
    let hits = 0;
    for (const kw of rule.keywords) {
      if (haystack.includes(kw)) hits++;
    }
    const score = Math.min(98, hits * 28);
    if (score > bestScore) {
      bestScore = score;
      bestType = rule.type;
    }
  }

  if (!bestType || bestScore < 25) {
    return {
      detectedType: requestedSlot || 'unknown',
      confidence: 0,
      matchesRequestedSlot: true,
      warning: null
    };
  }

  // Treat buyer_id and seller_id as compatible ID-proof class
  const isIdMatch =
    bestType === 'buyer_id' && (requestedSlot === 'buyer_id' || requestedSlot === 'seller_id');
  const matchesRequestedSlot = !requestedSlot || bestType === requestedSlot || isIdMatch;

  const detectedLabel = DOC_RULES.find((r) => r.type === bestType)?.label || bestType;
  const warning = matchesRequestedSlot
    ? null
    : `Document looks like "${detectedLabel}" (${bestScore}% confidence), but was uploaded to "${requestedSlot}". Please check if this is the right slot.`;

  return {
    detectedType: bestType,
    detectedLabel,
    confidence: bestScore,
    matchesRequestedSlot,
    warning
  };
}
