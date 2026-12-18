-- Preserve the cited event and its original position in the timeline.
CREATE TABLE corrections (
    id INTEGER PRIMARY KEY,
    case_id TEXT NOT NULL,
    event_id TEXT NOT NULL,
    note TEXT NOT NULL CHECK (length(trim(note)) BETWEEN 1 AND 600),
    recorded_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    FOREIGN KEY (case_id, event_id) REFERENCES events(case_id, id)
) STRICT;

CREATE INDEX corrections_by_case ON corrections(case_id, id DESC);
