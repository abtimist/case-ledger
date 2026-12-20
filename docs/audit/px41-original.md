# CL-2049 — PX-41 payment pickup after an API timeout

Payments · P2 · Local investigation

The payment request timed out. Pickup and settlement are unverified.

## Findings

- **Observation** — The shift note places gateway acceptance before the morning cutoff.
  - Evidence — [E506](#e506), [E507](#e507)
  - Recorded — 2026-12-20T13:53:04.191Z

## Questions to check

- Was PX-41 included in the 11:00 UTC pickup? **Open**

## Evidence timeline (UTC)

### E505

2026-05-12T09:14:00Z · Worker · `pickup-41`

Entered manually · 2026-12-20T13:53:03.325Z

**Payment queued**

    PX-41 entered the outbound payment queue at 09:14 UTC.

### E506

2026-05-12T09:14:00Z · Gateway · `pickup-41`

Entered manually · 2026-12-20T13:53:03.631Z

**Copied acceptance time**

    The shift note lists PX-41 as accepted at 09:14 UTC.

### E507

2026-05-12T09:30:00Z · Note · `pickup-41`

Entered manually · 2026-12-20T13:53:03.893Z

**Morning cutoff**

    Morning payment pickup closes at 09:30 UTC.
