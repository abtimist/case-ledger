-- Preserve existing cases, findings, reviews and their identifiers.
ALTER TABLE cases ADD COLUMN origin TEXT NOT NULL DEFAULT 'demo'
    CHECK (origin IN ('demo', 'local'));

-- Distinguish when a manual event happened from when it entered the ledger.
ALTER TABLE events ADD COLUMN recorded_at TEXT;

CREATE TABLE intake_requests (
    request_key TEXT PRIMARY KEY,
    fingerprint BLOB NOT NULL,
    case_id TEXT NOT NULL REFERENCES cases(id),
    event_id TEXT,
    FOREIGN KEY (case_id, event_id) REFERENCES events(case_id, id)
) STRICT;
