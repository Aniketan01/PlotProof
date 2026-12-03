import { fuzzyMatchName } from './fuzzyMatch.js';
import {
  checkDuplicateSale,
  checkDocumentExpiry,
  checkPriceSanity,
  calculateFraudRisk
} from './fraudRules.js';

export const REQUIRED_DOC_TYPES = [
  { key: 'buyer_id', label: 'Buyer ID Proof (Aadhaar / PAN)', weight: 15 },
  { key: 'seller_id', label: 'Seller ID Proof', weight: 15 },
  { key: 'sale_deed', label: 'Sale Deed / Title Deed', weight: 20 },
  { key: 'ec', label: 'Encumbrance Certificate (EC)', weight: 15 },
  { key: 'tax_receipt', label: 'Property Tax Receipt', weight: 10 },
  { key: 'khata_rtc', label: 'Khata / RTC / Survey Records', weight: 15 },
  { key: 'sale_agreement', label: 'Sale Agreement', weight: 10 }
];

export function evaluateApplicationVerification(application, land, documents = [], options = {}) {
  const { db = null, now = new Date() } = options;
  const docByType = new Map();
  for (const doc of documents) {
    docByType.set(doc.doc_type, doc);
  }

  const docBreakdown = {};
  const reasons = [];
  let weightedSum = 0;
  let nameMismatchCount = 0;
  let expiredDocCount = 0;
  let tamperHintsCount = 0;
  let duplicateHashCount = 0;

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
    const tamperHints = typeof doc.tamper_hints_json === 'string'
      ? JSON.parse(doc.tamper_hints_json || '[]')
      : (doc.tamper_hints_json || []);

    let score = 70; // base score for uploaded file
    let status = 'Verified';
    let docReason = null;

    if (quality.ok === false && Array.isArray(quality.warnings) && quality.warnings.length > 0) {
      score -= Math.min(20, quality.warnings.length * 10);
      docReason = quality.warnings[0];
    }

    if (tamperHints.length > 0) {
      tamperHintsCount += tamperHints.length;
      score -= 15;
      docReason = tamperHints[0];
      reasons.push(`${reqDoc.label}: ${tamperHints[0]}`);
    }

    if (doc.duplicate_hash_flag) {
      duplicateHashCount++;
      score -= 20;
      docReason = 'Duplicate file hash detected';
      reasons.push(`${reqDoc.label}: Duplicate file hash detected`);
    }

    // Expiry rules for EC & Tax Receipt
    const expiry = checkDocumentExpiry(reqDoc.key, extracted, doc.ocr_text || '', now);
    if (!expiry.valid) {
      expiredDocCount++;
      score -= 30;
      status = 'Rejected';
      docReason = expiry.reason;
      reasons.push(`${reqDoc.label}: ${expiry.reason}`);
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
        if (match.score < 95 && !docReason) {
          docReason = `Fuzzy name match (${match.score}%): "${extracted.ownerName}" ≈ "${expectedName}"`;
        }
      } else {
        nameMismatchCount++;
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

  // Duplicate sale check
  const dupCheck = db
    ? checkDuplicateSale(db, application, land)
    : { isDuplicate: land?.status === 'Transferred', signals: land?.status === 'Transferred' ? [`Duplicate sale detected: ${application.survey_number} already Transferred`] : [] };
  for (const s of dupCheck.signals) reasons.push(s);

  // Price sanity check
  const priceCheck = checkPriceSanity(application.agreed_price_inr, land?.guidance_value_inr);
  if (!priceCheck.ok && priceCheck.warning) {
    reasons.push(priceCheck.warning);
  }

  // Prior rejected history
  let rejectedHistoryCount = 0;
  if (db && application.buyer_national_id) {
    rejectedHistoryCount = db.prepare(`
      SELECT COUNT(*) as cnt FROM applications
      WHERE buyer_national_id = ? AND id != ? AND decision = 'Rejected'
    `).get(application.buyer_national_id, application.id).cnt;
  }

  const fraud = calculateFraudRisk({
    isDuplicate: dupCheck.isDuplicate,
    priceAnomaly: !priceCheck.ok,
    nameMismatchCount,
    rejectedHistoryCount,
    tamperHintsCount,
    duplicateHashCount,
    expiredDocCount
  });

  const overallScore = Math.round(weightedSum);
  const missingCount = Object.values(docBreakdown).filter((d) => d.status === 'Missing').length;
  const rejectedCount = Object.values(docBreakdown).filter((d) => d.status === 'Rejected').length;

  let decision = 'Needs Review';
  if (dupCheck.isDuplicate || rejectedCount > 0 || overallScore < 60) {
    decision = 'Rejected';
  } else if (missingCount === 0 && overallScore >= 80 && fraud.riskLevel !== 'High') {
    decision = 'Approved';
  }

  return {
    overallScore,
    decision,
    docBreakdown,
    reasons,
    riskLevel: fraud.riskLevel,
    riskScore: fraud.riskScore,
    riskSignals: fraud.signals
  };
}
