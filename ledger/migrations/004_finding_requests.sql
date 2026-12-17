CREATE TABLE finding_requests (
    case_id TEXT NOT NULL,
    request_key TEXT NOT NULL,
    fingerprint BLOB NOT NULL,
    finding_id INTEGER NOT NULL UNIQUE,
    PRIMARY KEY (case_id, request_key),
    FOREIGN KEY (case_id, finding_id) REFERENCES findings(case_id, id)
) STRICT;
