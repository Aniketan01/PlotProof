import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../data');
const MIGRATIONS_DIR = path.resolve(__dirname, './migrations');

let dbInstance = null;

export function getDb(dbPath = process.env.DB_PATH || path.join(DATA_DIR, 'plotproof.db')) {
  if (dbInstance && dbPath !== ':memory:') return dbInstance;

  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  runMigrations(db);

  if (dbPath !== ':memory:') {
    dbInstance = db;
  }
  return db;
}

export function runMigrations(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      applied_at TEXT DEFAULT (datetime('now'))
    );
  `);

  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  const appliedStmt = db.prepare('SELECT name FROM migrations WHERE name = ?');
  const insertStmt = db.prepare('INSERT INTO migrations (name) VALUES (?)');

  for (const file of files) {
    const existing = appliedStmt.get(file);
    if (!existing) {
      const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
      db.exec(sql);
      insertStmt.run(file);
    }
  }
}
