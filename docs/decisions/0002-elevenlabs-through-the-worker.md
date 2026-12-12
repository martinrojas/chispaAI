---
id: ADR-0002
title: Voice through ElevenLabs, called only from the Worker
status: proposed
date: 2026-12-12
updated: 2026-12-12
deciders: Martin Rojas
supersedes:
superseded_by:
relates_to: [G1, NG3, NG5]
---

# ADR-0002: Voice through ElevenLabs, called only from the Worker

## Context
A stressed person may find it easier to say what happened than to type it. Martin asked for voice,
which the first version had ruled out. The provider key must stay out of the browser bundle.

## Options considered
1. **ElevenLabs through the Worker** — one more integration, and audio passes through our server.
2. **The browser's Web Speech API** — no key or cost, but support and voices differ by browser.
3. **ElevenLabs from the browser** — one hop fewer, but needs a token endpoint and more client code.

## Decision
We will call ElevenLabs for both directions from the Worker, with tap-to-talk in the browser.

## Consequences
- **Gains:** the key stays server-side; the same text path and red-flag gate serve voice and typing.
- **Costs:** a voice turn adds two requests; the open routes can spend credits (ARCHITECTURE R1).
- **Follow-ups:** passcode guard before sharing a link; check the real API once a key is set.

## Notes for agents
- Rule this record owns: the browser never calls ElevenLabs or holds its key.
- Where code depends on it: `worker/speech.ts`.
- Revisit if: live captions or full-duplex voice are wanted.
