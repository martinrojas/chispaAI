# Spec check, round 1

Status: resolved (all 4 fixed, 2 added scope)
Target: `plan.md`. Reviewer: `dr-lite-spec`, ran once. Result: 3 Majors, 0 Blockers, 0 left out, 1 Minor.

## lite-spec-1-1 (Major): Task 1, Global Constraints

**Finding:** a red-flag turn emits a `speak` event, and the client plays it through `/api/speak`. That route is under `API_LIMIT`, which `/api/nearby` (called on load and on every location change) and `/api/transcribe` also draw on. `src/lib/player.ts#play` treats a 429 as `'done'`, so a visitor over the limit sees the emergency card but hears nothing.

**Category:** PROPOSE FIX (adds scope: one runtime check and one cache entry).

**Justification:** valid. K1 safety covers the spoken line as well as the card. The line is fixed text, so exempting it can't be used to speak arbitrary text. Caching its audio means repeats cost no ElevenLabs credits, so the exemption is no path to running up spend.

**Edit:**
- In `worker/safety.ts`, add `export const emergencyLine = \`${topic.emergencyTitle}. ${topic.emergencyMessage}\``. Use it for the red-flag `speak` event in `worker/index.ts` and in `/api/speak`.
- In `/api/speak`, when `text === emergencyLine`, skip the limit and serve the audio from `caches.default` (same pattern as `/api/nearby`), storing it on a miss.
- Tests:
  - `over the shared limit, the emergency line is still spoken`: 200 response, limiter not called.
  - `the emergency line is cached`: `speak` is called once across two requests when a stub cache is present. Skip this one if the Workers cache can't be stubbed cleanly in vitest; Review Focus then notes it as unverified.

## lite-spec-1-2 (Major): Task 1 Step 3, middleware

**Finding:** the plan doesn't say where to register the middleware, and Hono only applies `app.use` to routes registered after it. As planned, the middleware runs before validation, before the missing-key checks and before the nearby cache hit, so free and malformed requests use up the limit. The plan also doesn't say what happens if `limiter.limit` throws.

**Category:** PROPOSE FIX.

**Justification:** valid. An inline check placed right before each paid call removes the ordering trap and counts only requests that spend money.

**Edit:**
- Drop the middleware. Call `overLimit(c.env.API_LIMIT, ip)` inline:
  - `/api/speak`: after parsing and the key check, before `speak`, except for the emergency line.
  - `/api/transcribe`: after the size checks, before `transcribe`.
  - `/api/nearby`: after the cache hit, before `findNearby`.
- `overLimit` fails open. If `limit` rejects, it logs `rate limit failed` without the IP and returns `false`, because a broken limiter must never block a safety reply.
- Test: `a limiter error lets the request through`.

## lite-spec-1-3 (Major): Review Focus #1, Task 1 Step 3

**Finding:** the plan doesn't pin the condition order, so the red-flag test's "limiter not called" may not hold. Red-flag text that arrives as `action.label` isn't tested. The fact that `cached` is client-controlled isn't addressed.

**Category:** PROPOSE FIX.

**Edit:**
- Before `streamSSE`, compute `const free = isRedFlag(text) || (asksForPlan(text) && !action) || cached` once, then `if (!free && (await overLimit(c.env.CHAT_LIMIT, ip))) return c.json(tooMany, 429)`. The stream body keeps its own branch order.
- Add a test, `a red-flag choice label over the limit still gets the emergency card`: no typed text, and an `action` whose label is a red-flag phrase.
- Add to Assumptions: `cached` is client-supplied, and exempting it is safe because `worker/cached.ts#cachedTurn` calls no paid API.

## Minor (not counted)

**Finding:** `namespace_id` is unique across the whole Cloudflare account, so another Worker using `1001` or `1002` would share these counters.

**Category:** PROPOSE FIX.

**Edit:** add one line to `deploy.md` saying so.
