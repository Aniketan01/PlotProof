/**
 * Phase 2 Fraud Prevention & Statutory Rules:
 * - Duplicate sale detection
 * - Document expiry (EC <= 30 days, Tax Receipt current financial year)
 * - Guidance-value price sanity check
 * - Combined Fraud Risk Score (Low / Medium / High)
 */

export function checkDuplicateSale(db, application, land) {
  const signals = [];
  if (land?.status === 'Transferred') {
    signals.push(`Duplicate sale detected: Survey number ${application.survey_number} is already Transferred`);
  }

  const otherActive = db.prepare(`
    SELECT a.id, a.status FROM applications a JOIN lands l ON l.id = a.land_id
    WHERE UPPER(REPLACE(a.survey_number, ' ', '')) = UPPER(REPLACE(?, ' ', '')) AND a.id != ?
      AND a.status IN ('Submitted', 'Needs Review', 'More Documents Requested', 'Approved')
      AND (l.id = ? OR (COALESCE(l.village, '') != '' AND LOWER(l.village) = LOWER(?) AND LOWER(l.taluk) = LOWER(?) AND l.district = ?))
  `).all(application.survey_number, application.id, land?.id || application.land_id || '', land?.village || '', land?.taluk || '', land?.district || '');

  if (otherActive.length > 0) {
    signals.push(
      `Duplicate sale detected: Survey number ${application.survey_number} is active in ${otherActive.map((a) => a.id).join(', ')}`
    );
  }

  return { isDuplicate: signals.length > 0, signals };
}

export function getCurrentFinancialYear(now = new Date()) {
  const year = now.getFullYear();
  const month = now.getMonth() + 1; // 1-12
  const startYear = month >= 4 ? year : year - 1;
  return {
    startYear,
    endYear: startYear + 1,
    label: `${startYear}-${String(startYear + 1).slice(-2)}`,
    startDate: new Date(Date.UTC(startYear, 3, 1)),
    endDate: new Date(Date.UTC(startYear + 1, 2, 31, 23, 59, 59))
  };
}

function parseFlexibleDate(str) {
  if (!str) return null;
  const iso = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (iso) return new Date(Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])));
  const dmy = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmy) return new Date(Date.UTC(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1])));
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function checkDocumentExpiry(docType, extracted = {}, ocrText = '', now = new Date()) {
  const maxEcDays = Number(process.env.EC_MAX_AGE_DAYS || 30);
  const dates = Array.isArray(extracted.dates) ? extracted.dates : [];

  if (docType === 'ec') {
    if (dates.length === 0) {
      return { valid: false, reason: 'EC issue date not detected; cannot verify 30-day validity' };
    }
    const parsedDates = dates.map(parseFlexibleDate).filter(Boolean);
    if (parsedDates.length === 0) {
      return { valid: false, reason: 'EC date format unrecognized' };
    }
    const latest = new Date(Math.max(...parsedDates.map((d) => d.getTime())));
    const ageDays = Math.floor((now.getTime() - latest.getTime()) / (1000 * 60 * 60 * 24));
    if (ageDays > maxEcDays) {
      return { valid: false, reason: `EC expired: ${ageDays} days old (max allowed: ${maxEcDays} days)` };
    }
    return { valid: true, ageDays };
  }

  if (docType === 'tax_receipt') {
    const fy = getCurrentFinancialYear(now);
    const fyMatch = String(ocrText || '').includes(fy.label) || String(ocrText || '').includes(`${fy.startYear}-${fy.endYear}`);
    if (fyMatch) return { valid: true, financialYear: fy.label };

    const parsedDates = dates.map(parseFlexibleDate).filter(Boolean);
    const inCurrentFy = parsedDates.some((d) => d >= fy.startDate && d <= fy.endDate);
    if (!inCurrentFy) {
      return {
        valid: false,
        reason: `Property tax receipt is not for current financial year (${fy.label})`
      };
    }
    return { valid: true, financialYear: fy.label };
  }

  return { valid: true };
}

export function checkPriceSanity(agreedPriceInr, guidanceValueInr) {
  if (!agreedPriceInr || !guidanceValueInr) {
    return { ok: true, deviationPct: 0, warning: null };
  }
  const diffPct = Math.round(((agreedPriceInr - guidanceValueInr) / guidanceValueInr) * 100);
  if (diffPct < -25) {
    return {
      ok: false,
      deviationPct: diffPct,
      warning: `Price anomaly: Sale price ₹${agreedPriceInr.toLocaleString()} is ${Math.abs(diffPct)}% below guidance value ₹${guidanceValueInr.toLocaleString()}`
    };
  }
  if (diffPct > 100) {
    return {
      ok: false,
      deviationPct: diffPct,
      warning: `Price anomaly: Sale price ₹${agreedPriceInr.toLocaleString()} is ${diffPct}% above guidance value`
    };
  }
  return { ok: true, deviationPct: diffPct, warning: null };
}

export function calculateFraudRisk({
  isDuplicate = false,
  priceAnomaly = false,
  nameMismatchCount = 0,
  rejectedHistoryCount = 0,
  isNewAccount = false,
  tamperHintsCount = 0,
  duplicateHashCount = 0,
  expiredDocCount = 0
}) {
  let riskScore = 0;
  const signals = [];

  if (isDuplicate) {
    riskScore += 45;
    signals.push('Duplicate survey number in active/transferred record (+45)');
  }
  if (priceAnomaly) {
    riskScore += 25;
    signals.push('Sale price deviates significantly from guidance value (+25)');
  }
  if (nameMismatchCount > 0) {
    const pts = Math.min(35, nameMismatchCount * 20);
    riskScore += pts;
    signals.push(`Name mismatch on ${nameMismatchCount} document(s) (+${pts})`);
  }
  if (rejectedHistoryCount > 0) {
    const pts = Math.min(30, rejectedHistoryCount * 15);
    riskScore += pts;
    signals.push(`Buyer has ${rejectedHistoryCount} prior rejected application(s) (+${pts})`);
  }
  if (isNewAccount) {
    riskScore += 10;
    signals.push('Newly created buyer account (+10)');
  }
  if (tamperHintsCount > 0) {
    const pts = Math.min(25, tamperHintsCount * 15);
    riskScore += pts;
    signals.push(`PDF metadata tamper hint detected (+${pts})`);
  }
  if (duplicateHashCount > 0) {
    riskScore += 20;
    signals.push('Duplicate file hash detected across uploads (+20)');
  }
  if (expiredDocCount > 0) {
    riskScore += 15;
    signals.push(`Expired EC or outdated tax receipt (+15)`);
  }

  riskScore = Math.min(100, riskScore);
  const riskLevel = riskScore >= 60 ? 'High' : riskScore >= 25 ? 'Medium' : 'Low';
  return { riskLevel, riskScore, signals };
}
