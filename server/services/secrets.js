import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEV_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../data');
const isProd = () => process.env.NODE_ENV === 'production';

/** Stops a production server from starting with missing or publicly known secrets. */
export function assertProductionConfig(env = process.env) {
  if (env.NODE_ENV !== 'production') return;
  const problems = [];
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 32 || /change_me|dev_jwt/.test(env.JWT_SECRET)) problems.push('JWT_SECRET must be a random value of at least 32 characters');
  if (!/^[0-9a-f]{64}$/i.test(env.DATA_ENCRYPTION_KEY || '')) problems.push('DATA_ENCRYPTION_KEY must be 64 hex characters');
  if (!env.CERT_SIGNING_KEY) problems.push('CERT_SIGNING_KEY (Ed25519 private key) is missing');
  if (!/^https:\/\//.test(env.APP_BASE_URL || '')) problems.push('APP_BASE_URL must be your public https:// address');
  if (problems.length) throw new Error(`PlotProof cannot start in production:\n- ${problems.join('\n- ')}\nRun "npm run generate-secrets" to create the keys.`);
}

function devFile(name, create) {
  if (isProd()) throw new Error(`Missing production secret: ${name}`);
  fs.mkdirSync(DEV_DIR, { recursive: true });
  const file = path.join(DEV_DIR, name);
  try {
    fs.writeFileSync(file, create(), { flag: 'wx', mode: 0o600 });
  } catch (err) {
    if (err.code !== 'EEXIST') throw err;
  }
  return fs.readFileSync(file, 'utf8');
}

const dataKey = () => Buffer.from(process.env.DATA_ENCRYPTION_KEY || devFile('dev-data.key', () => crypto.randomBytes(32).toString('hex')), 'hex');
const signingKey = () => crypto.createPrivateKey(
  process.env.CERT_SIGNING_KEY
    ? Buffer.from(process.env.CERT_SIGNING_KEY, 'base64').toString('utf8')
    : devFile('dev-cert.pem', () => crypto.generateKeyPairSync('ed25519').privateKey.export({ type: 'pkcs8', format: 'pem' }))
);

const MAGIC = Buffer.from('PPENC1');

/** AES-256-GCM: files are unreadable, and tampering is detected, without the key. */
export function encryptBuffer(plain) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', dataKey(), iv);
  const body = Buffer.concat([cipher.update(plain), cipher.final()]);
  return Buffer.concat([MAGIC, iv, cipher.getAuthTag(), body]);
}

export function decryptBuffer(data) {
  if (!data.subarray(0, MAGIC.length).equals(MAGIC)) return data; // file stored before encryption was added
  const at = MAGIC.length;
  const decipher = crypto.createDecipheriv('aes-256-gcm', dataKey(), data.subarray(at, at + 12));
  decipher.setAuthTag(data.subarray(at + 12, at + 28));
  return Buffer.concat([decipher.update(data.subarray(at + 28)), decipher.final()]);
}

const certPayload = (c) => Buffer.from(JSON.stringify([
  c.cert_id, c.application_id, c.survey_number, c.buyer_name, c.seller_name, Number(c.agreed_price_inr), Number(c.stamp_duty_inr), Number(c.registration_fee_inr), c.issued_at,
  ...(c.expires_at ? [c.expires_at] : [])
]));

export const signCertificate = (cert) => crypto.sign(null, certPayload(cert), signingKey()).toString('base64');
export const publicKeyPem = () => crypto.createPublicKey(signingKey()).export({ type: 'spki', format: 'pem' });
export const verifyCertificate = (cert) => {
  try {
    return !!cert.signature && crypto.verify(null, certPayload(cert), crypto.createPublicKey(signingKey()), Buffer.from(cert.signature, 'base64'));
  } catch {
    return false;
  }
};
