# CL-2048 — Duplicate charges after checkout

Northwind Supply · P1 · Synthetic investigation

Three buyers saw two charges for one order. One received a timeout on the first attempt and retried checkout.

## Findings

- **Observation** — The retry used a different payment key for the same order.
  - Evidence — [E101](#e101), [E104](#e104)
  - Recorded — 2026-12-17T15:05:29.345Z
  - Assessment — Did the retry reuse the original payment key? **Leans no**
  - Next step — Check settlement for both authorizations.

## Questions to check

- Did the retry reuse the original payment key? **Leans no**
- Did both authorizations settle? **Open**

## Evidence timeline (UTC)

### E101

2026-05-12T09:41:02Z · API · `req-71a`

**Checkout request received** — Order ORD-8821 · Amount $84.00 · Payment key pay_301.

### E102

2026-05-12T09:41:04Z · Payments · `req-71a`

**First charge authorized** — Authorization auth_410 approved for $84.00. Settlement is pending.

### E103

2026-05-12T09:41:12Z · Gateway · `req-71a`

**Checkout timed out** — HTTP 504 after 10 seconds. The client did not receive a receipt.

### E104

2026-05-12T09:41:26Z · API · `req-72b`

**Checkout retried with a new key** — Order ORD-8821 · Amount $84.00 · Payment key pay_302.

### E105

2026-05-12T09:41:28Z · Payments · `req-72b`

**Second charge authorized** — Authorization auth_411 approved for $84.00. Capture status unavailable.

### E106

2026-05-12T09:48:15Z · Ticket · `ORD-8821`

**Buyer reports two bank alerts** — Both alerts show $84.00. The buyer has a single order confirmation.
