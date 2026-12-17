CREATE TABLE cases (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    account TEXT NOT NULL,
    priority TEXT NOT NULL CHECK (priority IN ('P1', 'P2', 'P3')),
    summary TEXT NOT NULL
) STRICT;

CREATE TABLE leads (
    id INTEGER PRIMARY KEY,
    case_id TEXT NOT NULL REFERENCES cases(id),
    question TEXT NOT NULL,
    UNIQUE (case_id, id)
) STRICT;

CREATE TABLE events (
    id TEXT PRIMARY KEY,
    case_id TEXT NOT NULL REFERENCES cases(id),
    occurred_at TEXT NOT NULL,
    source TEXT NOT NULL,
    trace TEXT NOT NULL,
    title TEXT NOT NULL,
    detail TEXT NOT NULL,
    UNIQUE (case_id, id)
) STRICT;

CREATE INDEX timeline ON events(case_id, occurred_at, id);

CREATE TABLE findings (
    id INTEGER PRIMARY KEY,
    case_id TEXT NOT NULL REFERENCES cases(id),
    kind TEXT NOT NULL CHECK (kind IN ('Observation', 'Hypothesis')),
    note TEXT NOT NULL CHECK (length(trim(note)) BETWEEN 1 AND 1000),
    next_step TEXT NOT NULL,
    recorded_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    UNIQUE (case_id, id)
) STRICT;

CREATE TABLE citations (
    case_id TEXT NOT NULL,
    finding_id INTEGER NOT NULL,
    event_id TEXT NOT NULL,
    PRIMARY KEY (finding_id, event_id),
    FOREIGN KEY (case_id, finding_id) REFERENCES findings(case_id, id),
    FOREIGN KEY (case_id, event_id) REFERENCES events(case_id, id)
) STRICT;
