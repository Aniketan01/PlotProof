import { describe, it, expect } from 'vitest';
import { getDb } from '../server/db/database.js';
import { seedDatabase } from '../server/db/seed.js';
import { calculateKarnatakaStampDuty } from '../server/services/stampDuty.js';
import { generateVerificationReportPdf, generateTransferCertificatePdf } from '../server/services/pdfService.js';
import { getAnalyticsSummary } from '../server/services/analyticsService.js';

describe('Phase 4 — Karnataka Stamp Duty Calculator', () => {
  it('applies 2%, 3%, 5% Karnataka slabs + 1% registration fee', () => {
    const low = calculateKarnatakaStampDuty({ priceInr: 1500000, areaSqft: 0 });
    expect(low.stampDutyRatePct).toBe(2);
    expect(low.baseStampDuty).toBe(30000);
    expect(low.registrationFee).toBe(15000);

    const mid = calculateKarnatakaStampDuty({ priceInr: 3000000, areaSqft: 0 });
    expect(mid.stampDutyRatePct).toBe(3);

    const high = calculateKarnatakaStampDuty({ priceInr: 12000000, areaSqft: 2400 });
    expect(high.stampDutyRatePct).toBe(5);
    expect(high.surcharge).toBe(60000);
    expect(high.totalPayable).toBe(780000);
  });
});

describe('Phase 4 — PDF Report & QR Certificate Generation', () => {
  it('generates valid PDF buffer for verification report', async () => {
    const buf = await generateVerificationReportPdf({
      id: 'APP-2026-001',
      survey_number: 'SY-452/3A',
      buyer_name: 'Anand Verma',
      buyer_national_id: 'IND-UID-8839-2210',
      seller_name: 'Arun Kumar Sharma',
      decision: 'Approved',
      confidence_score: 94,
      risk_level: 'Low',
      doc_breakdown: { sale_deed: { label: 'Sale Deed', score: 94, status: 'Verified' } },
      rejection_reasons: []
    }, []);
    expect(Buffer.isBuffer(buf)).toBe(true);
    expect(buf.subarray(0, 4).toString()).toBe('%PDF');
  });

  it('generates valid PDF buffer with QR code for transfer certificate', async () => {
    const buf = await generateTransferCertificatePdf({
      cert_id: 'CERT-2026-001',
      application_id: 'APP-2026-001',
      survey_number: 'SY-452/3A',
      seller_name: 'Arun Kumar Sharma',
      buyer_name: 'Anand Verma',
      agreed_price_inr: 12000000,
      stamp_duty_inr: 660000,
      registration_fee_inr: 120000,
      issued_at: '2026-12-04',
      cert_hash: '0xabc123'
    }, 'http://localhost:5173/?cert=CERT-2026-001');
    expect(Buffer.isBuffer(buf)).toBe(true);
    expect(buf.subarray(0, 4).toString()).toBe('%PDF');
  });
});

describe('Phase 4 — Admin Analytics Summary', () => {
  it('computes approval rate, applications per day, and top rejection reasons', () => {
    const db = getDb(':memory:');
    seedDatabase(db);
    const summary = getAnalyticsSummary(db);
    expect(summary.totalApplications).toBe(4);
    expect(summary.approved).toBe(1);
    expect(summary.rejected).toBe(2);
    expect(summary.approvalRate).toBe(25);
    expect(summary.applicationsPerDay.length).toBeGreaterThanOrEqual(1);
    expect(summary.topRejectionReasons.length).toBeGreaterThanOrEqual(1);
  });
});
