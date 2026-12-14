import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { getDb } from './db/database.js';
import { seedDatabase } from './db/seed.js';
import { logAudit, queryAuditLogs, verifyAuditChain } from './services/auditService.js';
import { calculateKarnatakaStampDuty } from './services/stampDuty.js';
import { getAnalyticsSummary } from './services/analyticsService.js';
import { assertProductionConfig, signCertificate } from './services/secrets.js';
import { requireAuth, requireRole } from './services/authService.js';
import { accountRoutes } from './routes/account.js';
import { applicationRoutes } from './routes/applications.js';

const distDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');

/** The privacy notice people agree to. Change this whenever the notice text changes. */
export const NOTICE_VERSION = '2026-12-14';

export const cleanText = (value, max = 200) => String(value ?? '').trim().slice(0, max);

/** Random IDs, so nobody can walk through certificates or applications by counting. */
export const randomId = (prefix) => `${prefix}-${new Date().getFullYear()}-${[...crypto.randomBytes(10)].map((b) => '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'[b % 32]).join('')}`;

const OTP_MINUTES = 10;

/** One-time codes kept in memory: they expire, allow five tries and work once. */
function createCodeStore() {
  const codes = new Map();
  return {
    minutes: OTP_MINUTES,
    issue(key, data = {}) {
      const code = crypto.randomInt(100000, 1000000).toString();
      codes.set(key, { code, data, attempts: 0, expiresAt: Date.now() + OTP_MINUTES * 60 * 1000 });
      return code;
    },
    use(key, given) {
      const entry = codes.get(key);
      if (!entry || Date.now() > entry.expiresAt) {
        codes.delete(key);
        return { error: 'This code has expired. Please request a new one.', status: 400 };
      }
      if (++entry.attempts > 5) {
        codes.delete(key);
        return { error: 'Too many wrong attempts. Please request a new code.', status: 429 };
      }
      const a = Buffer.from(entry.code);
      const b = Buffer.from(String(given || '').trim());
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return { error: 'That code is not correct. Please check and try again.', status: 400 };
      }
      codes.delete(key);
      return { data: entry.data };
    }
  };
}

export function createApp(dbPath) {
  assertProductionConfig();
  const isProd = process.env.NODE_ENV === 'production';
  const demo = !isProd;

  const db = getDb(dbPath);
  if (demo) {
    // Sample people, properties and logins must never exist in production
    seedDatabase(db);
    for (const c of db.prepare('SELECT * FROM certificates WHERE signature IS NULL').all()) {
      db.prepare('UPDATE certificates SET signature = ? WHERE cert_id = ?').run(signCertificate(c), c.cert_id);
    }
  }

  if (isProd && db.prepare("SELECT 1 FROM users WHERE email IN ('officer@demo.plotproof.in', 'anand.verma@citizen.in')").get()) {
    throw new Error('This database contains demo logins with public passwords. Start production with a new, empty database (DB_PATH).');
  }

  const app = express();
  app.disable('x-powered-by');
  if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || false);
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'blob:'],
        fontSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
        formAction: ["'self'"],
        upgradeInsecureRequests: isProd ? [] : null
      }
    },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' }
  }));
  app.use((_req, res, next) => {
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    next();
  });
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.use(express.json({ limit: '100kb' }));

  const limiter = (max, message, extra = {}) => rateLimit({
    windowMs: 15 * 60 * 1000, max, standardHeaders: true, legacyHeaders: false, message: { error: message }, ...extra
  });

  const userById = (id) => db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  const publicUser = (user) => ({
    id: user.id, name: user.name, email: user.email, phone: user.phone, phoneVerified: !!user.phone_verified,
    role: user.role, department: user.department
  });
  // Role and phone status come from the database on every request, not from the token
  const auth = [requireAuth, (req, res, next) => {
    const user = userById(req.user.id);
    if (!user) return res.status(401).json({ error: 'This account no longer exists.' });
    req.user = publicUser(user);
    next();
  }];
  const activeConsent = (userId) => db.prepare('SELECT * FROM consents WHERE user_id = ? AND withdrawn_at IS NULL ORDER BY id DESC LIMIT 1').get(userId);

  const ctx = {
    app,
    db,
    demo,
    limiter,
    auth,
    officerOnly: [...auth, requireRole('officer')],
    userById,
    publicUser,
    activeConsent,
    needsConsent: (req, res, next) => {
      if (req.user.role !== 'officer' && !activeConsent(req.user.id)) {
        return res.status(403).json({ error: 'You have not agreed to the privacy notice. Open “Privacy & account” to review it.' });
      }
      next();
    },
    codes: createCodeStore(),
    otpLimiter: limiter(Number(process.env.OTP_RATE_LIMIT_MAX || 5), 'Too many codes requested. Please wait 15 minutes and try again.'),
    tryLimiter: limiter(20, 'Too many attempts. Please wait 15 minutes and try again.'),
    audit: (req, action, targetId, details = '') => logAudit(db, {
      actorName: req.user?.name || 'Visitor', actorRole: req.user?.role || 'public', action, targetId, details, ip: req.ip
    })
  };

  app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'plotproof-api' }));
  app.get('/api/config', (_req, res) => res.json({ demo, noticeVersion: NOTICE_VERSION }));
  app.post('/api/stamp-duty/calculate', limiter(300, 'Too many requests. Please wait a few minutes.'), (req, res) => res.json(calculateKarnatakaStampDuty(req.body || {})));

  const shared = applicationRoutes(ctx);
  accountRoutes(ctx, shared);

  app.get('/api/audit-logs', ...ctx.officerOnly, (req, res) => {
    const { user, action, from, to } = req.query;
    res.json(queryAuditLogs(db, { user, action, from, to }));
  });
  app.get('/api/audit-logs/verify', ...ctx.officerOnly, (_req, res) => res.json(verifyAuditChain(db)));
  app.get('/api/analytics', ...ctx.officerOnly, (_req, res) => res.json(getAnalyticsSummary(db)));

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

  // Production: serve the built website from the same server
  if (fs.existsSync(path.join(distDir, 'index.html'))) {
    app.use(express.static(distDir));
    app.get(/.*/, (_req, res) => res.sendFile(path.join(distDir, 'index.html')));
  }

  // Never show internal error details to visitors
  app.use((err, _req, res, _next) => {
    if (err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'This file is larger than 10 MB.' });
    const status = err.status >= 400 && err.status < 500 ? err.status : 500;
    if (status === 500) console.error(err);
    res.status(status).json({ error: status === 500 ? 'Something went wrong on our side. Please try again.' : err.message });
  });

  return app;
}
