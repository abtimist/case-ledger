# CL-2049 — Parcel PX-41 missing from the morning pickup

Depot 12 · P2 · Local investigation

Dispatch closed at 09:30 UTC. The warehouse sees a queued label but no pickup scan.

## Findings

- **Hypothesis (unverified)** — The parcel may have rolled to the next pickup.
  - Evidence — [E505](#e505)
  - Recorded — 2026-12-18T11:48:02.733Z
- **Observation** — The carrier accepted PX-41 after cutoff.
  - Evidence — [E506](#e506) **(latest correction recorded before this finding)**, [E507](#e507)
  - Recorded — 2026-12-18T11:48:02.626Z
  - Next step — Check the 11:00 UTC manifest for PX-41.
- **Observation** — The carrier accepted PX-41 before cutoff.
  - Evidence — [E506](#e506) **(latest correction recorded after this finding)**, [E507](#e507)
  - Recorded — 2026-12-18T11:48:02.281Z

## Questions to check

- Was PX-41 included on a later pickup? **Open**

## Evidence timeline (UTC)

### E505

2026-05-12T09:14:00Z · Worker · `pickup-41`

Entered manually · 2026-12-18T11:48:01.815Z

**Label queued**

    PX-41 entered the outbound queue at 09:14 UTC. No carrier acknowledgement yet.

### E506

**Latest correction** · 2026-12-18T11:48:02.472Z

    Receipt R-64 shows acceptance at 09:41 UTC. I copied the 09:14 queue time into the receipt entry.

**Original entry**

2026-05-12T09:14:00Z · API · `pickup-41`

Entered manually · 2026-12-18T11:48:01.953Z

**Carrier acceptance receipt**

    Receipt R-64 for PX-41 shows acceptance at 09:14 UTC.

### E507

2026-05-12T09:30:00Z · Log · `pickup-41`

Entered manually · 2026-12-18T11:48:02.118Z

**Morning manifest closed**

    Depot 12 closed the morning manifest at 09:30 UTC.
