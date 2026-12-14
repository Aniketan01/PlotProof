// Usage: OFFICER_PASSWORD='...' node scripts/create-officer.js "Full Name" officer@example.com
import 'dotenv/config';
import crypto from 'node:crypto';
import { getDb } from '../server/db/database.js';
import { hashPassword } from '../server/services/authService.js';
import { logAudit } from '../server/services/auditService.js';

const [name, email] = process.argv.slice(2);
const password = process.env.OFFICER_PASSWORD || '';
if (!name || !email || password.length < 12) {
  console.error('Usage: OFFICER_PASSWORD (12+ characters) must be set, then: npm run create-officer -- "Full Name" officer@example.com');
  process.exit(1);
}
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const secret = [...crypto.randomBytes(32)].map((b) => BASE32[b % 32]).join('');
const db = getDb();
db.prepare(`INSERT INTO users (name, email, phone, national_id, role, department, password_hash, totp_secret) VALUES (?, ?, '', 'OFFICER', 'officer', 'PlotProof Verification Desk', ?, ?)`)
  .run(name, email.trim().toLowerCase(), hashPassword(password), `b32:${secret}`);
logAudit(db, { actorName: 'System administrator', action: 'OFFICER_CREATED', targetId: email });
console.log(`Officer created. Add this key to Google Authenticator or a similar app (time-based):\n${secret}`);
