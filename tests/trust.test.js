import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import crypto from 'node:crypto';
import fs from 'node:fs';
import PDFDocument from 'pdfkit';
import { createCanvas } from '@napi-rs/canvas';
import { createApp } from '../server/app.js';
import { getDb } from '../server/db/database.js';
import { logAudit, verifyAuditChain } from '../server/services/auditService.js';
import { containsAadhaar, isAadhaar, maskAadhaarInText, maskName } from '../server/services/privacy.js';
import { assertProductionConfig, decryptBuffer, encryptBuffer, signCertificate, verifyCertificate } from '../server/services/secrets.js';
import { evaluateApplicationVerification, normaliseSurvey } from '../server/services/verificationEngine.js';
import { readDocument } from '../server/services/documentReader.js';
import { validateFileUpload } from '../server/services/fileValidator.js';
import { officialChecks, outstandingChecks, requiredDocs } from '../shared/propertyRules.js';

const VALID_AADHAAR = '2345 6789 0124'; // made-up number with a correct checksum

const makePdf = (lines) => new Promise((resolve) => {
  const doc = new PDFDocument();
  const chunks = [];
  doc.on('data', (c) => chunks.push(c));
  doc.on('end', () => resolve(Buffer.concat(chunks)));
  lines.forEach((l) => doc.text(l));
  doc.end();
});

describe('Aadhaar protection', () => {
  it('recognises real-format numbers and masks them, leaving other numbers alone', () => {
    expect(isAadhaar(VALID_AADHAAR)).toBe(true);
    expect(isAadhaar('2345 6789 0123')).toBe(false);
    expect(maskAadhaarInText(`UID ${VALID_AADHAAR}, receipt 234567890123`)).toBe('UID XXXX XXXX 0124, receipt 234567890123');
    expect(containsAadhaar('XXXX XXXX 0124')).toBe(false);
  });
  it('masks names for public pages', () => expect(maskName('Anand Verma')).toBe('A**** V****'));
});

describe('Encryption and signatures', () => {
  it('encrypts files and detects tampering', () => {
    const enc = encryptBuffer(Buffer.from('sale deed'));
    expect(enc.includes('sale deed')).toBe(false);
    expect(decryptBuffer(enc).toString()).toBe('sale deed');
    enc[enc.length - 1] ^= 1;
    expect(() => decryptBuffer(enc)).toThrow();
  });
  it('detects an edited certificate', () => {
    const cert = { cert_id: 'C1', application_id: 'A1', survey_number: '45/2', buyer_name: 'A', seller_name: 'B', agreed_price_inr: 1, stamp_duty_inr: 1, registration_fee_inr: 1, issued_at: 'x' };
    cert.signature = signCertificate(cert);
    expect(verifyCertificate(cert)).toBe(true);
    expect(verifyCertificate({ ...cert, buyer_name: 'Z' })).toBe(false);
  });
  it('refuses to start in production without real secrets', () => {
    expect(() => assertProductionConfig({ NODE_ENV: 'production' })).toThrow(/JWT_SECRET/);
    expect(() => assertProductionConfig({ NODE_ENV: 'development' })).not.toThrow();
  });
  it('shows when an audit entry was changed', () => {
    const db = getDb(':memory:');
    logAudit(db, { action: 'A' });
    logAudit(db, { action: 'B' });
    logAudit(db, { action: 'C' });
    expect(verifyAuditChain(db)).toMatchObject({ intact: true, checked: 3 });
    db.prepare("UPDATE audit_logs SET action = 'X' WHERE id = 2").run();
    expect(verifyAuditChain(db)).toMatchObject({ intact: false, brokenAt: 2 });
  });
});

describe('Reading documents', () => {
  it('reads the text inside a compressed PDF', async () => {
    const r = await readDocument(await makePdf(['Owner Name: Lakshmi Gowda', 'Survey No: 45/2A', 'Encumbrance certificate for the property']), 'ec.pdf', 'eng');
    expect(r.method).toBe('pdf-text');
    expect(r.text).toContain('Lakshmi Gowda');
  });

  it('reads a scanned PDF by OCR', async () => {
    const canvas = createCanvas(1200, 500);
    const g = canvas.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 1200, 500);
    g.fillStyle = '#000'; g.font = '52px Arial';
    g.fillText('Owner Name: Lakshmi Gowda', 60, 150);
    g.fillText('Survey No: 45/2', 60, 270);
    const pdf = await new Promise((resolve) => {
      const doc = new PDFDocument({ size: [1200, 500], margin: 0 });
      const chunks = [];
      doc.on('data', (c) => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.image(canvas.toBuffer('image/png'), 0, 0, { width: 1200 });
      doc.end();
    });
    const r = await readDocument(pdf, 'scan.pdf', 'eng');
    expect(r.method).toBe('pdf-ocr');
    expect(r.text).toMatch(/Lakshmi/);
  }, 60000);

  it('never calls an unreadable document verified', () => {
    const r = evaluateApplicationVerification({ buyer_name: 'A', seller_name: 'B' }, { survey_number: '1', current_owner: 'B' },
      [{ doc_type: 'sale_deed', extracted_json: {}, quality_json: { ok: true }, confidence_score: 95 }]);
    expect(r.docBreakdown.sale_deed.status).toBe('Needs Review');
  });

  it('treats different ways of writing a survey number as the same', () => {
    expect(normaliseSurvey('Sy. No. 45 / 2a')).toBe(normaliseSurvey('SY-45/2A'));
    expect(normaliseSurvey('45/2A')).not.toBe(normaliseSurvey('45/2B'));
  });

  it('refuses a renamed program', () => {
    expect(validateFileUpload({ originalname: 'a.pdf', mimetype: 'application/pdf', size: 10, buffer: Buffer.from('MZ program') }).valid).toBe(false);
  });
});

describe('Property rules', () => {
  it('asks for a mutation extract for farm land only', () => {
    expect(requiredDocs('agricultural').some((d) => d.key === 'mutation_extract')).toBe(true);
    expect(requiredDocs('bengaluru')).toHaveLength(7);
  });
  it('keeps approval blocked until each official check is cleared', () => {
    const all = Object.fromEntries(officialChecks('city').map((c) => [c.key, { status: 'pass', reference: 'R1' }]));
    expect(outstandingChecks('city', all)).toEqual([]);
    expect(outstandingChecks('city', { ...all, litigation: { status: 'fail', note: 'case' } })).toHaveLength(1);
    expect(outstandingChecks('city', { ...all, ec_source: { status: 'pass', reference: '' } })).toHaveLength(1);
  });
});

describe('API: the whole journey and who may do what', () => {
  let server;
  let base;
  const call = async (method, url, { token, body, form } = {}) => {
    const res = await fetch(base + url, {
      method,
      headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body && { 'Content-Type': 'application/json' }) },
      body: form || (body && JSON.stringify(body))
    });
    const type = res.headers.get('content-type') || '';
    return { status: res.status, data: type.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer()), headers: res.headers };
  };
  const signUp = (over) => call('POST', '/auth/register', { body: { name: 'Meera Rao', password: 'GoodPass@1', role: 'buyer', consent: true, ...over } });
  const t = {};
  let appId;
  const uploadsBefore = new Set(fs.readdirSync('server/uploads'));

  beforeAll(async () => {
    process.env.OTP_RATE_LIMIT_MAX = '50';
    server = createApp(':memory:').listen(0);
    await new Promise((r) => server.once('listening', r));
    base = `http://127.0.0.1:${server.address().port}/api`;
  });
  afterAll(() => {
    server.close();
    fs.readdirSync('server/uploads').filter((f) => !uploadsBefore.has(f)).forEach((f) => fs.rmSync(`server/uploads/${f}`));
  });

  it('needs consent to sign up and blocks officer sign-up', async () => {
    expect((await signUp({ email: 'm@x.in', consent: false })).status).toBe(400);
    expect((await signUp({ email: 'm@x.in', role: 'officer' })).status).toBe(403);
    const ok = await signUp({ email: 'm@x.in' });
    expect(ok.status).toBe(201);
    t.buyer = ok.data.token;
    t.other = (await signUp({ email: 'n@x.in', name: 'Meera Rao' })).data.token;
    t.seller = (await signUp({ email: 's@x.in', name: 'Lakshmi Gowda', role: 'seller', phone: '9812345678' })).data.token;
  });

  it('gives an officer a session only after password AND authenticator', async () => {
    const first = await call('POST', '/auth/login', { body: { email: 'officer@demo.plotproof.in', password: 'OfficerSecure#99' } });
    expect(first.data.token).toBeUndefined();
    expect((await call('POST', '/auth/verify-2fa', { body: { email: 'officer@demo.plotproof.in', totpCode: first.data.demoTotp } })).status).toBe(400);
    expect((await call('GET', '/applications', { token: first.data.pendingToken })).status).toBe(401);
    const second = await call('POST', '/auth/verify-2fa', { body: { pendingToken: first.data.pendingToken, totpCode: first.data.demoTotp } });
    t.officer = second.data.token;
    expect(second.data.user.role).toBe('officer');
  });

  it('lets a buyer add their own property and start, privately', async () => {
    const land = await call('POST', '/lands', { token: t.buyer, body: { category: 'city', surveyNumber: '45/2', district: 'Mysuru', taluk: 'Mysuru', village: 'Hebbal', ownerName: 'Lakshmi Gowda', area: '1200 sq.ft' } });
    expect(land.status).toBe(201);
    expect((await call('GET', '/lands', { token: t.other })).data.some((l) => l.id === land.data.id)).toBe(false);
    const started = await call('POST', '/applications', { token: t.buyer, body: { landId: land.data.id, buyerName: 'Meera Rao', sellerPhone: '9812345678', agreedPriceInr: 5000000 } });
    expect(started.status).toBe(201);
    appId = started.data.id;
    expect((await call('GET', `/applications/${appId}/report.pdf`, { token: t.other })).status).toBe(404);
  });

  it('shows the sale to a seller only after they prove the mobile number', async () => {
    expect((await call('GET', '/applications', { token: t.seller })).data).toHaveLength(0);
    const otp = await call('POST', '/me/phone/otp', { token: t.seller, body: { phone: '9812345678' } });
    expect((await call('POST', '/me/phone/verify', { token: t.seller, body: { otp: otp.data.demoOtp } })).status).toBe(200);
    expect((await call('GET', '/applications', { token: t.seller })).data.map((a) => a.id)).toEqual([appId]);
  });

  const uploadDoc = async (docType, lines, token = t.buyer) => {
    const form = new FormData();
    form.append('file', new Blob([await makePdf([...lines, crypto.randomUUID()])], { type: 'application/pdf' }), `${docType}.pdf`);
    form.append('docType', docType);
    form.append('lang', 'eng');
    return call('POST', `/applications/${appId}/documents`, { token, form });
  };

  it('refuses a full Aadhaar number, and stores files encrypted', async () => {
    expect((await uploadDoc('buyer_id', ['Name: Meera Rao', `Aadhaar ${VALID_AADHAAR}`])).status).toBe(422);
    expect((await uploadDoc('buyer_id', ['Name: Meera Rao', 'PAN ABCDE1234F permanent account number card'])).status).toBe(201);
    const file = fs.readdirSync('server/uploads').find((f) => !uploadsBefore.has(f));
    expect(fs.readFileSync(`server/uploads/${file}`).includes('%PDF')).toBe(false);
  });

  it('never leaks the seller’s code, and runs the check only after they confirm', async () => {
    const today = new Date().toISOString().slice(0, 10);
    const owner = ['Owner Name: Lakshmi Gowda', 'Survey No: 45/2', `Date: ${today}`];
    for (const d of ['seller_id', 'sale_deed', 'ec', 'tax_receipt', 'khata_rtc', 'sale_agreement']) expect((await uploadDoc(d, owner)).status).toBe(201);
    expect((await call('POST', `/applications/${appId}/verify`, { token: t.buyer })).status).toBe(400);
    const otp = await call('POST', `/applications/${appId}/seller-otp`, { token: t.buyer });
    const list = await call('GET', '/applications', { token: t.buyer });
    expect(JSON.stringify(list.data)).not.toContain(otp.data.demoOtp);
    expect(JSON.stringify(list.data)).not.toContain('9812345678');
    expect((await call('POST', `/applications/${appId}/seller-consent`, { token: t.buyer, body: { otp: otp.data.demoOtp } })).status).toBe(200);
  });

  it('never lets the automatic check approve anything', async () => {
    const r = await call('POST', `/applications/${appId}/verify`, { token: t.buyer });
    expect(r.data.autoResult).toBe('Passed');
    const mine = (await call('GET', '/applications', { token: t.buyer })).data[0];
    expect(mine.decision).toBe('Needs Review');
    expect((await call('GET', `/applications/${appId}/certificate`, { token: t.buyer })).status).toBe(400);
    expect((await call('POST', `/applications/${appId}/decision`, { token: t.buyer, body: { decision: 'Approved' } })).status).toBe(403);
  });

  it('makes the officer clear every official check before approving', async () => {
    const early = await call('POST', `/applications/${appId}/decision`, { token: t.officer, body: { decision: 'Approved' } });
    expect(early.status).toBe(409);
    // 7 papers to confirm as genuine, an ownership history, and 7 official checks
    expect(early.data.blockers).toHaveLength(15);
    const papers = (await call('GET', '/applications', { token: t.officer })).data.find((a) => a.id === appId).documents;
    expect((await call('PUT', `/documents/${papers[0].id}/source`, { token: t.buyer, body: { status: 'original', note: 'I saw it myself' } })).status).toBe(403);
    for (const p of papers) expect((await call('PUT', `/documents/${p.id}/source`, { token: t.officer, body: { status: 'original', note: 'Compared at our desk' } })).status).toBe(200);
    expect((await call('PUT', `/applications/${appId}/official-checks`, { token: t.officer, body: { key: 'title_chain', status: 'pass' } })).status).toBe(400);
    const own = (body) => call('POST', `/applications/${appId}/ownership`, { token: t.buyer, body });
    expect((await own({ fromName: 'A', toName: 'B', how: 'sale', date: '2999-01-01' })).status).toBe(400);
    expect((await own({ fromName: 'Siddappa', toName: 'Basavaraj', how: 'sale', date: '2001-05-04' })).status).toBe(201);
    expect((await call('PUT', `/applications/${appId}/official-checks`, { token: t.officer, body: { key: 'ec_source', status: 'pass' } })).status).toBe(400);
    for (const c of officialChecks('city')) {
      expect((await call('PUT', `/applications/${appId}/official-checks`, { token: t.officer, body: { key: c.key, status: 'pass', reference: 'REF-1' } })).status).toBe(200);
    }
    // The recorded owner is not the seller: a warning that only an officer may explain, with a reason
    const gap = (await call('GET', '/applications', { token: t.officer })).data.find((a) => a.id === appId).flags[0];
    expect(gap.kind).toBe('ownership');
    expect((await call('POST', `/applications/${appId}/decision`, { token: t.officer, body: { decision: 'Approved' } })).status).toBe(409);
    const explain = (token, reason) => call('PUT', `/applications/${appId}/flags/${gap.key}`, { token, body: { reason } });
    expect((await explain(t.buyer, 'This is completely fine, trust me')).status).toBe(403);
    expect((await explain(t.officer, 'ok')).status).toBe(400);
    expect((await explain(t.officer, 'Basavaraj is the late father; inheritance order seen.')).status).toBe(200);
    expect((await call('POST', `/applications/${appId}/decision`, { token: t.officer, body: { decision: 'Approved' } })).status).toBe(200);
    expect((await own({ fromName: 'X Y', toName: 'Z W', how: 'sale', date: '2002-05-04' })).status).toBe(409);
    expect((await uploadDoc('ec', ['Owner Name: Someone Else'])).status).toBe(409);
  });

  it('issues a certificate anyone can check without exposing people, and can revoke it', async () => {
    const { cert_id: id } = (await call('GET', `/applications/${appId}/certificate`, { token: t.buyer })).data;
    const pub = await call('GET', `/verify-certificate/${id}`);
    expect(pub.data.status).toBe('valid');
    expect(pub.data.certificate.officer_name).toBe('S. K. Kulkarni');
    expect(new Date(pub.data.certificate.expires_at) - new Date(pub.data.certificate.issued_at)).toBe(90 * 86400000);
    expect(JSON.stringify(pub.data)).not.toMatch(/Meera|Lakshmi|5000000/);
    expect((await call('GET', `/applications/${appId}/certificate.pdf`, { token: t.buyer })).data.subarray(0, 4).toString()).toBe('%PDF');
    expect((await call('GET', `/applications/${appId}/report.pdf`, { token: t.officer })).data.subarray(0, 4).toString()).toBe('%PDF');
    expect((await call('POST', `/applications/${appId}/revoke`, { token: t.officer, body: { reason: 'Found a later court order' } })).status).toBe(200);
    expect((await call('GET', `/verify-certificate/${id}`)).data).toMatchObject({ valid: false, revoked: true, signatureValid: true });
    expect((await call('POST', `/applications/${appId}/decision`, { token: t.officer, body: { decision: 'Approved' } })).status).toBe(200);
    const again = (await call('GET', `/applications/${appId}/certificate`, { token: t.buyer })).data.cert_id;
    expect(again).not.toBe(id);
    expect((await call('GET', `/verify-certificate/${id}`)).data.revoked).toBe(true);
    const { history } = (await call('GET', '/applications', { token: t.buyer })).data[0];
    expect(history.map((h) => h.action)).toEqual(['Approved', 'Revoked', 'Approved']);
    expect(history[2]).toMatchObject({ officer_name: 'S. K. Kulkarni', intact: true });
    expect(history[2].snapshot.papers).toHaveLength(7);
    expect(history[2].snapshot.warnings[0].explained).toMatch(/inheritance/);
  });

  it('shows pages only to the people on the application', async () => {
    const doc = (await call('GET', '/applications', { token: t.buyer })).data[0].documents[0];
    expect((await call('GET', `/documents/${doc.id}/pages/1`, { token: t.buyer })).data.subarray(1, 4).toString()).toBe('PNG');
    expect((await call('GET', `/documents/${doc.id}/pages/1`, { token: t.other })).status).toBe(404);
    expect((await call('GET', `/documents/${doc.id}/pages/9`, { token: t.buyer })).status).toBe(404);
  });

  it('honours withdrawal, export and erasure', async () => {
    expect(JSON.stringify((await call('GET', '/me/export', { token: t.buyer })).data)).toContain('Meera Rao');
    await call('POST', '/me/consent', { token: t.buyer, body: { agree: false } });
    expect((await call('POST', '/lands', { token: t.buyer, body: {} })).status).toBe(403);
    const reqId = (await call('POST', '/privacy-requests', { token: t.buyer, body: { type: 'erasure' } })).data.id;
    expect((await call('GET', '/privacy-requests', { token: t.buyer })).status).toBe(403);
    const files = () => fs.readdirSync('server/uploads').filter((f) => !uploadsBefore.has(f)).length;
    expect(files()).toBe(7);
    expect((await call('POST', `/privacy-requests/${reqId}/resolve`, { token: t.officer, body: { response: 'Your data was erased.', erase: true } })).status).toBe(200);
    expect(files()).toBe(0);
    expect((await call('GET', '/auth/me', { token: t.buyer })).status).toBe(401);
    expect((await call('GET', '/audit-logs/verify', { token: t.officer })).data.intact).toBe(true);
  });

  it('sends security headers and hides error details', async () => {
    const r = await call('GET', '/health');
    expect(r.headers.get('content-security-policy')).toContain("frame-ancestors 'none'");
    expect(r.headers.get('x-content-type-options')).toBe('nosniff');
    expect(r.headers.get('access-control-allow-origin')).toBeNull();
    expect((await call('GET', '/nothing-here')).status).toBe(404);
  });
});
