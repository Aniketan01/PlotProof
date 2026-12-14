-- 006: where each fact was read, officer confirmation of papers, ownership chain, decision records
ALTER TABLE application_documents ADD COLUMN evidence_json TEXT DEFAULT '{}';
ALTER TABLE application_documents ADD COLUMN page_count INTEGER DEFAULT 1;
ALTER TABLE application_documents ADD COLUMN doc_number TEXT;
ALTER TABLE application_documents ADD COLUMN has_signature INTEGER DEFAULT 0;
ALTER TABLE application_documents ADD COLUMN source_status TEXT;
ALTER TABLE application_documents ADD COLUMN source_note TEXT;
ALTER TABLE application_documents ADD COLUMN source_by TEXT;
ALTER TABLE application_documents ADD COLUMN source_at TEXT;

ALTER TABLE applications ADD COLUMN flag_reviews_json TEXT DEFAULT '{}';
ALTER TABLE certificates ADD COLUMN expires_at TEXT;

CREATE TABLE IF NOT EXISTS ownership_links (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id TEXT NOT NULL,
  from_name TEXT NOT NULL,
  to_name TEXT NOT NULL,
  how TEXT NOT NULL,
  transfer_date TEXT NOT NULL,
  reference TEXT DEFAULT '',
  added_by TEXT NOT NULL,
  added_role TEXT NOT NULL,
  confirmed_by TEXT,
  confirmed_at TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE
);

-- A frozen copy of everything known at the moment of each decision. Rows are only ever added.
CREATE TABLE IF NOT EXISTS decision_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id TEXT NOT NULL,
  action TEXT NOT NULL,
  officer_name TEXT NOT NULL,
  reason TEXT DEFAULT '',
  snapshot_json TEXT NOT NULL,
  snapshot_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);
