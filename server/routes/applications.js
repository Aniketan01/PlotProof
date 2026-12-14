import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanText, randomId } from '../app.js';
import { DISTRICTS, CHECK_STATUSES, SOURCE_STATUSES, categoryLabel, isCategory, isDocAllowed, officialChecks, outstandingChecks, requiredDocs, DOC_LABELS } from '../../shared/propertyRules.js';
import { checkImageQuality } from '../services/imageQuality.js';
import { readDocument, renderDocumentPage } from '../services/documentReader.js';
import { inspectAuthenticity } from '../services/authenticity.js';
import { HOW, collectFlags, compareDocuments, examineOwnership } from '../services/comparison.js';
import { scanForMalware } from '../services/malwareScan.js';
import { parseFlexibleDate } from '../services/fraudRules.js';
import { evaluateApplicationVerification } from '../services/verificationEngine.js';
import { validateFileUpload, computeSha256 } from '../services/fileValidator.js';
import { sendStatusNotification } from '../services/notificationService.js';
import { calculateKarnatakaStampDuty } from '../services/stampDuty.js';
import { generateVerificationReportPdf, generateTransferCertificatePdf } from '../services/pdfService.js';
import { containsAadhaar, maskAadhaarInText, maskName } from '../services/privacy.js';
import { decryptBuffer, encryptBuffer, publicKeyPem, signCertificate, verifyCertificate } from '../services/secrets.js';
import { sendSms } from '../services/smsService.js';

const UPLOADS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../uploads');
const MOBILE = /^[6-9]\d{9}$/;
// Records change, so a certificate is only good for a while
const CERT_DAYS = Number(process.env.CERT_VALID_DAYS || 90);
const stamp = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 19).replace('T', ' ');
const removeFile = (file) => file && fs.rmSync(file, { force: true });

/** Properties, applications, documents, officer decisions and certificates. */
export function applicationRoutes(ctx) {
  const { app, db, demo, limiter, auth, officerOnly, needsConsent, codes, otpLimiter, tryLimiter, audit } = ctx;
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024, files: 1 } });
  const workLimiter = limiter(80, 'You are uploading very quickly. Please wait a few minutes.');
  const publicLimiter = limiter(60, 'Too many requests. Please wait a few minutes.');
  const notify = (a, subject, body) => sendStatusNotification(db, { applicationId: a.id, recipientEmail: a.buyer_email, subject: `PlotProof: ${subject}`, body });

  /* ---------------- Properties ---------------- */
  app.get('/api/lands', ...auth, (req, res) => {
    const rows = db.prepare('SELECT * FROM lands WHERE added_by IS NULL OR added_by != -1 ORDER BY added_by IS NULL, id ASC').all()
      .filter((l) => req.user.role === 'officer' || l.added_by === null || l.added_by === req.user.id);
    res.json(rows.map(({ owner_national_id: _omit, added_by: addedBy, ...l }) => ({ ...l, sample: addedBy === null })));
  });

  app.post('/api/lands', ...auth, needsConsent, (req, res) => {
    const b = req.body || {};
    const land = {
      category: cleanText(b.category), survey: cleanText(b.surveyNumber, 60), district: cleanText(b.district, 60), taluk: cleanText(b.taluk, 80),
      village: cleanText(b.village, 120), owner: cleanText(b.ownerName, 120), area: cleanText(b.area, 60),
      guidance: Math.max(0, Math.round(Number(b.guidanceValueInr) || 0))
    };
    if (req.user.role !== 'buyer') return res.status(403).json({ error: 'Only a buyer can add a property to verify.' });
    if (!isCategory(land.category)) return res.status(400).json({ error: 'Choose the kind of property.' });
    if (!DISTRICTS.includes(land.district)) return res.status(400).json({ error: 'Choose the district.' });
    if (!land.survey || !land.taluk || !land.village || land.owner.length < 2 || !land.area) {
      return res.status(400).json({ error: 'Please fill in the property number, taluk, village or area, size and owner.' });
    }
    const id = randomId('LND');
    db.prepare(`
      INSERT INTO lands (id, survey_number, location, area, current_owner, property_type, guidance_value_inr, category, district, taluk, village, added_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, land.survey, `${land.village}, ${land.taluk}, ${land.district}`, land.area, land.owner, categoryLabel(land.category), land.guidance, land.category, land.district, land.taluk, land.village, req.user.id);
    audit(req, 'PROPERTY_ADDED', id);
    res.status(201).json({ id });
  });

  /* ---------------- Who can see what ---------------- */
  // Officers see all; a buyer sees what they started; a seller must have proved the mobile number is theirs.
  const canAccess = (user, a) => {
    if (user.role === 'officer') return true;
    if (user.role === 'seller') return !!user.phoneVerified && !!a.seller_phone && a.seller_phone === user.phone;
    return a.buyer_user_id === user.id;
  };
  const loadApplication = (req, res, next) => {
    const row = db.prepare('SELECT * FROM applications WHERE id = ?').get(req.params.id);
    if (!row || row.status === 'Erased' || !canAccess(req.user, row)) return res.status(404).json({ error: 'We could not find this application in your account.' });
    req.application = row;
    req.land = db.prepare('SELECT * FROM lands WHERE id = ?').get(row.land_id);
    next();
  };
  const ownApp = [...auth, loadApplication];
  const officerApp = [...officerOnly, loadApplication];

  const docsOf = (id) => db.prepare('SELECT * FROM application_documents WHERE application_id = ?').all(id).map((d) => ({
    ...d,
    extracted: JSON.parse(d.extracted_json || '{}'),
    evidence: JSON.parse(d.evidence_json || '{}'),
    quality: JSON.parse(d.quality_json || '{}'),
    tamper_hints: JSON.parse(d.tamper_hints_json || '[]')
  }));
  const linksOf = (id) => db.prepare('SELECT * FROM ownership_links WHERE application_id = ?').all(id);

  /** Everything worked out from the papers as they are right now. */
  const examine = (a, land) => {
    const docs = docsOf(a.id);
    const ownership = examineOwnership(linksOf(a.id), a.seller_name);
    const comparison = compareDocuments(a, land, docs);
    const reviews = JSON.parse(a.flag_reviews_json || '{}');
    const flags = collectFlags(db, a, land, docs, ownership, comparison).map((f) => ({ ...f, review: reviews[f.key] || null }));
    return { docs, ownership, comparison, flags };
  };

  const approvalBlockers = (a, land, x) => {
    const needed = requiredDocs(land?.category);
    const open = x.flags.filter((f) => !f.review).length;
    return [
      ...(a.seller_consent ? [] : ['Seller has not confirmed the sale']),
      ...(a.auto_result ? [] : ['Buyer has not run the check on the latest papers']),
      ...needed.filter((d) => !x.docs.some((h) => h.doc_type === d.key)).map((d) => `Missing paper: ${d.label}`),
      ...(open ? [`${open} warning${open > 1 ? 's' : ''} not explained yet`] : []),
      ...x.docs.filter((h) => h.source_status === 'suspicious').map((h) => `Marked suspicious: ${DOC_LABELS[h.doc_type]}`),
      ...needed.filter((d) => x.docs.some((h) => h.doc_type === d.key && !h.source_status)).map((d) => `Not confirmed as genuine: ${d.label}`),
      ...(x.ownership.chain.length ? [] : ['Ownership history is empty']),
      ...outstandingChecks(land?.category, JSON.parse(a.official_checks_json || '{}')).map((label) => `Official check open: ${label}`)
    ];
  };

  const presentApplication = (a, user) => {
    const isOfficer = user.role === 'officer';
    const phone = a.seller_phone || '';
    const land = db.prepare('SELECT * FROM lands WHERE id = ?').get(a.land_id);
    const x = examine(a, land);
    return {
      id: a.id, land_id: a.land_id, category: land?.category || null,
      survey_number: a.survey_number, buyer_name: a.buyer_name, seller_name: a.seller_name,
      seller_phone_hint: phone ? `******${phone.slice(-4)}` : '', agreed_price_inr: a.agreed_price_inr,
      status: a.status, decision: a.decision, auto_result: a.auto_result, confidence_score: a.confidence_score,
      risk_level: a.risk_level, risk_score: a.risk_score, seller_consent: a.seller_consent, seller_consented_at: a.seller_consented_at,
      decided_by: a.decided_by, decided_at: a.decided_at, created_at: a.created_at, updated_at: a.updated_at,
      official_checks: JSON.parse(a.official_checks_json || '{}'),
      rejection_reasons: JSON.parse(a.rejection_reasons_json || '[]'),
      doc_breakdown: JSON.parse(a.doc_breakdown_json || '{}'),
      risk_signals: JSON.parse(a.risk_signals_json || '[]'),
      requested_docs: JSON.parse(a.requested_docs_json || '[]'),
      comparison: x.comparison,
      flags: x.flags,
      ownership: x.ownership,
      blockers: isOfficer && a.decision !== 'Approved' ? approvalBlockers(a, land, x) : [],
      history: db.prepare('SELECT * FROM decision_records WHERE application_id = ? ORDER BY id DESC').all(a.id).map((h) => ({
        id: h.id, action: h.action, officer_name: h.officer_name, reason: h.reason, created_at: h.created_at,
        intact: computeSha256(Buffer.from(h.snapshot_json)) === h.snapshot_hash, snapshot: JSON.parse(h.snapshot_json)
      })),
      comments: db.prepare('SELECT * FROM application_comments WHERE application_id = ? ORDER BY id ASC').all(a.id),
      documents: x.docs.map((d) => ({
        id: d.id, doc_type: d.doc_type, file_name: d.file_name, has_file: !!d.file_path, mime_type: d.mime_type, sha256_hash: d.sha256_hash,
        pages: d.page_count || 1, ocr_lang: d.ocr_lang, read_confidence: Math.round(d.confidence_score || 0), duplicate_hash_flag: d.duplicate_hash_flag, created_at: d.created_at,
        has_signature: !!d.has_signature, source_status: d.source_status, source_note: isOfficer ? d.source_note : undefined, source_by: d.source_by, source_at: d.source_at,
        ocr_text: isOfficer ? d.ocr_text : undefined, extracted: d.extracted, quality: d.quality, tamper_hints: d.tamper_hints
      }))
    };
  };

  /* ---------------- Buyer flow ---------------- */
  app.get('/api/applications', ...auth, (req, res) => {
    res.json(db.prepare("SELECT * FROM applications WHERE status != 'Erased' ORDER BY created_at DESC").all()
      .filter((a) => canAccess(req.user, a)).map((a) => presentApplication(a, req.user)));
  });

  app.post('/api/applications', ...auth, needsConsent, (req, res) => {
    const { landId, buyerName, sellerPhone, agreedPriceInr } = req.body || {};
    if (req.user.role !== 'buyer') return res.status(403).json({ error: 'A verification is started by the buyer.' });
    const land = db.prepare('SELECT * FROM lands WHERE id = ?').get(cleanText(landId));
    if (!land || (land.added_by !== null && land.added_by !== req.user.id)) return res.status(404).json({ error: 'Property not found' });
    const price = Math.round(Number(agreedPriceInr));
    if (cleanText(buyerName).length < 2) return res.status(400).json({ error: 'Enter the buyer’s full name.' });
    if (!MOBILE.test(sellerPhone || '')) return res.status(400).json({ error: 'Enter the seller’s 10-digit mobile number. We send the confirmation code there.' });
    if (sellerPhone === req.user.phone) return res.status(400).json({ error: 'The seller’s mobile number cannot be your own.' });
    if (!(price > 0) || price > 1e12) return res.status(400).json({ error: 'Enter the agreed sale price.' });

    const id = randomId('APP');
    db.prepare(`
      INSERT INTO applications (id, land_id, survey_number, buyer_name, buyer_national_id, buyer_email, buyer_user_id, seller_name, seller_phone, agreed_price_inr)
      VALUES (?, ?, ?, ?, '', ?, ?, ?, ?, ?)
    `).run(id, land.id, land.survey_number, cleanText(buyerName, 120), req.user.email, req.user.id, land.current_owner, sellerPhone, price);
    audit(req, 'APPLICATION_STARTED', id);
    res.status(201).json({ id });
  });

  app.post('/api/applications/:id/documents', workLimiter, ...ownApp, needsConsent, upload.single('file'), async (req, res) => {
    const a = req.application;
    const docType = cleanText(req.body.docType);
    if (a.decision === 'Approved') return res.status(409).json({ error: 'This application is already approved, so its documents are locked.' });
    if (!req.file || !isDocAllowed(req.land?.category, docType)) return res.status(400).json({ error: 'Choose a document to upload.' });
    const validation = validateFileUpload(req.file);
    if (!validation.valid) return res.status(400).json({ error: validation.errors.join(' ') });

    const buf = req.file.buffer;
    const isImage = req.file.mimetype.startsWith('image/');
    const quality = isImage ? await checkImageQuality(buf) : { ok: true, warnings: [], metrics: {} };
    if ((await scanForMalware(buf)).infected) {
      audit(req, 'UNSAFE_FILE_REFUSED', a.id, docType);
      return res.status(422).json({ error: 'The safety scan found a virus in this file, so we did not save it.' });
    }
    const reading = await readDocument(buf, req.file.originalname, req.body.lang || 'auto');

    if (['buyer_id', 'seller_id'].includes(docType) && (containsAadhaar(reading.text) || containsAadhaar(reading.layerText))) {
      return res.status(422).json({ error: 'This shows a full Aadhaar number, so we did not save it. Please download “Masked Aadhaar” from myaadhaar.uidai.gov.in and upload that, or use a PAN card.' });
    }
    const ocrText = maskAadhaarInText(reading.text);
    const { extracted, evidence } = reading;
    const { hints, signed } = inspectAuthenticity({ buffer: buf, isImage, reading });
    const sha = computeSha256(buf);
    const duplicate = db.prepare('SELECT id FROM application_documents WHERE sha256_hash = ? AND application_id != ?').get(sha, a.id);

    const stored = path.join(UPLOADS_DIR, `${crypto.randomUUID()}.enc`);
    fs.writeFileSync(stored, encryptBuffer(buf), { mode: 0o600 });
    const old = db.prepare('SELECT file_path FROM application_documents WHERE application_id = ? AND doc_type = ?').all(a.id, docType);

    // A new paper makes the earlier result out of date, and starts unconfirmed.
    const requested = JSON.parse(a.requested_docs_json || '[]').filter((d) => d !== docType);

    db.exec('BEGIN');
    try {
      db.prepare('DELETE FROM application_documents WHERE application_id = ? AND doc_type = ?').run(a.id, docType);
      db.prepare(`
        INSERT INTO application_documents (
          application_id, doc_type, file_name, file_path, mime_type, file_size, sha256_hash, ocr_lang, ocr_text, extracted_json, quality_json,
          tamper_hints_json, duplicate_hash_flag, confidence_score, evidence_json, page_count, doc_number, has_signature, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Uploaded')
      `).run(
        a.id, docType, cleanText(req.file.originalname, 160), stored, isImage ? req.file.mimetype : 'application/pdf', req.file.size, sha, reading.lang, ocrText,
        JSON.stringify(extracted), JSON.stringify(quality), JSON.stringify(hints), duplicate ? 1 : 0, reading.confidence,
        JSON.stringify(evidence), reading.pages, extracted.docNumber, signed ? 1 : 0
      );
      db.prepare(`
        UPDATE applications SET auto_result = NULL, decision = 'Pending', status = ?, requested_docs_json = ?, updated_at = datetime('now') WHERE id = ?
      `).run(requested.length ? 'More Documents Requested' : 'Submitted', JSON.stringify(requested), a.id);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      removeFile(stored);
      throw err;
    }
    old.forEach((d) => removeFile(d.file_path));
    audit(req, 'DOCUMENT_UPLOADED', a.id, `${docType} (fingerprint ${sha.slice(0, 12)})`);
    res.status(201).json({ doc_type: docType, quality, extracted, readable: !!(extracted.ownerName || extracted.surveyNumber) });
  });

  // The code goes to the seller's phone. Outside demo mode the buyer never receives it from the server.
  app.post('/api/applications/:id/seller-otp', otpLimiter, ...ownApp, async (req, res) => {
    const a = req.application;
    if (a.seller_consent) return res.status(409).json({ error: 'The seller has already confirmed.' });
    if (!MOBILE.test(a.seller_phone || '')) return res.status(400).json({ error: 'There is no mobile number for the seller.' });
    const code = codes.issue(`seller:${a.id}`);
    const result = await sendSms(a.seller_phone, `${code} is your PlotProof code to confirm you agree to sell ${a.survey_number} to ${a.buyer_name}. Share it only if this is correct.`);
    if (!demo && !result.sent) return res.status(503).json({ error: 'We could not send the SMS. Please try again later.' });
    audit(req, 'SELLER_CODE_SENT', a.id);
    res.json({ ok: true, demoOtp: demo ? code : undefined });
  });

  app.post('/api/applications/:id/seller-consent', tryLimiter, ...ownApp, (req, res) => {
    const result = codes.use(`seller:${req.application.id}`, req.body?.otp);
    if (result.error) return res.status(result.status).json({ error: result.error });
    db.prepare("UPDATE applications SET seller_consent = 1, seller_consented_at = datetime('now') WHERE id = ?").run(req.application.id);
    audit(req, 'SELLER_CONFIRMED', req.application.id);
    res.json({ ok: true });
  });

  // The automatic check only prepares the file. A person makes every decision.
  app.post('/api/applications/:id/verify', workLimiter, ...ownApp, async (req, res) => {
    const a = req.application;
    if (a.decision === 'Approved') return res.status(409).json({ error: 'This application is already approved.' });
    if (!a.seller_consent) return res.status(400).json({ error: 'The seller must confirm before the check can run.' });
    if (JSON.parse(a.requested_docs_json || '[]').length) return res.status(400).json({ error: 'Please upload the documents the officer asked for first.' });

    const docs = db.prepare('SELECT * FROM application_documents WHERE application_id = ?').all(a.id);
    const result = evaluateApplicationVerification(a, req.land, docs, { db });
    const { flags } = examine(a, req.land);
    const missing = result.reasons.filter((r) => r.endsWith(' missing'));
    const autoResult = flags.length || missing.length ? 'Issues' : result.decision === 'Approved' ? 'Passed' : 'Review';
    const reasons = [...missing, ...flags.map((f) => f.text)];
    db.prepare(`
      UPDATE applications SET status = 'Needs Review', decision = 'Needs Review', auto_result = ?, confidence_score = ?, risk_level = ?, risk_score = ?,
        risk_signals_json = ?, rejection_reasons_json = ?, doc_breakdown_json = ?, updated_at = datetime('now') WHERE id = ?
    `).run(autoResult, result.overallScore, result.riskLevel, result.riskScore, JSON.stringify(result.riskSignals), JSON.stringify(reasons), JSON.stringify(result.docBreakdown), a.id);
    audit(req, 'VERIFY_APPLICATION', a.id, `Automatic result: ${autoResult}, score ${result.overallScore}%, risk ${result.riskLevel}`);
    await notify(a, `automatic check finished for ${a.id}`, `The automatic check for ${a.survey_number} is finished. Log in to see the result.`);
    res.json({ autoResult, overallScore: result.overallScore, warnings: flags.length });
  });

  const openApp = (req, res, next) => (req.application.decision === 'Approved' ? res.status(409).json({ error: 'This application is already approved, so it is locked.' }) : next());

  app.post('/api/applications/:id/ownership', ...ownApp, needsConsent, openApp, (req, res) => {
    const b = req.body || {};
    const link = { from: cleanText(b.fromName, 120), to: cleanText(b.toName, 120), how: cleanText(b.how), date: cleanText(b.date, 10), reference: maskAadhaarInText(cleanText(b.reference, 160)) };
    const when = /^\d{4}-\d{2}-\d{2}$/.test(link.date) ? parseFlexibleDate(link.date) : null;
    if (link.from.length < 2 || link.to.length < 2) return res.status(400).json({ error: 'Enter who gave the property and who received it.' });
    if (!Object.hasOwn(HOW, link.how)) return res.status(400).json({ error: 'Choose how the property passed on.' });
    if (!when || Number.isNaN(when.getTime()) || when > new Date() || when.getUTCFullYear() < 1850) return res.status(400).json({ error: 'Enter the date of the transfer. It cannot be in the future.' });
    if (linksOf(req.application.id).length >= 40) return res.status(400).json({ error: 'You have reached the limit of 40 owners.' });
    db.prepare('INSERT INTO ownership_links (application_id, from_name, to_name, how, transfer_date, reference, added_by, added_role) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(req.application.id, link.from, link.to, link.how, link.date, link.reference, req.user.name, req.user.role);
    audit(req, 'OWNER_ADDED', req.application.id, `${HOW[link.how]}, ${link.date}`);
    res.status(201).json({ ok: true });
  });

  app.delete('/api/applications/:id/ownership/:linkId', ...ownApp, openApp, (req, res) => {
    const link = linksOf(req.application.id).find((l) => l.id === Number(req.params.linkId));
    if (!link) return res.status(404).json({ error: 'This entry was already removed.' });
    if (req.user.role !== 'officer' && (link.confirmed_by || link.added_role === 'officer')) return res.status(403).json({ error: 'An officer has checked this entry. Message them to change it.' });
    db.prepare('DELETE FROM ownership_links WHERE id = ?').run(link.id);
    audit(req, 'OWNER_REMOVED', req.application.id, `${HOW[link.how]}, ${link.transfer_date}`);
    res.json({ ok: true });
  });

  app.post('/api/applications/:id/comments', ...ownApp, (req, res) => {
    const comment = maskAadhaarInText(cleanText(req.body?.comment, 2000));
    if (!comment) return res.status(400).json({ error: 'Write a message first.' });
    db.prepare('INSERT INTO application_comments (application_id, author_name, author_role, comment) VALUES (?, ?, ?, ?)').run(req.application.id, req.user.name, req.user.role, comment);
    audit(req, 'ADD_COMMENT', req.application.id);
    res.status(201).json({ ok: true });
  });

  /* ---------------- Officer flow ---------------- */
  app.put('/api/applications/:id/official-checks', ...officerApp, (req, res) => {
    if (req.application.decision === 'Approved') return res.status(409).json({ error: 'This application is already approved.' });
    const check = officialChecks(req.land?.category).find((c) => c.key === req.body?.key);
    const status = req.body?.status;
    if (!check || !CHECK_STATUSES.includes(status)) return res.status(400).json({ error: 'Choose a result for this check.' });
    const reference = cleanText(req.body.reference, 120);
    const note = maskAadhaarInText(cleanText(req.body.note, 500));
    if (status === 'pass' && check.needsRef && !reference) return res.status(400).json({ error: 'Enter the certificate or record number you saw on the official site.' });
    if (status !== 'pass' && !note) return res.status(400).json({ error: 'Add a short note to explain this.' });
    if (status === 'pass' && check.key === 'title_chain' && !linksOf(req.application.id).length) return res.status(400).json({ error: 'Add the ownership history first, then mark this check.' });
    const checks = JSON.parse(req.application.official_checks_json || '{}');
    checks[check.key] = { status, reference, note, by: req.user.name, at: new Date().toISOString() };
    db.prepare('UPDATE applications SET official_checks_json = ? WHERE id = ?').run(JSON.stringify(checks), req.application.id);
    audit(req, 'OFFICIAL_CHECK', req.application.id, `${check.label}: ${status}`);
    res.json({ official_checks: checks });
  });

  /** Keeps a frozen copy of what was known when a decision was made. */
  const recordDecision = (req, action, reason) => {
    const a = db.prepare('SELECT * FROM applications WHERE id = ?').get(req.params.id);
    const x = examine(a, req.land);
    const snapshot = JSON.stringify({
      match: Math.round(a.confidence_score || 0), risk: a.risk_level,
      papers: x.docs.map((d) => ({ type: d.doc_type, file: d.file_name, fingerprint: d.sha256_hash, confirmed: d.source_status, by: d.source_by })),
      warnings: x.flags.map((f) => ({ text: f.text, explained: f.review?.reason || null, by: f.review?.by || null })),
      checks: officialChecks(req.land?.category).map((c) => ({ label: c.label, ...(JSON.parse(a.official_checks_json || '{}')[c.key] || { status: null }) })),
      owners: x.ownership.chain.map((l) => ({ from: l.from_name, to: l.to_name, how: l.how_label, date: l.transfer_date, reference: l.reference }))
    });
    db.prepare('INSERT INTO decision_records (application_id, action, officer_name, reason, snapshot_json, snapshot_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(a.id, action, req.user.name, reason, snapshot, computeSha256(Buffer.from(snapshot)), new Date().toISOString());
  };

  // An officer may clear a warning, but only with a written reason
  app.put('/api/applications/:id/flags/:key', ...officerApp, (req, res) => {
    if (req.application.decision === 'Approved') return res.status(409).json({ error: 'This application is already approved.' });
    const flag = examine(req.application, req.land).flags.find((f) => f.key === req.params.key);
    if (!flag) return res.status(404).json({ error: 'This warning no longer applies. Refresh the page.' });
    const reviews = JSON.parse(req.application.flag_reviews_json || '{}');
    if (req.body?.undo === true) delete reviews[flag.key];
    else {
      const reason = maskAadhaarInText(cleanText(req.body?.reason, 500));
      if (reason.length < 10) return res.status(400).json({ error: 'Explain in a sentence why this is not a problem.' });
      reviews[flag.key] = { reason, by: req.user.name, at: new Date().toISOString() };
    }
    db.prepare('UPDATE applications SET flag_reviews_json = ? WHERE id = ?').run(JSON.stringify(reviews), req.application.id);
    audit(req, req.body?.undo === true ? 'WARNING_REOPENED' : 'WARNING_EXPLAINED', req.application.id, `${flag.text} ${reviews[flag.key]?.reason || ''}`.slice(0, 500));
    res.json({ ok: true });
  });

  app.put('/api/documents/:docId/source', ...officerOnly, (req, res) => {
    const doc = db.prepare('SELECT * FROM application_documents WHERE id = ?').get(Number(req.params.docId) || 0);
    const a = doc && db.prepare('SELECT * FROM applications WHERE id = ?').get(doc.application_id);
    if (!a || a.status === 'Erased') return res.status(404).json({ error: 'Paper not found' });
    if (a.decision === 'Approved') return res.status(409).json({ error: 'This application is already approved.' });
    const status = req.body?.status || null;
    const note = maskAadhaarInText(cleanText(req.body?.note, 500));
    if (status && !Object.hasOwn(SOURCE_STATUSES, status)) return res.status(400).json({ error: 'Choose how you checked this paper.' });
    if (status && note.length < 5) return res.status(400).json({ error: 'Say how you checked it, for example the office and reference number.' });
    db.prepare('UPDATE application_documents SET source_status = ?, source_note = ?, source_by = ?, source_at = ? WHERE id = ?')
      .run(status, status ? note : null, status ? req.user.name : null, status ? new Date().toISOString() : null, doc.id);
    audit(req, 'PAPER_CONFIRMATION', a.id, `${DOC_LABELS[doc.doc_type]}: ${status ? SOURCE_STATUSES[status].label : 'cleared'}`);
    res.json({ ok: true });
  });

  app.post('/api/applications/:id/decision', ...officerApp, async (req, res) => {
    const a = req.application;
    const decision = req.body?.decision;
    const reason = cleanText(req.body?.reason, 1000);
    if (!['Approved', 'Rejected'].includes(decision)) return res.status(400).json({ error: 'Choose approve or reject.' });
    if (a.decision === 'Approved') return res.status(409).json({ error: 'Already approved. To undo it, revoke the certificate.' });
    if (decision === 'Rejected' && reason.length < 5) return res.status(400).json({ error: 'Give the buyer a reason.' });
    if (decision === 'Approved') {
      const blockers = approvalBlockers(a, req.land, examine(a, req.land));
      if (blockers.length) return res.status(409).json({ error: `This cannot be approved yet: ${blockers.length} item${blockers.length > 1 ? 's are' : ' is'} still open. ${blockers[0]}.`, blockers });
    }
    const reasons = JSON.parse(a.rejection_reasons_json || '[]');
    if (decision === 'Rejected') reasons.push(`Officer: ${reason}`);
    db.prepare("UPDATE applications SET status = ?, decision = ?, rejection_reasons_json = ?, decided_by = ?, decided_at = datetime('now'), updated_at = datetime('now') WHERE id = ?")
      .run(decision, decision, JSON.stringify(reasons), req.user.name, a.id);
    recordDecision(req, decision, reason);
    audit(req, `OFFICER_${decision.toUpperCase()}`, a.id, reason || 'All checks cleared');
    await notify(a, `${a.id} ${decision.toLowerCase()}`, `A verification officer marked ${a.id} as ${decision.toLowerCase()}. ${reason}`);
    res.json({ id: a.id, decision });
  });

  app.post('/api/applications/:id/revoke', ...officerApp, async (req, res) => {
    const a = req.application;
    const reason = cleanText(req.body?.reason, 500);
    if (a.decision !== 'Approved') return res.status(409).json({ error: 'There is no active certificate to revoke.' });
    if (reason.length < 5) return res.status(400).json({ error: 'Give a reason for revoking.' });
    ensureCertificate(a);
    db.prepare("UPDATE certificates SET revoked_at = datetime('now'), revoked_reason = ? WHERE application_id = ?").run(reason, a.id);
    db.prepare("UPDATE applications SET status = 'Rejected', decision = 'Rejected', rejection_reasons_json = ?, updated_at = datetime('now') WHERE id = ?")
      .run(JSON.stringify([`Certificate revoked: ${reason}`]), a.id);
    recordDecision(req, 'Revoked', reason);
    audit(req, 'CERTIFICATE_REVOKED', a.id, reason);
    await notify(a, `certificate revoked for ${a.id}`, reason);
    res.json({ ok: true });
  });

  app.post('/api/applications/:id/request-documents', ...officerApp, async (req, res) => {
    const a = req.application;
    const asked = Array.isArray(req.body?.requestedDocs) ? req.body.requestedDocs : [];
    const wanted = [...new Set(asked)].filter((d) => isDocAllowed(req.land?.category, d));
    const note = cleanText(req.body?.note, 1000);
    if (a.decision === 'Approved') return res.status(409).json({ error: 'This application is already approved.' });
    if (!wanted.length) return res.status(400).json({ error: 'Select at least one document to request.' });
    db.prepare("UPDATE applications SET status = 'More Documents Requested', decision = 'Pending', requested_docs_json = ?, updated_at = datetime('now') WHERE id = ?").run(JSON.stringify(wanted), a.id);
    if (note) db.prepare("INSERT INTO application_comments (application_id, author_name, author_role, comment) VALUES (?, ?, 'officer', ?)").run(a.id, req.user.name, note);
    audit(req, 'REQUEST_MORE_DOCUMENTS', a.id, wanted.join(', '));
    await notify(a, `documents needed for ${a.id}`, `An officer needs more documents from you. Log in to see which ones. ${note}`);
    res.json({ ok: true });
  });

  // Pages are sent as pictures, so nobody has to open the uploaded file itself
  app.get('/api/documents/:docId/pages/:page', ...auth, async (req, res) => {
    const doc = db.prepare('SELECT * FROM application_documents WHERE id = ?').get(Number(req.params.docId) || 0);
    const owner = doc && db.prepare('SELECT * FROM applications WHERE id = ?').get(doc.application_id);
    if (!doc || !canAccess(req.user, owner) || !doc.file_path || !fs.existsSync(doc.file_path)) return res.status(404).json({ error: 'Page not found' });
    const page = Number(req.params.page);
    const image = Number.isInteger(page) ? await renderDocumentPage(decryptBuffer(fs.readFileSync(doc.file_path)), doc.mime_type, page) : null;
    if (!image) return res.status(404).json({ error: 'Page not found' });
    audit(req, 'DOCUMENT_VIEWED', doc.application_id, `${doc.doc_type}, page ${page}`);
    res.setHeader('Content-Type', image.type);
    res.send(image.body);
  });

  app.get('/api/documents/:docId/file', ...auth, (req, res) => {
    const doc = db.prepare('SELECT * FROM application_documents WHERE id = ?').get(Number(req.params.docId) || 0);
    const owner = doc && db.prepare('SELECT * FROM applications WHERE id = ?').get(doc.application_id);
    if (!doc || !canAccess(req.user, owner) || !doc.file_path || !fs.existsSync(doc.file_path)) return res.status(404).json({ error: 'File not found' });
    audit(req, 'DOCUMENT_VIEWED', doc.application_id, doc.doc_type);
    res.setHeader('Content-Type', doc.mime_type);
    res.send(decryptBuffer(fs.readFileSync(doc.file_path)));
  });

  /* ---------------- Reports and certificates ---------------- */
  const sendPdf = (res, name, pdf) => {
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${name}.pdf"`);
    res.send(pdf);
  };

  app.get('/api/applications/:id/report.pdf', ...ownApp, async (req, res) => {
    const view = presentApplication(req.application, req.user);
    sendPdf(res, `${view.id}-verification-report`, await generateVerificationReportPdf({
      ...view,
      location: req.land?.location,
      categoryLabel: categoryLabel(view.category),
      officialChecks: officialChecks(view.category).map((c) => ({ ...c, ...(view.official_checks[c.key] || { status: null }) }))
    }, view.documents));
  });

  function ensureCertificate(a) {
    const existing = db.prepare('SELECT * FROM certificates WHERE application_id = ?').get(a.id);
    if (existing && !existing.revoked_at) return existing;
    if (existing) {
      // Approved again after a revocation: keep the revoked one findable, and issue a new ID.
      db.prepare("UPDATE certificates SET application_id = application_id || ':revoked:' || cert_id WHERE cert_id = ?").run(existing.cert_id);
    }
    const land = db.prepare('SELECT * FROM lands WHERE id = ?').get(a.land_id);
    const duty = calculateKarnatakaStampDuty({ priceInr: a.agreed_price_inr, guidanceValueInr: land?.guidance_value_inr, rural: ['village', 'agricultural'].includes(land?.category) });
    const cert = {
      cert_id: randomId('CERT'), application_id: a.id, survey_number: a.survey_number, buyer_name: a.buyer_name, seller_name: a.seller_name,
      agreed_price_inr: a.agreed_price_inr, stamp_duty_inr: duty.totalStampDuty, registration_fee_inr: duty.registrationFee,
      issued_at: stamp(0), expires_at: stamp(CERT_DAYS)
    };
    const signature = signCertificate(cert);
    db.prepare(`
      INSERT INTO certificates (cert_id, application_id, survey_number, buyer_name, seller_name, agreed_price_inr, stamp_duty_inr, registration_fee_inr, cert_hash, issued_at, expires_at, signature, officer_name)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(cert.cert_id, cert.application_id, cert.survey_number, cert.buyer_name, cert.seller_name, cert.agreed_price_inr, cert.stamp_duty_inr, cert.registration_fee_inr,
      computeSha256(Buffer.from(signature)), cert.issued_at, cert.expires_at, signature, a.decided_by || '');
    return db.prepare('SELECT * FROM certificates WHERE cert_id = ?').get(cert.cert_id);
  }
  const approvedOnly = (req, res, next) => (req.application.decision === 'Approved' ? next() : res.status(400).json({ error: 'A certificate is issued once an officer approves the application.' }));

  app.get('/api/applications/:id/certificate', ...ownApp, approvedOnly, (req, res) => {
    const { cert_id, issued_at, expires_at } = ensureCertificate(req.application);
    res.json({ cert_id, issued_at, expires_at });
  });

  app.get('/api/applications/:id/certificate.pdf', ...ownApp, approvedOnly, async (req, res) => {
    const cert = ensureCertificate(req.application);
    const url = `${process.env.APP_BASE_URL || 'http://localhost:5173'}/verify/${cert.cert_id}`;
    sendPdf(res, cert.cert_id, await generateTransferCertificatePdf({ ...cert, location: req.land?.location }, url));
  });

  // Open to anyone, so names are masked and the price is left out.
  app.get('/api/verify-certificate/:certId', publicLimiter, (req, res) => {
    const cert = db.prepare('SELECT * FROM certificates WHERE cert_id = ?').get(cleanText(req.params.certId, 60).toUpperCase());
    if (!cert) return res.status(404).json({ valid: false, error: 'Certificate not found' });
    // Revoking changes neither the signed details nor the signature
    const signatureValid = verifyCertificate({ ...cert, application_id: cert.application_id.split(':revoked:')[0] });
    const expired = !!cert.expires_at && cert.expires_at < stamp(0);
    const status = !signatureValid ? 'invalid' : cert.revoked_at ? 'revoked' : expired ? 'expired' : 'valid';
    const place = db.prepare('SELECT l.district FROM applications a JOIN lands l ON l.id = a.land_id WHERE a.id = ?').get(cert.application_id.split(':revoked:')[0]);
    res.json({
      valid: status === 'valid', status, revoked: !!cert.revoked_at, signatureValid,
      certificate: {
        cert_id: cert.cert_id, survey_number: cert.survey_number, district: place?.district || null,
        issued_at: cert.issued_at, expires_at: cert.expires_at, revoked_at: cert.revoked_at, officer_name: cert.officer_name || null,
        buyer_name: maskName(cert.buyer_name), seller_name: maskName(cert.seller_name), cert_hash: cert.cert_hash,
        sample: cert.cert_id === 'CERT-2026-001'
      }
    });
  });
  app.get('/api/public-key', publicLimiter, (_req, res) => res.type('text/plain').send(publicKeyPem()));

  return { canAccess, presentApplication };
}
