-- 005: property details, officer due diligence, privacy rights, tamper-evident records
-- Survey numbers repeat across villages, so they can no longer be unique on their own.
PRAGMA foreign_keys = OFF;
CREATE TABLE lands_new (
  id TEXT PRIMARY KEY,
  survey_number TEXT NOT NULL,
  title_deed_no TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL,
  area TEXT NOT NULL,
  area_sqft INTEGER DEFAULT 0,
  current_owner TEXT NOT NULL,
  owner_national_id TEXT NOT NULL DEFAULT '',
  property_type TEXT NOT NULL,
  valuation TEXT NOT NULL DEFAULT '',
  valuation_inr INTEGER DEFAULT 0,
  guidance_value_inr INTEGER DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Buyer-entered',
  tax_clearance INTEGER DEFAULT 0,
  encumbrance_free INTEGER DEFAULT 0,
  registration_date TEXT,
  coordinates TEXT,
  category TEXT,
  district TEXT DEFAULT '',
  taluk TEXT DEFAULT '',
  village TEXT DEFAULT '',
  added_by INTEGER
);
INSERT INTO lands_new (id, survey_number, title_deed_no, location, area, area_sqft, current_owner, owner_national_id, property_type, valuation, valuation_inr, guidance_value_inr, status, tax_clearance, encumbrance_free, registration_date, coordinates)
  SELECT id, survey_number, title_deed_no, location, area, area_sqft, current_owner, owner_national_id, property_type, valuation, valuation_inr, guidance_value_inr, status, tax_clearance, encumbrance_free, registration_date, coordinates FROM lands;
DROP TABLE lands;
ALTER TABLE lands_new RENAME TO lands;

-- A revoked certificate stays findable after a new one is issued, so it no longer points at a live row.
CREATE TABLE certificates_new (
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
  signature TEXT,
  revoked_at TEXT,
  revoked_reason TEXT,
  officer_name TEXT
);
INSERT INTO certificates_new (cert_id, application_id, survey_number, buyer_name, seller_name, agreed_price_inr, stamp_duty_inr, registration_fee_inr, cert_hash, issued_at)
  SELECT cert_id, application_id, survey_number, buyer_name, seller_name, agreed_price_inr, stamp_duty_inr, registration_fee_inr, cert_hash, issued_at FROM certificates;
DROP TABLE certificates;
ALTER TABLE certificates_new RENAME TO certificates;
PRAGMA foreign_keys = ON;

ALTER TABLE users ADD COLUMN phone_verified INTEGER DEFAULT 0;

ALTER TABLE applications ADD COLUMN buyer_user_id INTEGER;
ALTER TABLE applications ADD COLUMN auto_result TEXT;
ALTER TABLE applications ADD COLUMN official_checks_json TEXT DEFAULT '{}';
ALTER TABLE applications ADD COLUMN decided_by TEXT;
ALTER TABLE applications ADD COLUMN decided_at TEXT;


ALTER TABLE audit_logs ADD COLUMN prev_hash TEXT;
ALTER TABLE audit_logs ADD COLUMN entry_hash TEXT;

CREATE TABLE IF NOT EXISTS consents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  notice_version TEXT NOT NULL,
  given_at TEXT DEFAULT (datetime('now')),
  withdrawn_at TEXT
);

CREATE TABLE IF NOT EXISTS privacy_requests (
  id TEXT PRIMARY KEY,
  user_id INTEGER,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  type TEXT NOT NULL,
  message TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Open',
  response TEXT,
  due_at TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now')),
  resolved_at TEXT
);

-- Existing records
UPDATE applications SET buyer_user_id = (SELECT id FROM users WHERE users.email = LOWER(applications.buyer_email));
UPDATE users SET phone_verified = 1 WHERE email IN ('anand.verma@citizen.in', 'priya.nair@property.in');
UPDATE users SET name = 'S. K. Kulkarni', email = 'officer@demo.plotproof.in', national_id = 'PP-OFF-4402', department = 'PlotProof Verification Desk'
  WHERE email = 'registrar.zone1@rev.gov.in';
UPDATE lands SET category = 'bengaluru', district = 'Bengaluru Urban' WHERE id = 'LND-2024-001';
UPDATE lands SET category = 'city', district = 'Mysuru' WHERE id = 'LND-2024-002';
UPDATE lands SET category = 'agricultural', district = 'Dharwad' WHERE id = 'LND-2024-003';
UPDATE lands SET category = 'city', district = 'Dakshina Kannada' WHERE id = 'LND-2024-004';
