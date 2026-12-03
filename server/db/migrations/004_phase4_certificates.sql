-- 004_phase4_certificates.sql
CREATE TABLE IF NOT EXISTS certificates (
  cert_id TEXT PRIMARY KEY,
  application_id TEXT UNIQUE NOT NULL,
  survey_number TEXT NOT NULL,
  buyer_name TEXT NOT NULL,
  seller_name TEXT NOT NULL,
  agreed_price_inr INTEGER NOT NULL,
  stamp_duty_inr INTEGER NOT NULL,
  registration_fee_inr INTEGER NOT NULL,
  cert_hash TEXT NOT NULL,
  issued_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE
);
