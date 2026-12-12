# Per-visitor rate limit Implementation Plan

> **For agentic workers:** Use `skill://subagent-driven-development` (recommended) or `skill://executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cap how fast one visitor (one IP) can call the Worker's paid routes, without a passcode, so the public URL cannot be used to run up Claude, Tavily or ElevenLabs spend quickly. Mitigates ARCHITECTURE R1.

**Architecture:** Cloudflare's Workers Rate Limiting binding, keyed by the `cf-connecting-ip` header, checked inline in each route right before its paid call. Two limiters: one for chat turns that reach Claude, one shared by speak, transcribe and nearby. Free requests are never counted: the emergency (red-flag) turn, the canned plan turn, `?cached=1` turns, invalid requests, nearby cache hits, and the fixed emergency line on `/api/speak` (whose audio is cached). With no binding or no IP (local dev, vitest) nothing is limited; if the limiter errors, the request goes through.

**Tech Stack:** Hono on Cloudflare Workers, `RateLimit` type from `@cloudflare/workers-types`, vitest.

**Spec:** this plan; the critique in the session that wrote it (no design doc on the lite track).

**Git:** Task branch `feature/rate-limit`, in the worktree `../ChispaAI-rate-limit`, branched from `main` at `aad763e`. Local commits on that branch follow AGENTS.md. Push, PR creation, merge, branch deletion and worktree removal need separate explicit approval.

## Global Constraints

- Limits: `CHAT_LIMIT` 10 per 60 s, namespace `"1001"`; `API_LIMIT` 30 per 60 s, namespace `"1002"`. Period may only be 10 or 60 (wrangler schema).
- Over the limit: HTTP 429, body `{ "error": "Too many requests" }`, the same shape as the other error responses in `worker/index.ts`.
- No new UI copy and no client change: a 429 chat shows the existing error card; a 429 speak is silent (never for the emergency line, which is exempt); a 429 transcribe takes the existing failure path; a 429 nearby shows nothing, as a 204 does today.
- Never print the IP (AGENTS.md: synthetic data, no personal data in logs).
- Code that depends on the decision cites it: `// see ADR-0005`.
- Checks: `npm test`, `npm run typecheck`, `npm run build`, `python3 scripts/validate_standard.py .`. No linter.

## Review Focus

1. A red-flag message from a visitor who is over the limit still gets the emergency card and its spoken line, whether typed or tapped as a choice (K1 safety). Tests in Task 1.
2. A request with no `cf-connecting-ip` (local dev), or a limiter that errors, is never blocked. Tests in Task 1.
3. Two visitors are counted separately: the limiter key is the IP. Test in Task 1.
4. `?cached=1` and the plan turn are not limited, so a demo cannot lock itself out. Test in Task 1.
5. The limit check runs right before each paid call and after the free paths: an over-limit chat never reaches `runAgent`, an over-limit speak never reaches `speak`, a nearby cache hit is not counted. Tests in Task 1.

---

### Task 1: Limiter in the Worker

**Files:**
- Modify: `wrangler.jsonc` (add `ratelimits`)
- Modify: `worker/env.ts` (add `CHAT_LIMIT?: RateLimit; API_LIMIT?: RateLimit`)
- Create: `worker/limit.ts`
- Modify: `worker/safety.ts` (add `emergencyLine`)
- Modify: `worker/index.ts`
- Test: `test/limit.test.ts`

**Test command:** `npx vitest run test/limit.test.ts`

**Interfaces:**
- Produces: `export async function overLimit(limiter: RateLimit | undefined, ip: string | undefined): Promise<boolean>` in `worker/limit.ts`. It returns `false` without calling the limiter when either argument is missing; otherwise `!(await limiter.limit({ key: ip })).success`. If `limit` rejects it logs `rate limit failed` (no IP) and returns `false`: fail open, so a broken limiter never blocks a safety reply.
- Produces: `export const tooMany = { error: 'Too many requests' }` in `worker/limit.ts`.
- Produces: `export const emergencyLine: string` in `worker/safety.ts`, equal to `` `${topic.emergencyTitle}. ${topic.emergencyMessage}` ``.

- [ ] **Step 1: Write the failing tests** in `test/limit.test.ts`. Drive the app with `app.request(path, init, env)`, mock `../worker/agent` (`runAgent`), `../worker/speech` (`speak`, `transcribe`) and `../worker/nearby` (`findNearby`), and pass a fake limiter `{ limit: vi.fn(async () => ({ success })) }`. Use IP `203.0.113.7` (a documentation address).
  - `over the chat limit, a normal turn gets 429 and never reaches Claude`: status 429, `runAgent` not called.
  - `over the chat limit, a red-flag turn still gets the emergency card`: text `"he is not breathing"` (check it against `isRedFlag` first); status 200, body contains `"type":"emergency"`, limiter not called.
  - `a red-flag choice label over the limit still gets the emergency card`: newest item is an `action` whose label is a red-flag phrase; same assertions.
  - `cached and plan turns are not limited`: `cached: true` gives 200 and the limiter is not called.
  - `without a visitor IP nothing is limited`: no `cf-connecting-ip`; limiter not called; `runAgent` called.
  - `a limiter error lets the request through`: `limit` rejects; status 200, `runAgent` called.
  - `the limiter is keyed by the visitor IP`: `limit` called with `{ key: '203.0.113.7' }`.
  - `over the shared limit, speak gets 429 and never reaches ElevenLabs`: `/api/speak` with `ELEVEN_API_KEY` set; status 429, `speak` not called.
  - `over the shared limit, the emergency line is still spoken`: `/api/speak` with `text: emergencyLine`; status 200, limiter not called, `speak` called.
  - `the emergency line is cached`: with a stub `caches.default` (in-memory `match`/`put`), two requests call `speak` once. If the cache cannot be stubbed cleanly under vitest, skip it and list it under Assumptions as `[UNVERIFIED]`.
  - `/api/transcribe` and `/api/nearby` over `API_LIMIT` get 429, and `transcribe` / `findNearby` are not called.
  - `a nearby cache hit is not counted`: with a stub cache holding the key, limiter not called.

- [ ] **Step 2: Run them to see them fail.** Expected: FAIL (`worker/limit.ts` missing, or 200 where 429 is expected).

- [ ] **Step 3: Implement.**
  - `wrangler.jsonc`: `"ratelimits": [{ "name": "CHAT_LIMIT", "namespace_id": "1001", "simple": { "limit": 10, "period": 60 } }, { "name": "API_LIMIT", "namespace_id": "1002", "simple": { "limit": 30, "period": 60 } }]`, with a one-line comment citing ADR-0005.
  - `worker/limit.ts`: `overLimit` and `tooMany` as in Interfaces.
  - `worker/safety.ts`: `emergencyLine`; the red-flag `speak` event in `worker/index.ts` uses it.
  - `worker/index.ts`, no middleware; `const ip = c.req.header('cf-connecting-ip')` and an inline check in each route:
    - `/api/chat`: compute `newest` and `text` before `streamSSE`, then `const free = isRedFlag(text) || (asksForPlan(text) && !action) || cached` once, then `if (!free && (await overLimit(c.env.CHAT_LIMIT, ip))) return c.json(tooMany, 429)`. The stream body keeps its order: red flag, plan, cached, agent.
    - `/api/speak`: after parsing and the key check. When `text === emergencyLine`, skip the limit and serve from `caches.default` (key `https://speak.cache/emergency`, same pattern as `/api/nearby`), putting the audio on a miss. Otherwise check `API_LIMIT` before `speak`.
    - `/api/transcribe`: after the size checks, before `transcribe`.
    - `/api/nearby`: after the cache hit, before `findNearby`.

- [ ] **Step 4: Run the tests.** Expected: PASS. Then `npm test` and `npm run typecheck`: all pass.

- [ ] **Step 5: Commit** `Limit how fast one visitor can call the paid routes`.

### Task 2: Docs and decision record

**Files:**
- Create: `docs/decisions/0005-per-visitor-rate-limit.md` (status `proposed`, from `0000-template.md`)
- Modify: `docs/decisions/README.md` (index row, if the index lists records)
- Modify: `ARCHITECTURE.md` §7 R1
- Modify: `docs/guides/deploy.md` ("Before the URL is shared"; drop the `DEMO_PASSCODE` secret step)

**Test command:** `python3 scripts/validate_standard.py .`

- [ ] **Step 1: ADR-0005.** Decision: per-IP rate limit through the Workers binding instead of the passcode guard (PRD §8.1), because Martin wants the app open to anyone. Options: passcode (rejected: blocks judges and the public), dashboard WAF rule (rejected: lives outside the repo), daily cap in KV or a Durable Object (deferred: more code; revisit if abuse shows up). Costs: rate, not total (10 turns a minute is about 14,000 a day from one IP); counts are per Cloudflare location and approximate; IP is not a person (mobile carrier NAT shares IPs, so the limits are generous; rotating IPs gets around it). Provider spending limits stay the hard ceiling.
- [ ] **Step 2: ARCHITECTURE R1.** Evidence: `worker/index.ts` has no auth; `worker/limit.ts#overLimit` limits per IP. Mitigation: per-IP rate limit (ADR-0005) and spending limits at each provider. Keep Basis `DOCUMENTED`.
- [ ] **Step 3: deploy.md.** Replace the passcode section with: the limits ship in `wrangler.jsonc`; set a spending limit in the Anthropic, Tavily and ElevenLabs consoles before sharing the URL; `namespace_id` is account-wide, so no other Worker on the account may use `1001` or `1002`. Remove `npx wrangler secret put DEMO_PASSCODE`.
- [ ] **Step 4: Run** the test command, `npm test`, `npm run typecheck`, `npm run build`. Expected: validator 0 errors, all else passes.
- [ ] **Step 5: Commit** `Record the per-visitor rate limit in the docs`.

## Alternatives considered

- **Passcode guard (PRD §8.1):** rejected by Martin; the app should open without one.
- **Cloudflare dashboard rate-limit rule:** no code, but invisible to the repo and its docs.
- **Daily cap per IP in KV or a Durable Object:** a true total per person; more code and storage. Deferred until abuse is seen.

## Assumptions

- `[UNVERIFIED]` The binding works under `npm run dev` (`@cloudflare/vite-plugin` with Miniflare). Local requests carry no `cf-connecting-ip`, so dev is unlimited either way; the real check is one deployed request burst, on Martin's go-ahead.
- `[UNVERIFIED]` `cf-connecting-ip` is the visitor's IP on the custom domain `oh-shit.fyi` (Cloudflare documents it for all proxied requests).
- `[ACK]` Per-minute limits, approximate per-location counts, and IP-as-person are accepted costs; provider spending limits are the ceiling.
- `cached` is client-supplied; exempting it is safe because `worker/cached.ts#cachedTurn` calls no paid API.
- The emergency line does not share `API_LIMIT` on `/api/speak`. Final review: the Workers cache does nothing on `workers.dev`, so the line has its own limiter, `EMERGENCY_LIMIT` (10 per 60 s, namespace `"1003"`), checked after the cache hit.

Spec check: round 1, 3 Majors and 1 Minor, all fixed (`reviews/spec-check-1.md`).
