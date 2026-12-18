# CL-2049 — Shipment missed pickup

P2 · Local investigation

The dispatch cutoff was 09:30 UTC. Check when the carrier received the order.

## Findings

- **Observation** — The carrier received the order before cutoff.
  - Evidence — [E505](#e505)
  - Recorded — 2026-12-17T20:47:54.864Z
  - Assessment — Did the carrier receive the order before cutoff? **Leans yes**

## Questions to check

- Did the carrier receive the order before cutoff? **Leans yes**

## Evidence timeline (UTC)

### E505

2026-05-12T09:14:00Z · Log

Entered manually · 2026-12-17T20:47:54.655Z

**Carrier accepted the order**

    Order 27 · carrier receipt at 09:14 UTC.

### E506

2026-05-12T09:41:00Z · Note

Entered manually · 2026-12-17T20:47:55.064Z

**Correction to E505**

    Carrier receipt shows 09:41 UTC, after cutoff. I transposed the minutes.
