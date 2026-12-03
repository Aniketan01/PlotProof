import { describe, it, expect } from 'vitest';
import { Jimp } from 'jimp';
import { fuzzyMatchName } from '../server/services/fuzzyMatch.js';
import { extractFieldsFromText } from '../server/services/dataExtractor.js';
import { checkImageQuality } from '../server/services/imageQuality.js';
import { resolveOcrLanguage, detectScriptsInText } from '../server/services/ocrService.js';
import { evaluateApplicationVerification } from '../server/services/verificationEngine.js';

describe('Phase 1 — Fuzzy Name Matching', () => {
  it('matches "Ramesh K." against "Ramesh Kumar" above threshold', () => {
    const res = fuzzyMatchName('Ramesh K.', 'Ramesh Kumar', 75);
    expect(res.matched).toBe(true);
    expect(res.score).toBeGreaterThanOrEqual(80);
  });

  it('rejects completely different names', () => {
    const res = fuzzyMatchName('Rakesh Gowda', 'Rajesh Patil', 75);
    expect(res.matched).toBe(false);
    expect(res.score).toBeLessThan(75);
  });

  it('respects configurable threshold', () => {
    const res = fuzzyMatchName('Ramesh K.', 'Ramesh Kumar', 99);
    expect(res.matched).toBe(false);
  });
});

describe('Phase 1 — Data Extraction', () => {
  it('extracts ownerName, surveyNumber, area, price, dates from OCR text', () => {
    const sample = `
      Sale Deed Document
      Owner Name: Arun Kumar Sharma
      Survey No: SY-452/3A
      Area: 2,400 sq.ft
      Consideration: ₹1,20,00,000
      Date: 2026-11-20
    `;
    const fields = extractFieldsFromText(sample);
    expect(fields.ownerName).toBe('Arun Kumar Sharma');
    expect(fields.surveyNumber).toBe('SY-452/3A');
    expect(fields.area).toContain('2,400');
    expect(fields.price).toBe('12000000');
    expect(fields.dates).toContain('2026-11-20');
  });

  it('extracts survey number from Kannada/English mixed RTC text', () => {
    const sample = 'RTC Pahani ಸರ್ವೆ ನಂ: SY-108/1B Owner: Ramesh K. Area: 4800 sq.ft';
    const fields = extractFieldsFromText(sample);
    expect(fields.surveyNumber).toBe('SY-108/1B');
    expect(fields.ownerName).toBe('Ramesh K.');
  });
});

describe('Phase 1 — OCR Language Support', () => {
  it('resolves auto to eng+kan+hin and supports explicit kan/hin', () => {
    expect(resolveOcrLanguage('auto')).toBe('eng+kan+hin');
    expect(resolveOcrLanguage('kan')).toBe('kan');
    expect(resolveOcrLanguage('hin')).toBe('hin');
  });

  it('detects Kannada and Hindi scripts in text', () => {
    expect(detectScriptsInText('ಸರ್ವೆ ನಂ 452')).toContain('kan');
    expect(detectScriptsInText('सर्वे नंबर 452')).toContain('hin');
  });
});

describe('Phase 1 — Image Quality Check', () => {
  it('flags dark low-resolution flat (blurry) image', async () => {
    const darkSmall = new Jimp({ width: 200, height: 150, color: 0x101010ff });
    const buf = await darkSmall.getBuffer('image/png');
    const quality = await checkImageQuality(buf);
    expect(quality.ok).toBe(false);
    expect(quality.warnings.length).toBeGreaterThanOrEqual(2);
  });

  it('passes bright high-res high-contrast image', async () => {
    const img = new Jimp({ width: 600, height: 400, color: 0xffffffff });
    // Draw crisp dark grid lines for high sharpness
    for (let x = 20; x < 580; x += 20) {
      for (let y = 20; y < 380; y++) {
        img.setPixelColor(0x000000ff, x, y);
      }
    }
    const buf = await img.getBuffer('image/png');
    const quality = await checkImageQuality(buf);
    expect(quality.ok).toBe(true);
    expect(quality.warnings).toEqual([]);
  });
});

describe('Phase 1 — Confidence Score & Per-Document Breakdown', () => {
  const land = { survey_number: 'SY-452/3A', current_owner: 'Arun Kumar Sharma' };
  const app = { buyer_name: 'Anand Verma', seller_name: 'Arun Kumar Sharma' };

  it('scores >= 80 and approves when all 7 documents match', () => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const docs = [
      { doc_type: 'buyer_id', extracted_json: { ownerName: 'Anand Verma' }, quality_json: { ok: true, warnings: [] }, confidence_score: 90 },
      { doc_type: 'seller_id', extracted_json: { ownerName: 'Arun Kumar Sharma' }, quality_json: { ok: true, warnings: [] }, confidence_score: 90 },
      { doc_type: 'sale_deed', extracted_json: { ownerName: 'Arun Kumar Sharma', surveyNumber: 'SY-452/3A' }, quality_json: { ok: true, warnings: [] }, confidence_score: 92 },
      { doc_type: 'ec', extracted_json: { surveyNumber: 'SY-452/3A', dates: [todayIso] }, quality_json: { ok: true, warnings: [] }, confidence_score: 90 },
      { doc_type: 'tax_receipt', extracted_json: { ownerName: 'Arun Kumar Sharma', surveyNumber: 'SY-452/3A', dates: [todayIso] }, quality_json: { ok: true, warnings: [] }, confidence_score: 88 },
      { doc_type: 'khata_rtc', extracted_json: { ownerName: 'Arun Kumar Sharma', surveyNumber: 'SY-452/3A' }, quality_json: { ok: true, warnings: [] }, confidence_score: 90 },
      { doc_type: 'sale_agreement', extracted_json: { ownerName: 'Arun Kumar Sharma' }, quality_json: { ok: true, warnings: [] }, confidence_score: 89 }
    ];
    const result = evaluateApplicationVerification(app, land, docs);
    expect(result.overallScore).toBeGreaterThanOrEqual(80);
    expect(result.decision).toBe('Approved');
    expect(Object.keys(result.docBreakdown)).toHaveLength(7);
  });

  it('rejects when survey number mismatches', () => {
    const docs = [
      { doc_type: 'sale_deed', extracted_json: { ownerName: 'Arun Kumar Sharma', surveyNumber: 'SY-999/9Z' }, quality_json: { ok: true, warnings: [] }, confidence_score: 85 }
    ];
    const result = evaluateApplicationVerification(app, land, docs);
    expect(result.decision).toBe('Rejected');
    expect(result.reasons.some((r) => r.includes('Survey number mismatch'))).toBe(true);
  });
});
