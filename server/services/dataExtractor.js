/**
 * Extracts structured land record fields (ownerName, surveyNumber, area, price, dates)
 * from messy OCR text in English, Kannada, and Hindi.
 */

export function extractFieldsFromText(text) {
  const raw = String(text || '');
  const clean = raw.replace(/\r/g, '\n');

  // 1. Survey Number
  const surveyPatterns = [
    /(?:Survey\s*(?:No|Number|#)|S\.?\s*No\.?|ಸರ್ವೆ\s*ನಂ\.?|सर्वे\s*(?:नंबर|सं\.?))\s*[:.\-\s]*([A-Z]{0,4}[-/]?\d+(?:[/-][A-Z0-9]+)*)/i,
    /\b(SY-\d+(?:\/[A-Z0-9]+)?)\b/i
  ];
  let surveyNumber = null;
  for (const pat of surveyPatterns) {
    const m = clean.match(pat);
    if (m && m[1]) {
      surveyNumber = m[1].trim().toUpperCase();
      break;
    }
  }

  // 2. Owner / Party Name
  const ownerPatterns = [
    /(?:Owner(?:\s*Name)?|Current\s*Owner|Registered\s*Owner|Khatedar|Vendor|Seller|Executant|Name|ಖಾತೆದಾರ(?:ರ\s*ಹೆಸರು)?|ಹೆಸರು|मालिक|नाम)\s*[:.\-\s]+([A-Za-z.\s]{3,50}?)(?=\s+(?:ID|Survey|S\.?No|Area|Price|Date|Consideration|UID|PAN|Aadhaar|\d)|[\n,;]|$)/i
  ];
  let ownerName = null;
  for (const pat of ownerPatterns) {
    const m = clean.match(pat);
    if (m && m[1]) {
      ownerName = m[1].trim().replace(/\s+/g, ' ');
      break;
    }
  }

  // 3. Area
  const areaMatch = clean.match(/([\d,]+(?:\.\d+)?)\s*(sq\.?\s*ft|sqft|square\s*feet|acres?|gunta|guntas|cents?|hectares?)/i);
  const area = areaMatch ? `${areaMatch[1]} ${areaMatch[2]}`.replace(/\s+/g, ' ').trim() : null;

  // 4. Price / Consideration
  const pricePatterns = [
    /(?:Consideration|Sale\s*Price|Price|Valuation|Amount|Market\s*Value|ಬೆಲೆ|कीमत)\s*[:.\-\s]*(?:₹|Rs\.?|INR|\$)?\s*([\d,]+(?:\.\d+)?)/i,
    /(?:₹|Rs\.?|INR)\s*([\d,]+(?:\.\d+)?)/i
  ];
  let price = null;
  for (const pat of pricePatterns) {
    const m = clean.match(pat);
    if (m && m[1]) {
      const numeric = m[1].replace(/,/g, '');
      if (Number(numeric) > 0) {
        price = numeric;
        break;
      }
    }
  }

  // 5. Dates (YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY, DD Mon YYYY)
  const dateMatches = clean.match(
    /\b(?:\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{2,4}|\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4})\b/gi
  ) || [];

  return {
    ownerName,
    surveyNumber,
    area,
    price,
    dates: [...new Set(dateMatches)]
  };
}
