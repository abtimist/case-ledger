# CL-2049 — PX-41 payment pickup after an API timeout

Payments · P2 · Local investigation

The payment request timed out. Pickup and settlement are unverified.

## Findings

- **Hypothesis (unverified)** — PX-41 may have rolled to the 11:00 UTC pickup.
  - Evidence — [E505](#e505)
  - Recorded — 2026-12-20T13:53:05.080Z
- **Observation** — Receipt R-64 puts gateway acceptance at 09:41 UTC, 11 minutes after the 09:30 UTC cutoff.
  - Evidence — [E506](#e506) **(latest correction recorded before this finding)**, [E507](#e507)
  - Recorded — 2026-12-20T13:53:04.821Z
  - Next step — Check the 11:00 UTC pickup manifest for PX-41. Verify settlement separately against the itemized settlement record.
- **Observation** — The shift note places gateway acceptance before the morning cutoff.
  - Evidence — [E506](#e506) **(latest correction recorded after this finding)**, [E507](#e507)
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

**Latest correction** · 2026-12-20T13:53:04.535Z

    Late gateway receipt R-64 shows acceptance at 09:41 UTC. The copied 09:14 time was queue entry (E505).

**Original entry**

2026-05-12T09:14:00Z · Gateway · `pickup-41`

Entered manually · 2026-12-20T13:53:03.631Z

**Copied acceptance time**

    The shift note lists PX-41 as accepted at 09:14 UTC.

### E507

2026-05-12T09:30:00Z · Note · `pickup-41`

Entered manually · 2026-12-20T13:53:03.893Z

**Morning cutoff**

    Morning payment pickup closes at 09:30 UTC.
