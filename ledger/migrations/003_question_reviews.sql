-- Each review is attached to a cited finding. A later review never replaces one.
CREATE TABLE reviews (
    finding_id INTEGER PRIMARY KEY,
    case_id TEXT NOT NULL,
    lead_id INTEGER NOT NULL,
    stance TEXT NOT NULL CHECK (stance IN ('Leans yes', 'Leans no', 'Unclear')),
    FOREIGN KEY (case_id, finding_id) REFERENCES findings(case_id, id),
    FOREIGN KEY (case_id, lead_id) REFERENCES leads(case_id, id)
) STRICT;

-- Keep every prompt unambiguous when recording a direction.
UPDATE leads SET question = 'Did both authorizations settle?'
WHERE case_id = 'CL-2048' AND id = 2;
