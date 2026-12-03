import { fuzzyMatchName } from './fuzzyMatch.js';

export const REQUIRED_DOC_TYPES = [
  { key: 'buyer_id', label: 'Buyer ID Proof (Aadhaar / PAN)', weight: 15 },
  { key: 'seller_id', label: 'Seller ID Proof', weight: 15 },
  { key: 'sale_deed', label: 'Sale Deed / Title Deed', weight: 20 },
  { key: 'ec', label: 'Encumbrance Certificate (EC)', weight: 15 },
  { key: 'tax_receipt', label: 'Property Tax Receipt', weight: 10 },
  { key: 'khata_rtc', label: 'Khata / RTC / Survey Records', weight: 15 },
  { key: 'sale_agreement', label: 'Sale Agreement', weight: 10 }
];

export function evaluateApplicationVerification(application, land, documents = []) {
  const docByType = new Map();
  for (const doc of documents) {
    docByType.set(doc.doc_type, doc);
  }

  const docBreakdown = {};
  const reasons = [];
  let weightedSum = 0;

  for (const reqDoc of REQUIRED_DOC_TYPES) {
    const doc = docByType.get(reqDoc.key);
    if (!doc) {
      docBreakdown[reqDoc.key] = { label: reqDoc.label, score: 0, status: 'Missing', reason: `${reqDoc.label} missing` };
      reasons.push(`${reqDoc.label} missing`);
      continue;
    }

    const extracted = typeof doc.extracted_json === 'string'
      ? JSON.parse(doc.extracted_json || '{}')
      : (doc.extracted_json || {});
    const quality = typeof doc.quality_json === 'string'
      ? JSON.parse(doc.quality_json || '{}')
      : (doc.quality_json || {});

    let score = 70; // base score for uploaded file
    let status = 'Verified';
    let docReason = null;

    // Quality adjustment
    if (quality.ok === false && Array.isArray(quality.warnings) && quality.warnings.length > 0) {
      score -= Math.min(20, quality.warnings.length * 10);
      docReason = quality.warnings[0];
    }

    // Survey number cross-check
    if (extracted.surveyNumber && land?.survey_number) {
      if (extracted.surveyNumber.toUpperCase() === land.survey_number.toUpperCase()) {
        score += 15;
      } else {
        score -= 30;
        status = 'Rejected';
        docReason = `Survey number mismatch: found ${extracted.surveyNumber}, expected ${land.survey_number}`;
        reasons.push(`${reqDoc.label}: ${docReason}`);
      }
    }

    // Owner / Buyer name fuzzy cross-check
    const expectedName = reqDoc.key === 'buyer_id'
      ? application.buyer_name
      : (land?.current_owner || application.seller_name);

    if (extracted.ownerName && expectedName) {
      const match = fuzzyMatchName(extracted.ownerName, expectedName);
      if (match.matched) {
        score = Math.min(100, Math.round((score + match.score) / 2) + 5);
        if (match.score < 95) {
          docReason = `Fuzzy name match (${match.score}%): "${extracted.ownerName}" ≈ "${expectedName}"`;
        }
      } else {
        score = Math.min(score, match.score);
        status = 'Rejected';
        docReason = `Owner name mismatch: ${match.score}% match ("${extracted.ownerName}" vs "${expectedName}")`;
        reasons.push(`${reqDoc.label}: ${docReason}`);
      }
    } else if (doc.confidence_score > 0) {
      score = Math.max(score, Math.round(doc.confidence_score));
    }

    score = Math.max(0, Math.min(100, Math.round(score)));
    if (status !== 'Rejected' && score < 75) {
      status = 'Needs Review';
    }

    docBreakdown[reqDoc.key] = {
      label: reqDoc.label,
      score,
      status,
      reason: docReason
    };
    weightedSum += (score * reqDoc.weight) / 100;
  }

  const overallScore = Math.round(weightedSum);
  const missingCount = Object.values(docBreakdown).filter((d) => d.status === 'Missing').length;
  const rejectedCount = Object.values(docBreakdown).filter((d) => d.status === 'Rejected').length;

  let decision = 'Needs Review';
  if (rejectedCount > 0 || overallScore < 60) {
    decision = 'Rejected';
  } else if (missingCount === 0 && overallScore >= 80) {
    decision = 'Approved';
  }

  return {
    overallScore,
    decision,
    docBreakdown,
    reasons
  };
}
