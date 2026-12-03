-- 001_initial_schema.sql
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  phone TEXT,
  national_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('buyer', 'seller', 'officer')),
  department TEXT,
  password_hash TEXT,
  totp_secret TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS lands (
  id TEXT PRIMARY KEY,
  survey_number TEXT UNIQUE NOT NULL,
  title_deed_no TEXT NOT NULL,
  location TEXT NOT NULL,
  area TEXT NOT NULL,
  area_sqft INTEGER DEFAULT 2400,
  current_owner TEXT NOT NULL,
  owner_national_id TEXT NOT NULL,
  property_type TEXT NOT NULL,
  valuation TEXT NOT NULL,
  valuation_inr INTEGER DEFAULT 12000000,
  guidance_value_inr INTEGER DEFAULT 11000000,
  status TEXT NOT NULL DEFAULT 'Verified',
  tax_clearance INTEGER DEFAULT 1,
  encumbrance_free INTEGER DEFAULT 1,
  registration_date TEXT,
  coordinates TEXT
);

CREATE TABLE IF NOT EXISTS applications (
  id TEXT PRIMARY KEY,
  land_id TEXT NOT NULL,
  survey_number TEXT NOT NULL,
  buyer_name TEXT NOT NULL,
  buyer_national_id TEXT NOT NULL,
  buyer_email TEXT,
  seller_name TEXT NOT NULL,
  seller_phone TEXT,
  agreed_price_inr INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'Submitted',
  decision TEXT NOT NULL DEFAULT 'Pending',
  confidence_score REAL DEFAULT 0,
  risk_level TEXT DEFAULT 'Low',
  rejection_reasons_json TEXT DEFAULT '[]',
  doc_breakdown_json TEXT DEFAULT '{}',
  timeline_json TEXT DEFAULT '[]',
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (land_id) REFERENCES lands(id)
);

CREATE TABLE IF NOT EXISTS application_documents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id TEXT NOT NULL,
  doc_type TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_path TEXT,
  mime_type TEXT,
  file_size INTEGER DEFAULT 0,
  sha256_hash TEXT,
  ocr_lang TEXT DEFAULT 'eng',
  ocr_text TEXT DEFAULT '',
  extracted_json TEXT DEFAULT '{}',
  quality_json TEXT DEFAULT '{}',
  confidence_score REAL DEFAULT 0,
  status TEXT DEFAULT 'Pending',
  mismatch_reason TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS transfers (
  transfer_id TEXT PRIMARY KEY,
  land_id TEXT NOT NULL,
  application_id TEXT,
  previous_owner TEXT NOT NULL,
  new_owner TEXT NOT NULL,
  new_owner_national_id TEXT NOT NULL,
  transfer_date TEXT NOT NULL,
  agreed_price TEXT NOT NULL,
  stamp_duty_paid TEXT NOT NULL,
  registrar_office TEXT NOT NULL,
  tx_hash TEXT NOT NULL,
  status TEXT NOT NULL,
  steps_json TEXT DEFAULT '{}'
);
