---
id: ADR-0004
title: Public Nominatim for the prototype
status: proposed
date: 2026-12-12
updated:
deciders: Martin, Natalia
supersedes:
superseded_by:
relates_to: [NG3, K3, BD6]
---

# ADR-0004: Public Nominatim for the prototype

## Context
Answers and the Call 911 card need a street address or an area. The phone gives coordinates
only. The build is a one-day demo with no budget for a geocoding contract.

## Options considered
1. **Public OpenStreetMap Nominatim, from the browser** — free, no key; its usage policy rules out
   real traffic, and it receives the exact coordinates.
2. **A paid geocoder through the Worker** — a contract and a key, and coordinates would reach our server.
3. **ZIP typed by hand only** — nothing leaves the phone, but no address to read to a dispatcher.

## Decision
We will call the public Nominatim server from the browser for the prototype, one request per
tap, and keep the typed ZIP as the fallback.

## Consequences
- **Gains:** an address with no key and no server work; coordinates never reach the Worker.
- **Costs:** OpenStreetMap receives the coordinates; limits apply to the whole app; no cross streets.
- **Follow-ups:** pick a hosted provider before launch (`PRODUCT.md` Q8).

## Notes for agents
- Rule this record owns (state it once, here): the only geocoder is the public Nominatim server,
  called from the browser after a tap, never in a loop or on a timer.
- Where code depends on it: `src/lib/location.ts`.
- Revisit if: the app gets a public audience, or the usage policy refuses it.
