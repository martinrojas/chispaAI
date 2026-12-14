---
id: ADR-0005
title: A per-visitor rate limit instead of a passcode
status: proposed
date: 2026-12-12
updated:
deciders: Martin
supersedes:
superseded_by:
relates_to: [R1, K1]
---

# ADR-0005: A per-visitor rate limit instead of a passcode

## Context
The deployed URL is public and the Worker has no auth, so anyone can spend the Claude, Tavily
and ElevenLabs credits (ARCHITECTURE R1). The PRD planned a passcode guard, which was never
built. Martin wants the app open to anyone, with a limit on what one person can use. Spending
limits are already set at each provider.

## Options considered
1. **Passcode guard (PRD section 8.1)** — stops strangers, but also judges and the public.
2. **Rate-limit rule in the Cloudflare dashboard** — no code, but it lives outside the repo.
3. **Daily cap per visitor in KV or a Durable Object** — a true total per person; more code and stored state.
4. **Workers Rate Limiting binding, per IP** — a few lines of config and one check per route; limits a rate, not a total.

## Decision
We will limit each visitor, by IP address, with the Workers Rate Limiting binding: 10 chat
turns a minute that reach Claude, and 30 requests a minute shared by speak, transcribe and
nearby. Each route checks its limit right before its paid call, so requests that cost nothing
are never counted. The emergency turn is never limited. Its spoken line does not share the
30-a-minute limit: it has its own, 10 a minute, because the Workers cache that holds its audio
does nothing on the `workers.dev` address and an unlimited line could be looped to spend
ElevenLabs credits. A limiter that fails lets the request through.

## Consequences
- **Gains:** one visitor cannot spend credits quickly; no passcode; the limits are in `wrangler.jsonc`.
- **Costs:** it is a rate, not a total: 10 turns a minute is about 14,000 a day from one IP,
  so the provider spending limits stay the ceiling. Counts are kept per Cloudflare location
  and are approximate. An IP is not a person: phones on one carrier can share an IP, and
  someone who changes IP gets a fresh limit.
- **Follow-ups:** check the limit once on the deployed site (not verified locally: local
  requests carry no visitor IP). Add a daily cap (option 3) if abuse shows up.

## Notes for agents
- Rule this record owns (state it once, here): a paid call is preceded by
  `worker/limit.ts#overLimit`; a red-flag turn is never limited, and `worker/safety.ts#emergencyLine` has its own limit.
- Where code depends on it: see comment `ADR-0005` in `worker/index.ts`, `worker/limit.ts`,
  `worker/safety.ts`, `worker/env.ts` and `wrangler.jsonc`.
- Revisit if: a new paid route is added, or the provider spending limits are removed.
