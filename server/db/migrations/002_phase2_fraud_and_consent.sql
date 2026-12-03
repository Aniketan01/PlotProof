-- 002_phase2_fraud_and_consent.sql
ALTER TABLE applications ADD COLUMN seller_consent INTEGER DEFAULT 0;
ALTER TABLE applications ADD COLUMN seller_otp TEXT;
ALTER TABLE applications ADD COLUMN seller_otp_expires_at TEXT;
ALTER TABLE applications ADD COLUMN seller_consented_at TEXT;
ALTER TABLE applications ADD COLUMN risk_score INTEGER DEFAULT 0;
ALTER TABLE applications ADD COLUMN risk_signals_json TEXT DEFAULT '[]';

ALTER TABLE application_documents ADD COLUMN pdf_metadata_json TEXT DEFAULT '{}';
ALTER TABLE application_documents ADD COLUMN tamper_hints_json TEXT DEFAULT '[]';
ALTER TABLE application_documents ADD COLUMN duplicate_hash_flag INTEGER DEFAULT 0;
