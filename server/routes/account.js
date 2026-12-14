import fs from 'node:fs';
import { NOTICE_VERSION, cleanText, randomId } from '../app.js';
import { logAudit } from '../services/auditService.js';
import { sendEmail, sendStatusNotification } from '../services/notificationService.js';
import { sendSms } from '../services/smsService.js';
import {
  hashPassword, verifyPassword, signJwt, signPending2fa, verifyJwt, generateTotpCode, verifyTotpCode,
  validateRegistrationInput, requireAuth
} from '../services/authService.js';

const REQUEST_TYPES = ['grievance', 'access', 'correction', 'erasure'];
const REPLY_DAYS = 90;

/** Sign-up, login, and each person's rights over their own data. */
export function accountRoutes(ctx, { canAccess, presentApplication }) {
  const { app, db, demo, limiter, auth, officerOnly, userById, publicUser, activeConsent, codes, otpLimiter, tryLimiter, audit } = ctx;
  const formLimiter = limiter(10, 'Too many requests sent. Please wait 15 minutes.');
  const loginLimiter = limiter(10, 'Too many failed logins. Please wait 15 minutes and try again.', { skipSuccessfulRequests: true });
  const accountLimiter = limiter(10, 'Too many failed logins for this account. Please wait 15 minutes.', {
    skipSuccessfulRequests: true, keyGenerator: (req) => `acct:${cleanText(req.body?.email).toLowerCase()}`
  });
  const auditUser = (req, user, action, details = '') => logAudit(db, {
    actorName: user?.name || 'Visitor', actorRole: user?.role || 'public', action, targetId: user ? `USER-${user.id}` : null, details, ip: req.ip
  });

  /* ---------------- Sign-up and login ---------------- */
  app.post('/api/auth/register', formLimiter, (req, res) => {
    const { name, email, phone, role = 'buyer', password, consent } = req.body || {};
    if (role === 'officer') return res.status(403).json({ error: 'Officer accounts are created by a PlotProof administrator.' });
    const validation = validateRegistrationInput({ name, email, password, role });
    if (!validation.valid) return res.status(400).json({ error: validation.errors.join('. ') });
    if (consent !== true) return res.status(400).json({ error: 'Please read and agree to the privacy notice to continue.' });
    const cleanEmail = cleanText(email).toLowerCase();
    if (db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail)) return res.status(409).json({ error: 'This email is already registered. Please log in.' });

    const info = db.prepare(`
      INSERT INTO users (name, email, phone, national_id, role, department, password_hash) VALUES (?, ?, ?, '', ?, '', ?)
    `).run(cleanText(name, 120), cleanEmail, /^\d{10}$/.test(phone || '') ? phone : '', role, hashPassword(password));
    const user = userById(Number(info.lastInsertRowid));
    db.prepare('INSERT INTO consents (user_id, notice_version) VALUES (?, ?)').run(user.id, NOTICE_VERSION);
    auditUser(req, user, 'ACCOUNT_CREATED', `Agreed to privacy notice ${NOTICE_VERSION}`);
    res.status(201).json({ token: signJwt(user), user: publicUser(user) });
  });

  app.post('/api/auth/login', loginLimiter, accountLimiter, (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ error: 'Email and password are required' });
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanText(email).toLowerCase());
    if (!user || !verifyPassword(password, user.password_hash)) {
      auditUser(req, user, 'LOGIN_FAILED');
      return res.status(400).json({ error: 'Wrong email or password. Please try again.' });
    }
    if (user.role === 'officer') {
      if (!user.totp_secret) return res.status(403).json({ error: 'This officer account has no authenticator set up. Contact your administrator.' });
      return res.json({ requires2fa: true, pendingToken: signPending2fa(user), demoTotp: demo ? generateTotpCode(user.totp_secret) : undefined });
    }
    res.json({ token: signJwt(user), user: publicUser(user) });
  });

  app.post('/api/auth/verify-2fa', tryLimiter, (req, res) => {
    let user = null;
    try {
      user = userById(verifyJwt(req.body?.pendingToken).pending2fa ?? -1);
    } catch { /* expired or invalid */ }
    if (!user) return res.status(400).json({ error: 'Please enter your password again.' });
    if (!user.totp_secret || !verifyTotpCode(user.totp_secret, req.body?.totpCode)) {
      auditUser(req, user, 'OFFICER_2FA_FAILED');
      return res.status(400).json({ error: 'That authenticator code is not correct.' });
    }
    auditUser(req, user, 'OFFICER_2FA_LOGIN', '2FA verified');
    res.json({ token: signJwt(user), user: publicUser(user) });
  });

  // One-time-code login: by email, or by a mobile number the user has already proved is theirs
  app.post('/api/auth/otp', otpLimiter, async (req, res) => {
    const id = cleanText(req.body?.emailOrPhone).toLowerCase();
    if (!id) return res.status(400).json({ error: 'Enter your email or mobile number.' });
    const isPhone = /^\d{10}$/.test(id);
    const user = isPhone
      ? db.prepare("SELECT * FROM users WHERE phone = ? AND phone_verified = 1 AND role != 'officer'").get(id)
      : db.prepare("SELECT * FROM users WHERE email = ? AND role != 'officer'").get(id);
    let code;
    if (user) {
      code = codes.issue(`login:${id}`, { userId: user.id });
      const message = `${code} is your PlotProof login code. It expires in ${codes.minutes} minutes. Do not share it.`;
      const result = isPhone ? await sendSms(id, message) : await sendEmail(user.email, 'Your PlotProof login code', message);
      if (!demo && !result.sent) console.error('Login code could not be delivered:', result.reason);
    }
    // The same answer either way, so this cannot be used to find out who has an account.
    res.json({ ok: true, demoOtp: demo ? code : undefined });
  });

  app.post('/api/auth/otp/verify', tryLimiter, (req, res) => {
    const result = codes.use(`login:${cleanText(req.body?.emailOrPhone).toLowerCase()}`, req.body?.otp);
    if (result.error) return res.status(result.status).json({ error: result.error });
    const user = userById(result.data.userId);
    if (!user) return res.status(400).json({ error: 'Please request a new code.' });
    res.json({ token: signJwt(user), user: publicUser(user) });
  });

  app.get('/api/auth/me', ...auth, (req, res) => res.json({ user: req.user }));

  /* ---------------- Confirming a mobile number ---------------- */
  app.post('/api/me/phone/otp', ...auth, otpLimiter, async (req, res) => {
    const phone = cleanText(req.body?.phone);
    if (!/^[6-9]\d{9}$/.test(phone)) return res.status(400).json({ error: 'Enter a valid 10-digit mobile number.' });
    const code = codes.issue(`phone:${req.user.id}`, { phone });
    const result = await sendSms(phone, `${code} is your PlotProof code to confirm this mobile number. It expires in ${codes.minutes} minutes.`);
    if (!demo && !result.sent) return res.status(503).json({ error: 'We could not send an SMS right now. Please try again later.' });
    res.json({ ok: true, demoOtp: demo ? code : undefined });
  });

  app.post('/api/me/phone/verify', ...auth, tryLimiter, (req, res) => {
    const result = codes.use(`phone:${req.user.id}`, req.body?.otp);
    if (result.error) return res.status(result.status).json({ error: result.error });
    const { phone } = result.data;
    db.prepare('UPDATE users SET phone_verified = 0 WHERE phone = ? AND id != ?').run(phone, req.user.id);
    db.prepare('UPDATE users SET phone = ?, phone_verified = 1 WHERE id = ?').run(phone, req.user.id);
    audit(req, 'PHONE_VERIFIED', `USER-${req.user.id}`);
    res.json({ user: publicUser(userById(req.user.id)) });
  });

  /* ---------------- Privacy rights (DPDP Act, 2023) ---------------- */
  app.get('/api/me/privacy', ...auth, (req, res) => res.json({
    consent: activeConsent(req.user.id) || null,
    noticeVersion: NOTICE_VERSION,
    requests: db.prepare('SELECT id, type, message, status, response, due_at, created_at, resolved_at FROM privacy_requests WHERE user_id = ? ORDER BY created_at DESC').all(req.user.id)
  }));

  app.post('/api/me/consent', ...auth, (req, res) => {
    const agree = req.body?.agree === true;
    db.prepare("UPDATE consents SET withdrawn_at = datetime('now') WHERE user_id = ? AND withdrawn_at IS NULL").run(req.user.id);
    if (agree) db.prepare('INSERT INTO consents (user_id, notice_version) VALUES (?, ?)').run(req.user.id, NOTICE_VERSION);
    audit(req, agree ? 'CONSENT_GIVEN' : 'CONSENT_WITHDRAWN', `USER-${req.user.id}`, `Notice ${NOTICE_VERSION}`);
    res.json({ consent: activeConsent(req.user.id) || null });
  });

  app.get('/api/me/export', ...auth, (req, res) => {
    audit(req, 'DATA_EXPORTED', `USER-${req.user.id}`);
    res.json({
      exportedAt: new Date().toISOString(),
      account: req.user,
      consents: db.prepare('SELECT notice_version, given_at, withdrawn_at FROM consents WHERE user_id = ?').all(req.user.id),
      requests: db.prepare('SELECT id, type, message, status, response, created_at, resolved_at FROM privacy_requests WHERE user_id = ?').all(req.user.id),
      properties: db.prepare('SELECT id, survey_number, location, area, current_owner, category, guidance_value_inr FROM lands WHERE added_by = ?').all(req.user.id),
      applications: req.user.role === 'officer' ? [] : db.prepare('SELECT * FROM applications').all().filter((a) => canAccess(req.user, a)).map((a) => presentApplication(a, req.user))
    });
  });

  // Anyone can write to us; a logged-in request is tied to the account.
  const optionalAuth = (req, res, next) => (req.headers.authorization ? requireAuth(req, res, next) : next());
  app.post('/api/privacy-requests', formLimiter, optionalAuth, (req, res) => {
    const user = req.user ? userById(req.user.id) : null;
    const type = cleanText(req.body?.type);
    const name = cleanText(user?.name || req.body?.name, 120);
    const email = cleanText(user?.email || req.body?.email, 160).toLowerCase();
    const message = cleanText(req.body?.message, 2000);
    if (!REQUEST_TYPES.includes(type)) return res.status(400).json({ error: 'Choose what your request is about.' });
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Enter your name and a valid email address.' });
    if (message.length < 10 && ['grievance', 'correction'].includes(type)) return res.status(400).json({ error: 'Please describe your request in a few words.' });

    const id = randomId('REQ');
    const dueAt = new Date(Date.now() + REPLY_DAYS * 86400000).toISOString().slice(0, 10);
    db.prepare('INSERT INTO privacy_requests (id, user_id, name, email, type, message, due_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(id, user?.id ?? null, name, email, type, message, dueAt);
    logAudit(db, { actorName: user?.name || 'Visitor', actorRole: user?.role || 'public', action: 'PRIVACY_REQUEST', targetId: id, details: type, ip: req.ip });
    res.status(201).json({ id, dueAt });
  });

  app.get('/api/privacy-requests', ...officerOnly, (_req, res) => {
    res.json(db.prepare("SELECT * FROM privacy_requests ORDER BY status = 'Open' DESC, due_at ASC LIMIT 300").all());
  });

  function eraseUser(userId) {
    const appIds = db.prepare('SELECT id FROM applications WHERE buyer_user_id = ?').all(userId).map((a) => a.id);
    const files = appIds.flatMap((id) => db.prepare('SELECT file_path FROM application_documents WHERE application_id = ?').all(id).map((d) => d.file_path)).filter(Boolean);
    db.exec('BEGIN');
    try {
      for (const id of appIds) {
        db.prepare('DELETE FROM application_documents WHERE application_id = ?').run(id);
        db.prepare('DELETE FROM application_comments WHERE application_id = ?').run(id);
        db.prepare('DELETE FROM ownership_links WHERE application_id = ?').run(id);
        db.prepare('DELETE FROM decision_records WHERE application_id = ?').run(id);
        db.prepare('DELETE FROM notification_logs WHERE application_id = ?').run(id);
        db.prepare("UPDATE certificates SET buyer_name = 'Erased', seller_name = 'Erased', revoked_at = datetime('now'), revoked_reason = 'Holder asked for their data to be erased' WHERE application_id = ?").run(id);
        db.prepare("UPDATE applications SET buyer_name = 'Erased', buyer_national_id = '', buyer_email = '', seller_name = 'Erased', seller_phone = '', buyer_user_id = NULL, rejection_reasons_json = '[]', doc_breakdown_json = '{}', official_checks_json = '{}', flag_reviews_json = '{}', status = 'Erased', decision = 'Erased' WHERE id = ?").run(id);
      }
      db.prepare("UPDATE lands SET current_owner = 'Erased', added_by = -1 WHERE added_by = ?").run(userId);
      db.prepare('DELETE FROM consents WHERE user_id = ?').run(userId);
      db.prepare("DELETE FROM users WHERE id = ? AND role != 'officer'").run(userId);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
    files.forEach((f) => fs.rmSync(f, { force: true }));
  }

  app.post('/api/privacy-requests/:id/resolve', ...officerOnly, async (req, res) => {
    const request = db.prepare('SELECT * FROM privacy_requests WHERE id = ?').get(req.params.id);
    if (!request) return res.status(404).json({ error: 'Request not found' });
    if (request.status !== 'Open') return res.status(409).json({ error: 'This request is already closed.' });
    const response = cleanText(req.body?.response, 2000);
    const erase = req.body?.erase === true;
    if (response.length < 5) return res.status(400).json({ error: 'Write a short reply for the person.' });
    if (erase) {
      if (request.type !== 'erasure' || !request.user_id) return res.status(400).json({ error: 'Only an erasure request made from a logged-in account can erase data.' });
      eraseUser(request.user_id);
    }
    db.prepare("UPDATE privacy_requests SET status = 'Closed', response = ?, resolved_at = datetime('now') WHERE id = ?").run(response, request.id);
    audit(req, erase ? 'DATA_ERASED' : 'PRIVACY_REQUEST_CLOSED', request.id, request.type);
    await sendStatusNotification(db, { recipientEmail: request.email, subject: `PlotProof: reply to ${request.id}`, body: response });
    res.json({ ok: true });
  });
}
