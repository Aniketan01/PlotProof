import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { getDb } from './db/database.js';
import { seedDatabase } from './db/seed.js';
import { checkImageQuality } from './services/imageQuality.js';
import { runOcrOnFile } from './services/ocrService.js';
import { extractFieldsFromText } from './services/dataExtractor.js';
import { evaluateApplicationVerification } from './services/verificationEngine.js';
import { validateFileUpload, computeSha256, extractPdfMetadataHints } from './services/fileValidator.js';
import { classifyDocument } from './services/docClassifier.js';
import { sendStatusNotification } from './services/notificationService.js';
import { logAudit, queryAuditLogs } from './services/auditService.js';
import { calculateKarnatakaStampDuty } from './services/stampDuty.js';
import { generateVerificationReportPdf, generateTransferCertificatePdf } from './services/pdfService.js';
import { getAnalyticsSummary } from './services/analyticsService.js';
import {
  hashPassword,
  verifyPassword,
  signJwt,
  generateTotpCode,
  verifyTotpCode,
  validateRegistrationInput,
  requireAuth,
  requireRole
} from './services/authService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOADS_DIR = path.resolve(__dirname, './uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

export function createApp(dbPath) {
  const db = getDb(dbPath);
  seedDatabase(db);

  const app = express();
  app.use(cors());
  app.use(express.json());

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
    filename: (_req, file, cb) => {
      const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
      cb(null, `${Date.now()}-${safeName}`);
    }
  });
  const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'plotproof-api', phase: 5 });
  });

  // Phase 5: Rate limiter on OTP requests
  const otpLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: Number(process.env.OTP_RATE_LIMIT_MAX || 5),
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many OTP requests. Please wait before trying again.' }
  });

  const isProd = process.env.NODE_ENV === 'production';
  const publicUser = (user) => ({
    id: user.id, name: user.name, email: user.email, phone: user.phone,
    nationalId: user.national_id, role: user.role, department: user.department
  });
  // In-memory login OTP store (email -> { code, expiresAt, attempts })
  const loginOtps = new Map();

  app.post('/api/auth/register', (req, res) => {
    const { name, email, phone, nationalId, role = 'buyer', password } = req.body || {};
    if (role === 'officer') {
      return res.status(403).json({ error: 'Officer accounts are issued by the Sub-Registrar office and cannot be self-registered.' });
    }
    const validation = validateRegistrationInput({ name, email, password, role, nationalId });
    if (!validation.valid) {
      return res.status(400).json({ error: validation.errors.join(' ') });
    }
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(String(email).trim().toLowerCase());
    if (existing) return res.status(409).json({ error: 'Email already registered' });

    const totpSecret = role === 'officer' ? `PLOTPROOF_${crypto.randomBytes(8).toString('hex')}` : null;
    const info = db.prepare(`
      INSERT INTO users (name, email, phone, national_id, role, department, password_hash, totp_secret)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      name.trim(),
      email.trim().toLowerCase(),
      phone || '',
      nationalId.trim(),
      role,
      role === 'officer' ? 'Sub-Registrar Office, Zone 1' : 'Citizen Land Conveyance',
      hashPassword(password),
      totpSecret
    );

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
    const token = signJwt(user);
    res.status(201).json({
      token,
      user: { id: user.id, name: user.name, email: user.email, phone: user.phone, nationalId: user.national_id, role: user.role, department: user.department }
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ error: 'Email and password are required' });

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(String(email).trim().toLowerCase());
    if (!user || !verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    if (user.role === 'officer' && user.totp_secret) {
      return res.json({
        requires2fa: true,
        email: user.email,
        demoTotp: !isProd ? generateTotpCode(user.totp_secret) : undefined
      });
    }

    const token = signJwt(user);
    res.json({
      token,
      user: { id: user.id, name: user.name, email: user.email, phone: user.phone, nationalId: user.national_id, role: user.role, department: user.department }
    });
  });

  app.post('/api/auth/verify-2fa', (req, res) => {
    const { email, totpCode } = req.body || {};
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(String(email || '').trim().toLowerCase());
    if (!user || !user.totp_secret) return res.status(401).json({ error: 'Officer 2FA not configured' });

    if (!verifyTotpCode(user.totp_secret, totpCode)) {
      return res.status(401).json({ error: 'Invalid 2FA authenticator code' });
    }

    const token = signJwt(user);
    logAudit(db, { actorName: user.name, actorRole: 'officer', action: 'OFFICER_2FA_LOGIN', targetId: user.email, details: '2FA verified', ip: req.ip });
    res.json({
      token,
      user: { id: user.id, name: user.name, email: user.email, phone: user.phone, nationalId: user.national_id, role: user.role, department: user.department }
    });
  });

  const findUserByEmailOrPhone = (value) => {
    const v = String(value || '').trim().toLowerCase();
    if (!v) return null;
    return db.prepare('SELECT * FROM users WHERE email = ? OR phone = ?').get(v, v);
  };

  app.post('/api/auth/otp', otpLimiter, (req, res) => {
    const { emailOrPhone } = req.body || {};
    if (!emailOrPhone) return res.status(400).json({ error: 'Email or phone is required' });
    const user = findUserByEmailOrPhone(emailOrPhone);
    if (!user) return res.status(404).json({ error: 'No account found with that email or mobile number.' });
    if (user.role === 'officer') {
      return res.status(403).json({ error: 'Officers must sign in with password and authenticator code.' });
    }
    const otp = crypto.randomInt(100000, 1000000).toString();
    loginOtps.set(user.email, { code: otp, expiresAt: Date.now() + 10 * 60 * 1000, attempts: 0 });
    // TODO: deliver via SMS/email provider. Demo code is only exposed outside production.
    res.json({ ok: true, demoOtp: isProd ? undefined : otp });
  });

  app.post('/api/auth/otp/verify', otpLimiter, (req, res) => {
    const { emailOrPhone, otp } = req.body || {};
    const user = findUserByEmailOrPhone(emailOrPhone);
    const entry = user && loginOtps.get(user.email);
    if (!entry) return res.status(400).json({ error: 'Please request a new code first.' });
    if (Date.now() > entry.expiresAt) {
      loginOtps.delete(user.email);
      return res.status(400).json({ error: 'This code has expired. Please request a new one.' });
    }
    entry.attempts += 1;
    if (entry.attempts > 5) {
      loginOtps.delete(user.email);
      return res.status(429).json({ error: 'Too many wrong attempts. Please request a new code.' });
    }
    if (String(otp || '').trim() !== entry.code) {
      return res.status(401).json({ error: 'That code is not correct. Please check and try again.' });
    }
    loginOtps.delete(user.email);
    res.json({ token: signJwt(user), user: publicUser(user) });
  });

  app.get('/api/auth/me', requireAuth, (req, res) => {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    if (!user) return res.status(401).json({ error: 'Account no longer exists' });
    res.json({ user: publicUser(user) });
  });

  const officerOnly = [requireAuth, requireRole('officer')];

  // Row-level access: officers see everything, buyers/sellers only their own applications
  const canAccessApplication = (user, appRow) => {
    if (!user || !appRow) return false;
    if (user.role === 'officer') return true;
    const email = String(user.email || '').toLowerCase();
    const dbUser = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) || {};
    if (user.role === 'seller') {
      return (dbUser.phone && appRow.seller_phone === dbUser.phone) || appRow.seller_name === dbUser.name;
    }
    return String(appRow.buyer_email || '').toLowerCase() === email
      || (dbUser.national_id && appRow.buyer_national_id === dbUser.national_id);
  };

  const loadOwnApplication = (req, res, next) => {
    const appRow = db.prepare('SELECT * FROM applications WHERE id = ?').get(req.params.id);
    if (!appRow) return res.status(404).json({ error: 'Application not found' });
    if (!canAccessApplication(req.user, appRow)) {
      return res.status(403).json({ error: 'You do not have access to this application.' });
    }
    req.application = appRow;
    next();
  };
  const ownApp = [requireAuth, loadOwnApplication];

  // Protected officer-only ping for role-based permission testing
  app.get('/api/officer/ping', requireAuth, requireRole('officer'), (req, res) => {
    res.json({ ok: true, officer: req.user.email });
  });

  // Property & transfer records (personal ID numbers are never sent to the browser)
  app.get('/api/lands', requireAuth, (_req, res) => {
    const rows = db.prepare('SELECT * FROM lands ORDER BY id ASC').all();
    res.json(rows.map(({ owner_national_id: _omit, ...r }) => r));
  });

  app.get('/api/transfers', requireAuth, (_req, res) => {
    const rows = db.prepare('SELECT * FROM transfers ORDER BY transfer_date DESC').all();
    res.json(rows.map(({ new_owner_national_id: _omit, ...r }) => ({ ...r, steps: JSON.parse(r.steps_json || '{}') })));
  });

  app.get('/api/applications', requireAuth, (req, res) => {
    const apps = db.prepare('SELECT * FROM applications ORDER BY created_at DESC').all()
      .filter((a) => canAccessApplication(req.user, a));
    const docsStmt = db.prepare('SELECT * FROM application_documents WHERE application_id = ?');
    const commentsStmt = db.prepare('SELECT * FROM application_comments WHERE application_id = ? ORDER BY id ASC');
    const enriched = apps.map((a) => ({
      ...a,
      rejection_reasons: JSON.parse(a.rejection_reasons_json || '[]'),
      doc_breakdown: JSON.parse(a.doc_breakdown_json || '{}'),
      timeline: JSON.parse(a.timeline_json || '[]'),
      risk_signals: JSON.parse(a.risk_signals_json || '[]'),
      requested_docs: JSON.parse(a.requested_docs_json || '[]'),
      comments: commentsStmt.all(a.id),
      documents: docsStmt.all(a.id).map((d) => ({
        ...d,
        extracted: JSON.parse(d.extracted_json || '{}'),
        quality: JSON.parse(d.quality_json || '{}'),
        pdf_metadata: JSON.parse(d.pdf_metadata_json || '{}'),
        tamper_hints: JSON.parse(d.tamper_hints_json || '[]')
      }))
    }));
    res.json(enriched);
  });

  app.post('/api/applications', requireAuth, (req, res) => {
    const { landId, buyerName, buyerNationalId, agreedPriceInr } = req.body;
    const buyerEmail = req.user.email;
    if (req.user.role === 'seller') {
      return res.status(403).json({ error: 'Verifications are started by the buyer. Ask your buyer to start one for this property.' });
    }
    const land = db.prepare('SELECT * FROM lands WHERE id = ?').get(landId);
    if (!land) return res.status(404).json({ error: 'Land parcel not found' });
    if (!buyerName || !buyerNationalId) {
      return res.status(400).json({ error: 'buyerName and buyerNationalId are required' });
    }

    let appId;
    do {
      appId = `APP-${new Date().getFullYear()}-${crypto.randomInt(1000, 10000)}`;
    } while (db.prepare('SELECT 1 FROM applications WHERE id = ?').get(appId));
    const timeline = [
      { step: 'Submitted', done: true, at: new Date().toISOString().slice(0, 16).replace('T', ' ') },
      { step: 'OCR done', done: false, at: null },
      { step: 'Cross-checked', done: false, at: null },
      { step: 'Officer review', done: false, at: null },
      { step: 'Approved', done: false, at: null }
    ];

    db.prepare(`
      INSERT INTO applications (
        id, land_id, survey_number, buyer_name, buyer_national_id, buyer_email,
        seller_name, agreed_price_inr, status, decision, confidence_score, risk_level,
        rejection_reasons_json, doc_breakdown_json, timeline_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Submitted', 'Pending', 0, 'Low', '[]', '{}', ?)
    `).run(
      appId, land.id, land.survey_number, buyerName, buyerNationalId, buyerEmail || '',
      land.current_owner, Number(agreedPriceInr) || land.valuation_inr, JSON.stringify(timeline)
    );

    const created = db.prepare('SELECT * FROM applications WHERE id = ?').get(appId);
    res.status(201).json({
      ...created,
      rejection_reasons: [],
      doc_breakdown: {},
      timeline,
      documents: []
    });
  });

  // Preview image quality + OCR + extraction without saving to an application
  app.post('/api/ocr/preview', requireAuth, upload.single('file'), async (req, res) => {
    try {
      if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
      const lang = req.body.lang || 'auto';
      const isImage = req.file.mimetype.startsWith('image/');

      const quality = isImage
        ? await checkImageQuality(req.file.path)
        : { ok: true, warnings: [], metrics: {} };

      const ocr = await runOcrOnFile(req.file.path, lang);
      const extracted = extractFieldsFromText(ocr.text);

      res.json({ quality, ocr, extracted });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Upload a document to an application, validate file, hash, check quality, run OCR, extract fields
  app.post('/api/applications/:id/documents', ...ownApp, upload.single('file'), async (req, res) => {
    try {
      const appId = req.params.id;
      const docType = req.body.docType;
      const lang = req.body.lang || 'auto';

      const application = db.prepare('SELECT * FROM applications WHERE id = ?').get(appId);
      if (!application) return res.status(404).json({ error: 'Application not found' });
      if (!req.file || !docType) return res.status(400).json({ error: 'file and docType are required' });

      const validation = validateFileUpload(req.file);
      if (!validation.valid) {
        fs.unlinkSync(req.file.path);
        return res.status(400).json({ error: validation.errors.join(' ') });
      }

      const fileBuf = fs.readFileSync(req.file.path);
      const sha256Hash = computeSha256(fileBuf);

      const dupHashRow = db.prepare(
        'SELECT id, application_id, doc_type FROM application_documents WHERE sha256_hash = ? AND NOT (application_id = ? AND doc_type = ?)'
      ).get(sha256Hash, appId, docType);
      const duplicateHashFlag = dupHashRow ? 1 : 0;

      const isPdf = req.file.mimetype === 'application/pdf' || req.file.originalname.toLowerCase().endsWith('.pdf');
      const pdfInfo = isPdf ? extractPdfMetadataHints(fileBuf) : { metadata: {}, hints: [] };

      const isImage = req.file.mimetype.startsWith('image/');
      const quality = isImage
        ? await checkImageQuality(req.file.path)
        : { ok: true, warnings: [], metrics: {} };

      const ocr = await runOcrOnFile(req.file.path, lang);
      const extracted = extractFieldsFromText(ocr.text);
      const classification = classifyDocument(ocr.text, req.file.originalname, docType);
      const hints = [...pdfInfo.hints];
      if (!classification.matchesRequestedSlot && classification.warning) {
        hints.push(classification.warning);
      }

      // Replace existing doc of same type for this application
      db.prepare('DELETE FROM application_documents WHERE application_id = ? AND doc_type = ?').run(appId, docType);

      db.prepare(`
        INSERT INTO application_documents (
          application_id, doc_type, file_name, file_path, mime_type, file_size,
          sha256_hash, ocr_lang, ocr_text, extracted_json, quality_json,
          pdf_metadata_json, tamper_hints_json, duplicate_hash_flag, confidence_score, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Uploaded')
      `).run(
        appId, docType, req.file.originalname, req.file.path, req.file.mimetype,
        req.file.size, sha256Hash, ocr.lang, ocr.text,
        JSON.stringify(extracted), JSON.stringify(quality),
        JSON.stringify(pdfInfo.metadata), JSON.stringify(hints),
        duplicateHashFlag, ocr.confidence
      );

      res.status(201).json({
        doc_type: docType,
        file_name: req.file.originalname,
        sha256_hash: sha256Hash,
        duplicate_hash_flag: duplicateHashFlag,
        pdf_metadata: pdfInfo.metadata,
        tamper_hints: hints,
        classification,
        quality,
        ocr,
        extracted
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Seller OTP Consent Flow
  app.post('/api/applications/:id/seller-otp', ...ownApp, (req, res) => {
    const appId = req.params.id;
    const application = db.prepare('SELECT * FROM applications WHERE id = ?').get(appId);
    if (!application) return res.status(404).json({ error: 'Application not found' });

    const otp = crypto.randomInt(100000, 1000000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    db.prepare('UPDATE applications SET seller_otp = ?, seller_otp_expires_at = ? WHERE id = ?')
      .run(otp, expiresAt, appId);

    res.json({ id: appId, message: 'Seller consent OTP generated', demoOtp: isProd ? undefined : otp, expiresAt });
  });

  app.post('/api/applications/:id/seller-consent', ...ownApp, (req, res) => {
    const appId = req.params.id;
    const { otp } = req.body;
    const application = db.prepare('SELECT * FROM applications WHERE id = ?').get(appId);
    if (!application) return res.status(404).json({ error: 'Application not found' });

    if (!application.seller_otp || application.seller_otp !== String(otp || '').trim()) {
      return res.status(400).json({ error: 'Invalid seller consent OTP' });
    }
    if (application.seller_otp_expires_at && new Date(application.seller_otp_expires_at) < new Date()) {
      return res.status(400).json({ error: 'Seller consent OTP has expired' });
    }

    db.prepare(`
      UPDATE applications
      SET seller_consent = 1, seller_consented_at = datetime('now'), seller_otp = NULL
      WHERE id = ?
    `).run(appId);

    res.json({ id: appId, seller_consent: 1 });
  });

  // Run verification engine on an application
  app.post('/api/applications/:id/verify', ...ownApp, async (req, res) => {
    const appId = req.params.id;
    const application = db.prepare('SELECT * FROM applications WHERE id = ?').get(appId);
    if (!application) return res.status(404).json({ error: 'Application not found' });

    if (!application.seller_consent) {
      return res.status(400).json({ error: 'Seller OTP consent is required before verification can proceed.' });
    }

    const land = db.prepare('SELECT * FROM lands WHERE id = ?').get(application.land_id);
    const docs = db.prepare('SELECT * FROM application_documents WHERE application_id = ?').all(appId);

    const result = evaluateApplicationVerification(application, land, docs, { db });
    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const timeline = [
      { step: 'Submitted', done: true, at: application.created_at },
      { step: 'OCR done', done: docs.length > 0, at: nowStr },
      { step: 'Cross-checked', done: true, at: nowStr },
      { step: 'Officer review', done: result.decision !== 'Needs Review', at: result.decision !== 'Needs Review' ? nowStr : null },
      { step: result.decision === 'Rejected' ? 'Rejected' : 'Approved', done: result.decision === 'Approved' || result.decision === 'Rejected', at: result.decision !== 'Needs Review' ? nowStr : null }
    ];

    db.prepare(`
      UPDATE applications
      SET status = ?, decision = ?, confidence_score = ?,
          risk_level = ?, risk_score = ?, risk_signals_json = ?,
          rejection_reasons_json = ?, doc_breakdown_json = ?, timeline_json = ?,
          updated_at = datetime('now')
      WHERE id = ?
    `).run(
      result.decision, result.decision, result.overallScore,
      result.riskLevel, result.riskScore, JSON.stringify(result.riskSignals),
      JSON.stringify(result.reasons), JSON.stringify(result.docBreakdown),
      JSON.stringify(timeline), appId
    );

    logAudit(db, {
      actorName: req.user.name || application.buyer_name,
      actorRole: req.user.role,
      action: 'VERIFY_APPLICATION',
      targetId: appId,
      details: `Score: ${result.overallScore}%, Decision: ${result.decision}, Risk: ${result.riskLevel}`,
      ip: req.ip
    });

    await sendStatusNotification(db, {
      applicationId: appId,
      recipientEmail: application.buyer_email,
      subject: `PlotProof Update: ${appId} is ${result.decision}`,
      body: `Application ${appId} (${application.survey_number}) verification completed. Score: ${result.overallScore}%, Status: ${result.decision}.`
    });

    res.json({ id: appId, ...result, timeline });
  });

  // Officer manual decision
  app.post('/api/applications/:id/decision', ...officerOnly, async (req, res) => {
    const appId = req.params.id;
    const { decision, reason } = req.body;
    const officerName = req.user.name || 'Sub-Registrar Officer';
    if (!['Approved', 'Rejected', 'Needs Review'].includes(decision)) {
      return res.status(400).json({ error: 'Invalid decision' });
    }
    const application = db.prepare('SELECT * FROM applications WHERE id = ?').get(appId);
    if (!application) return res.status(404).json({ error: 'Application not found' });

    const reasons = JSON.parse(application.rejection_reasons_json || '[]');
    if (reason) reasons.push(reason);

    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const timeline = JSON.parse(application.timeline_json || '[]');
    if (timeline.length >= 5) {
      timeline[3] = { step: 'Officer review', done: true, at: nowStr };
      timeline[4] = { step: decision === 'Rejected' ? 'Rejected' : 'Approved', done: decision !== 'Needs Review', at: decision !== 'Needs Review' ? nowStr : null };
    }

    db.prepare(`
      UPDATE applications
      SET status = ?, decision = ?, rejection_reasons_json = ?, timeline_json = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(decision, decision, JSON.stringify(reasons), JSON.stringify(timeline), appId);

    logAudit(db, {
      actorName: officerName,
      actorRole: 'officer',
      action: `OFFICER_${decision.toUpperCase().replace(' ', '_')}`,
      targetId: appId,
      details: reason || `Decision set to ${decision}`,
      ip: req.ip
    });

    await sendStatusNotification(db, {
      applicationId: appId,
      recipientEmail: application.buyer_email,
      subject: `PlotProof Officer Decision: ${appId} ${decision}`,
      body: `Officer ${officerName} marked ${appId} as ${decision}. ${reason || ''}`
    });

    res.json({ id: appId, decision, reasons, timeline });
  });

  // Officer comments
  app.post('/api/applications/:id/comments', ...ownApp, (req, res) => {
    const appId = req.params.id;
    const { comment } = req.body;
    const authorName = req.user.name || 'User';
    const authorRole = req.user.role;
    if (!comment || !comment.trim()) return res.status(400).json({ error: 'Comment is required' });

    db.prepare(`
      INSERT INTO application_comments (application_id, author_name, author_role, comment)
      VALUES (?, ?, ?, ?)
    `).run(appId, authorName, authorRole, comment.trim());

    logAudit(db, {
      actorName: authorName,
      actorRole: authorRole,
      action: 'ADD_COMMENT',
      targetId: appId,
      details: comment.trim().slice(0, 120),
      ip: req.ip
    });

    res.status(201).json({ ok: true });
  });

  // Officer request more documents
  app.post('/api/applications/:id/request-documents', ...officerOnly, async (req, res) => {
    const appId = req.params.id;
    const { requestedDocs = [], note = '' } = req.body;
    const officerName = req.user.name || 'Sub-Registrar Officer';
    if (!Array.isArray(requestedDocs) || requestedDocs.length === 0) {
      return res.status(400).json({ error: 'Select at least one document to request.' });
    }
    const application = db.prepare('SELECT * FROM applications WHERE id = ?').get(appId);
    if (!application) return res.status(404).json({ error: 'Application not found' });

    db.prepare(`
      UPDATE applications
      SET status = 'More Documents Requested', requested_docs_json = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(JSON.stringify(requestedDocs), appId);

    if (note) {
      db.prepare(`
        INSERT INTO application_comments (application_id, author_name, author_role, comment)
        VALUES (?, ?, 'officer', ?)
      `).run(appId, officerName, `Requested documents (${requestedDocs.join(', ')}): ${note}`);
    }

    logAudit(db, {
      actorName: officerName,
      actorRole: 'officer',
      action: 'REQUEST_MORE_DOCUMENTS',
      targetId: appId,
      details: `Docs: ${requestedDocs.join(', ')}`,
      ip: req.ip
    });

    await sendStatusNotification(db, {
      applicationId: appId,
      recipientEmail: application.buyer_email,
      subject: `PlotProof: Additional Documents Requested for ${appId}`,
      body: `Please re-upload: ${requestedDocs.join(', ')}. ${note}`
    });

    res.json({ ok: true, requestedDocs });
  });

  // Serve uploaded document for side-by-side officer viewer
  app.get('/api/documents/:docId/file', requireAuth, (req, res) => {
    const doc = db.prepare('SELECT * FROM application_documents WHERE id = ?').get(req.params.docId);
    const owner = doc && db.prepare('SELECT * FROM applications WHERE id = ?').get(doc.application_id);
    if (doc && !canAccessApplication(req.user, owner)) {
      return res.status(403).json({ error: 'You do not have access to this document.' });
    }
    if (!doc || !doc.file_path || !fs.existsSync(doc.file_path)) {
      return res.status(404).json({ error: 'Document file not found' });
    }
    res.sendFile(path.resolve(doc.file_path));
  });

  // Audit logs viewer API
  app.get('/api/audit-logs', ...officerOnly, (req, res) => {
    const { user, action, from, to } = req.query;
    res.json(queryAuditLogs(db, { user, action, from, to }));
  });

  app.get('/api/notifications', ...officerOnly, (_req, res) => {
    res.json(db.prepare('SELECT * FROM notification_logs ORDER BY id DESC LIMIT 50').all());
  });

  // Phase 4: Downloadable PDF verification report
  app.get('/api/applications/:id/report.pdf', ...ownApp, async (req, res) => {
    const appRow = db.prepare('SELECT * FROM applications WHERE id = ?').get(req.params.id);
    if (!appRow) return res.status(404).json({ error: 'Application not found' });

    const docs = db.prepare('SELECT * FROM application_documents WHERE application_id = ?').all(appRow.id).map((d) => ({
      ...d,
      extracted: JSON.parse(d.extracted_json || '{}')
    }));
    const enrichedApp = {
      ...appRow,
      doc_breakdown: JSON.parse(appRow.doc_breakdown_json || '{}'),
      rejection_reasons: JSON.parse(appRow.rejection_reasons_json || '[]')
    };

    const pdfBuf = await generateVerificationReportPdf(enrichedApp, docs);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${appRow.id}-verification-report.pdf"`);
    res.send(pdfBuf);
  });

  // Certificates: created once per approved application
  const ensureCertificate = (appRow) => {
    let cert = db.prepare('SELECT * FROM certificates WHERE application_id = ?').get(appRow.id);
    if (cert) return cert;
    const land = db.prepare('SELECT * FROM lands WHERE id = ?').get(appRow.land_id);
    const duty = calculateKarnatakaStampDuty({ priceInr: appRow.agreed_price_inr, areaSqft: land?.area_sqft || 0 });
    let certId;
    do {
      certId = `CERT-${new Date().getFullYear()}-${crypto.randomInt(1000, 10000)}`;
    } while (db.prepare('SELECT 1 FROM certificates WHERE cert_id = ?').get(certId));
    const certHash = '0x' + crypto.createHash('sha256').update(`${certId}:${appRow.id}:${appRow.survey_number}`).digest('hex').slice(0, 40);
    db.prepare(`
      INSERT INTO certificates (
        cert_id, application_id, survey_number, buyer_name, seller_name,
        agreed_price_inr, stamp_duty_inr, registration_fee_inr, cert_hash
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(certId, appRow.id, appRow.survey_number, appRow.buyer_name, appRow.seller_name, appRow.agreed_price_inr, duty.totalStampDuty, duty.registrationFee, certHash);
    return db.prepare('SELECT * FROM certificates WHERE cert_id = ?').get(certId);
  };

  app.get('/api/applications/:id/certificate', ...ownApp, (req, res) => {
    if (req.application.decision !== 'Approved') {
      return res.status(400).json({ error: 'A certificate is issued once the application is approved.' });
    }
    res.json(ensureCertificate(req.application));
  });

  app.get('/api/applications/:id/certificate.pdf', ...ownApp, async (req, res) => {
    const appRow = req.application;
    if (appRow.decision !== 'Approved') {
      return res.status(400).json({ error: 'Certificate is only issued for Approved applications' });
    }
    const cert = ensureCertificate(appRow);
    const baseUrl = process.env.APP_BASE_URL || 'http://localhost:5173';
    const verifyUrl = `${baseUrl}/verify/${cert.cert_id}`;
    const pdfBuf = await generateTransferCertificatePdf(cert, verifyUrl);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${cert.cert_id}.pdf"`);
    res.send(pdfBuf);
  });

  // Phase 4: Public Certificate Verification endpoint
  app.get('/api/verify-certificate/:certId', (req, res) => {
    const cert = db.prepare('SELECT * FROM certificates WHERE cert_id = ?').get(req.params.certId);
    if (!cert) return res.status(404).json({ valid: false, error: 'Certificate not found' });
    res.json({ valid: true, certificate: cert });
  });

  // Phase 4: Admin Analytics Summary
  app.get('/api/analytics', ...officerOnly, (_req, res) => {
    res.json(getAnalyticsSummary(db));
  });

  // Phase 4: Karnataka Stamp Duty Calculator
  app.post('/api/stamp-duty/calculate', (req, res) => {
    res.json(calculateKarnatakaStampDuty(req.body || {}));
  });

  // Production: serve the built frontend from the same server
  const distDir = path.resolve(__dirname, '../dist');
  if (fs.existsSync(path.join(distDir, 'index.html'))) {
    app.use(express.static(distDir));
    app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile(path.join(distDir, 'index.html')));
  }

  return app;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // In development the Vite proxy expects the API on 5000; hosts like Render/Railway set PORT in production.
  const port = process.argv.includes('--dev') ? 5000 : Number(process.env.PORT || 5000);
  const app = createApp();
  app.listen(port, () => {
    console.log(`PlotProof API running on http://localhost:${port}`);
  });
}
