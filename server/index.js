import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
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
    res.json({ ok: true, service: 'plotproof-api', phase: 1 });
  });

  app.get('/api/lands', (_req, res) => {
    const rows = db.prepare('SELECT * FROM lands ORDER BY id ASC').all();
    res.json(rows);
  });

  app.get('/api/transfers', (_req, res) => {
    const rows = db.prepare('SELECT * FROM transfers ORDER BY transfer_date DESC').all();
    res.json(rows.map((r) => ({ ...r, steps: JSON.parse(r.steps_json || '{}') })));
  });

  app.get('/api/applications', (_req, res) => {
    const apps = db.prepare('SELECT * FROM applications ORDER BY created_at DESC').all();
    const docsStmt = db.prepare('SELECT * FROM application_documents WHERE application_id = ?');
    const enriched = apps.map((a) => ({
      ...a,
      rejection_reasons: JSON.parse(a.rejection_reasons_json || '[]'),
      doc_breakdown: JSON.parse(a.doc_breakdown_json || '{}'),
      timeline: JSON.parse(a.timeline_json || '[]'),
      documents: docsStmt.all(a.id).map((d) => ({
        ...d,
        extracted: JSON.parse(d.extracted_json || '{}'),
        quality: JSON.parse(d.quality_json || '{}')
      }))
    }));
    res.json(enriched);
  });

  app.post('/api/applications', (req, res) => {
    const { landId, buyerName, buyerNationalId, buyerEmail, agreedPriceInr } = req.body;
    const land = db.prepare('SELECT * FROM lands WHERE id = ?').get(landId);
    if (!land) return res.status(404).json({ error: 'Land parcel not found' });
    if (!buyerName || !buyerNationalId) {
      return res.status(400).json({ error: 'buyerName and buyerNationalId are required' });
    }

    const appId = `APP-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;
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
  app.post('/api/ocr/preview', upload.single('file'), async (req, res) => {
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

  // Upload a document to an application, check quality, run OCR, extract fields
  app.post('/api/applications/:id/documents', upload.single('file'), async (req, res) => {
    try {
      const appId = req.params.id;
      const docType = req.body.docType;
      const lang = req.body.lang || 'auto';

      const application = db.prepare('SELECT * FROM applications WHERE id = ?').get(appId);
      if (!application) return res.status(404).json({ error: 'Application not found' });
      if (!req.file || !docType) return res.status(400).json({ error: 'file and docType are required' });

      const fileBuf = fs.readFileSync(req.file.path);
      const sha256Hash = crypto.createHash('sha256').update(fileBuf).digest('hex');

      const isImage = req.file.mimetype.startsWith('image/');
      const quality = isImage
        ? await checkImageQuality(req.file.path)
        : { ok: true, warnings: [], metrics: {} };

      const ocr = await runOcrOnFile(req.file.path, lang);
      const extracted = extractFieldsFromText(ocr.text);

      // Replace existing doc of same type for this application
      db.prepare('DELETE FROM application_documents WHERE application_id = ? AND doc_type = ?').run(appId, docType);

      db.prepare(`
        INSERT INTO application_documents (
          application_id, doc_type, file_name, file_path, mime_type, file_size,
          sha256_hash, ocr_lang, ocr_text, extracted_json, quality_json, confidence_score, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Uploaded')
      `).run(
        appId, docType, req.file.originalname, req.file.path, req.file.mimetype,
        req.file.size, sha256Hash, ocr.lang, ocr.text,
        JSON.stringify(extracted), JSON.stringify(quality), ocr.confidence
      );

      res.status(201).json({
        doc_type: docType,
        file_name: req.file.originalname,
        sha256_hash: sha256Hash,
        quality,
        ocr,
        extracted
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Run verification engine on an application
  app.post('/api/applications/:id/verify', (req, res) => {
    const appId = req.params.id;
    const application = db.prepare('SELECT * FROM applications WHERE id = ?').get(appId);
    if (!application) return res.status(404).json({ error: 'Application not found' });

    const land = db.prepare('SELECT * FROM lands WHERE id = ?').get(application.land_id);
    const docs = db.prepare('SELECT * FROM application_documents WHERE application_id = ?').all(appId);

    const result = evaluateApplicationVerification(application, land, docs);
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
          rejection_reasons_json = ?, doc_breakdown_json = ?, timeline_json = ?,
          updated_at = datetime('now')
      WHERE id = ?
    `).run(
      result.decision, result.decision, result.overallScore,
      JSON.stringify(result.reasons), JSON.stringify(result.docBreakdown),
      JSON.stringify(timeline), appId
    );

    res.json({ id: appId, ...result, timeline });
  });

  // Officer manual decision
  app.post('/api/applications/:id/decision', (req, res) => {
    const appId = req.params.id;
    const { decision, reason } = req.body;
    if (!['Approved', 'Rejected', 'Needs Review'].includes(decision)) {
      return res.status(400).json({ error: 'Invalid decision' });
    }
    const application = db.prepare('SELECT * FROM applications WHERE id = ?').get(appId);
    if (!application) return res.status(404).json({ error: 'Application not found' });

    const reasons = JSON.parse(application.rejection_reasons_json || '[]');
    if (reason) reasons.push(reason);

    db.prepare(`
      UPDATE applications
      SET status = ?, decision = ?, rejection_reasons_json = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(decision, decision, JSON.stringify(reasons), appId);

    res.json({ id: appId, decision, reasons });
  });

  return app;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 5000);
  const app = createApp();
  app.listen(port, () => {
    console.log(`PlotProof API running on http://localhost:${port}`);
  });
}
