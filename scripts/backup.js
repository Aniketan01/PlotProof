// npm run backup          makes an encrypted backup of the database and uploaded files
// npm run backup:check    proves the newest backup can really be restored
import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { decryptBuffer, encryptBuffer } from '../server/services/secrets.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DB = process.env.DB_PATH || path.join(ROOT, 'server/data/plotproof.db');
const UPLOADS = path.join(ROOT, 'server/uploads');
const OUT = process.env.BACKUP_DIR || path.join(ROOT, 'server/data/backups');
const KEEP = 30;

export function makeBackup({ db = DB, uploads = UPLOADS, out = OUT } = {}) {
  const name = new Date().toISOString().replace(/[:.]/g, '-');
  const dir = path.join(out, name);
  fs.mkdirSync(path.join(dir, 'uploads'), { recursive: true });
  const temp = path.join(os.tmpdir(), `plotproof-${crypto.randomUUID()}.db`);
  try {
    const live = new DatabaseSync(db);
    live.prepare('VACUUM INTO ?').run(temp);
    live.close();
    fs.writeFileSync(path.join(dir, 'database.enc'), encryptBuffer(fs.readFileSync(temp)), { mode: 0o600 });
  } finally {
    fs.rmSync(temp, { force: true });
  }
  // Uploaded files are already encrypted
  for (const f of fs.readdirSync(uploads).filter((x) => x.endsWith('.enc'))) fs.copyFileSync(path.join(uploads, f), path.join(dir, 'uploads', f));
  fs.readdirSync(out).sort().slice(0, -KEEP).forEach((old) => fs.rmSync(path.join(out, old), { recursive: true, force: true }));
  return dir;
}

export function checkBackup({ out = OUT } = {}) {
  const newest = fs.existsSync(out) && fs.readdirSync(out).sort().pop();
  if (!newest) throw new Error('No backup found.');
  const dir = path.join(out, newest);
  const temp = path.join(os.tmpdir(), `plotproof-${crypto.randomUUID()}.db`);
  let db;
  try {
    fs.writeFileSync(temp, decryptBuffer(fs.readFileSync(path.join(dir, 'database.enc'))), { mode: 0o600 });
    db = new DatabaseSync(temp);
    if (db.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok') throw new Error('The database in the backup is damaged.');
    let files = 0;
    for (const d of db.prepare("SELECT file_name, file_path, sha256_hash FROM application_documents WHERE file_path LIKE '%.enc'").all()) {
      const copy = path.join(dir, 'uploads', path.basename(d.file_path.replace(/\\/g, '/')));
      if (!fs.existsSync(copy)) throw new Error(`Missing from the backup: ${d.file_name}`);
      const hash = crypto.createHash('sha256').update(decryptBuffer(fs.readFileSync(copy))).digest('hex');
      if (hash !== d.sha256_hash) throw new Error(`Damaged in the backup: ${d.file_name}`);
      files++;
    }
    return { dir, files, applications: db.prepare('SELECT COUNT(*) AS n FROM applications').get().n };
  } finally {
    db?.close();
    fs.rmSync(temp, { force: true });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--check')) {
    const r = checkBackup();
    console.log(`Backup is good: ${r.applications} applications and ${r.files} files can be restored.\n${r.dir}`);
  } else console.log(`Backup saved in ${makeBackup()}\nNow run: npm run backup:check`);
}
