import { describe, it, expect } from 'vitest';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { checkBackup, makeBackup } from '../scripts/backup.js';
import { runMigrations } from '../server/db/database.js';
import { encryptBuffer } from '../server/services/secrets.js';

describe('Backups', () => {
  it('can be restored, are encrypted, and report a damaged or missing file', () => {
    const base = fs.mkdtempSync(path.join(os.tmpdir(), 'pp-'));
    const uploads = path.join(base, 'uploads');
    const out = path.join(base, 'out');
    fs.mkdirSync(uploads);
    const file = path.join(uploads, 'one.enc');
    fs.writeFileSync(file, encryptBuffer(Buffer.from('deed')));
    const db = new DatabaseSync(path.join(base, 'a.db'));
    runMigrations(db);
    db.exec('PRAGMA foreign_keys = OFF');
    db.prepare("INSERT INTO application_documents (application_id, doc_type, file_name, file_path, sha256_hash) VALUES ('A', 'ec', 'ec.pdf', ?, ?)").run(file, crypto.createHash('sha256').update('deed').digest('hex'));
    db.close();

    const dir = makeBackup({ db: path.join(base, 'a.db'), uploads, out });
    expect(checkBackup({ out })).toMatchObject({ files: 1 });
    expect(fs.readFileSync(path.join(dir, 'database.enc')).includes('SQLite format')).toBe(false);
    fs.writeFileSync(path.join(dir, 'uploads', 'one.enc'), encryptBuffer(Buffer.from('changed')));
    expect(() => checkBackup({ out })).toThrow(/Damaged/);
    fs.rmSync(path.join(dir, 'uploads', 'one.enc'));
    expect(() => checkBackup({ out })).toThrow(/Missing/);
    fs.rmSync(base, { recursive: true, force: true });
  });
});
