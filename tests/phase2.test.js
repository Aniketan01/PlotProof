import { describe, it, expect } from 'vitest';
import { getDb } from '../server/db/database.js';
import { seedDatabase } from '../server/db/seed.js';
import { validateFileUpload, computeSha256, extractPdfMetadataHints } from '../server/services/fileValidator.js';
import {
  checkDuplicateSale,
  checkDocumentExpiry,
  checkPriceSanity,
  calculateFraudRisk
} from '../server/services/fraudRules.js';
import { evaluateApplicationVerification } from '../server/services/verificationEngine.js';

describe('Phase 2 — File Validation, Hashing & PDF Metadata', () => {
  it('allows PDF/JPG/PNG within size limit and rejects exe/oversize', () => {
    expect(validateFileUpload({ originalname: 'deed.pdf', mimetype: 'application/pdf', size: 1024 }).valid).toBe(true);
    expect(validateFileUpload({ originalname: 'id.jpg', mimetype: 'image/jpeg', size: 1024 }).valid).toBe(true);
    expect(validateFileUpload({ originalname: 'bad.exe', mimetype: 'application/x-msdownload', size: 1024 }).valid).toBe(false);
    expect(validateFileUpload({ originalname: 'huge.png', mimetype: 'image/png', size: 10 * 1024 * 1024 }, 5).valid).toBe(false);
  });

  it('computes deterministic SHA-256 hash', () => {
    const h1 = computeSha256(Buffer.from('PlotProofDoc'));
    const h2 = computeSha256(Buffer.from('PlotProofDoc'));
    const h3 = computeSha256(Buffer.from('PlotProofDocModified'));
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
    expect(h1).toHaveLength(64);
  });

  it('flags suspicious PDF editing software and modified dates', () => {
    const fakePdf = Buffer.from('%PDF-1.4 /Producer (Adobe Photoshop CC) /CreationDate (D:20261101) /ModDate (D:20261115)');
    const { metadata, hints } = extractPdfMetadataHints(fakePdf);
    expect(metadata.producer).toContain('Photoshop');
    expect(hints.length).toBeGreaterThanOrEqual(2);
  });
});

describe('Phase 2 — Document Expiry & Price Sanity', () => {
  const refNow = new Date('2026-12-04T00:00:00Z');

  it('rejects EC older than 30 days and accepts recent EC', () => {
    expect(checkDocumentExpiry('ec', { dates: ['2026-10-01'] }, '', refNow).valid).toBe(false);
    expect(checkDocumentExpiry('ec', { dates: ['2026-11-25'] }, '', refNow).valid).toBe(true);
  });

  it('rejects tax receipt from previous financial year and accepts current FY', () => {
    expect(checkDocumentExpiry('tax_receipt', { dates: ['2025-05-10'] }, 'Tax Receipt 2025-26', refNow).valid).toBe(false);
    expect(checkDocumentExpiry('tax_receipt', { dates: ['2026-06-15'] }, 'Tax Receipt 2026-27', refNow).valid).toBe(true);
  });

  it('flags price far below guidance value', () => {
    const bad = checkPriceSanity(5000000, 11200000);
    expect(bad.ok).toBe(false);
    expect(bad.warning).toContain('below guidance value');

    const ok = checkPriceSanity(12000000, 11200000);
    expect(ok.ok).toBe(true);
  });
});

describe('Phase 2 — Duplicate Sale & Fraud Risk Score', () => {
  it('flags duplicate survey number in active or transferred lands', () => {
    const db = getDb(':memory:');
    seedDatabase(db);
    const land = db.prepare("SELECT * FROM lands WHERE survey_number = 'SY-229/4C'").get();
    const dup = checkDuplicateSale(db, { id: 'APP-NEW', survey_number: 'SY-229/4C' }, land);
    expect(dup.isDuplicate).toBe(true);
  });

  it('computes Low, Medium, High fraud risk levels', () => {
    expect(calculateFraudRisk({}).riskLevel).toBe('Low');
    expect(calculateFraudRisk({ priceAnomaly: true }).riskLevel).toBe('Medium');
    expect(calculateFraudRisk({ isDuplicate: true, priceAnomaly: true }).riskLevel).toBe('High');
  });

  it('integrates duplicate + price anomaly into verification engine', () => {
    const land = { survey_number: 'SY-229/4C', current_owner: 'Devika Menon', status: 'Transferred', guidance_value_inr: 16500000 };
    const app = { id: 'APP-TEST', survey_number: 'SY-229/4C', buyer_name: 'Meera', seller_name: 'Devika Menon', agreed_price_inr: 5000000 };
    const res = evaluateApplicationVerification(app, land, []);
    expect(res.decision).toBe('Rejected');
    expect(res.riskLevel).toBe('High');
  });
});
