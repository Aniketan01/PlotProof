import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';

const getJwtSecret = () => process.env.JWT_SECRET || 'plotproof_dev_jwt_secret_change_in_prod';
const getJwtExpires = () => process.env.JWT_EXPIRES_IN || '2h';

export function hashPassword(password) {
  return bcrypt.hashSync(String(password), 10);
}

export function verifyPassword(password, hash) {
  if (!hash) return false;
  return bcrypt.compareSync(String(password), hash);
}

export function signJwt(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role, name: user.name, nationalId: user.national_id },
    getJwtSecret(),
    { expiresIn: getJwtExpires() }
  );
}

export function verifyJwt(token) {
  return jwt.verify(token, getJwtSecret());
}

// "b32:" secrets work with Google Authenticator and similar apps; plain ones are demo-only.
function totpKey(secret) {
  if (!String(secret).startsWith('b32:')) return Buffer.from(secret, 'utf8');
  let bits = '';
  for (const ch of secret.slice(4)) bits += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(ch).toString(2).padStart(5, '0');
  return Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
}

/** Short-lived proof that the password step was passed; it cannot be used as a login. */
export const signPending2fa = (user) => jwt.sign({ pending2fa: user.id }, getJwtSecret(), { expiresIn: '5m' });

// RFC 6238 TOTP (6-digit, 30s window) using Node crypto
export function generateTotpCode(secret, stepOffset = 0, nowMs = Date.now()) {
  const counter = Math.floor(nowMs / 1000 / 30) + stepOffset;
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', totpKey(secret)).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code = ((hmac[offset] & 0x7f) << 24)
    | ((hmac[offset + 1] & 0xff) << 16)
    | ((hmac[offset + 2] & 0xff) << 8)
    | (hmac[offset + 3] & 0xff);
  return String(code % 1000000).padStart(6, '0');
}

export function verifyTotpCode(secret, inputCode, nowMs = Date.now()) {
  const clean = String(inputCode || '').trim();
  if (!/^\d{6}$/.test(clean) || !secret) return false;
  for (const offset of [-1, 0, 1]) {
    if (generateTotpCode(secret, offset, nowMs) === clean) return true;
  }
  return false;
}

export function validateRegistrationInput({ name, email, password, role }) {
  const errors = [];
  if (!name || String(name).trim().length < 2) errors.push('Valid full name is required');
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email))) errors.push('Valid email is required');
  if (!password || String(password).length < 8 || String(password).length > 72) errors.push('Password must be 8 to 72 characters');
  if (!['buyer', 'seller', 'officer'].includes(role)) errors.push('Invalid role');
  return { valid: errors.length === 0, errors };
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Authentication token required' });
  try {
    const claims = verifyJwt(token);
    if (!claims.id || claims.pending2fa) throw new Error('not a session');
    req.user = claims;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session token' });
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Authentication required' });
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: `Forbidden: requires role ${roles.join(' or ')}` });
    }
    next();
  };
}
