-- Exact lookup by trace, with counts grouped independently for each case.
CREATE INDEX events_by_trace ON events(trace, case_id);
