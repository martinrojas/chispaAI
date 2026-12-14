---
name: oh-shit.fyi (Triage Copilot) architecture
version: 0.2.0
last_reviewed: 2026-12-12
owner: Martin
---

# Architecture — Non-Inferable Technical Context

> **For agents:** Only what you cannot learn by reading the code: boundaries
> that must not be crossed, constraints, and deliberate oddities. Not a tour
> of the codebase. Add an entry only if a competent engineer would otherwise
> get it wrong; delete entries the code now makes obvious; rewrite to current
> state. How to treat this file (code wins, verify or label, `path#symbol`
> citations) is stated once, in `AGENTS.md` §Grounding documents.
> Product intent → `PRODUCT.md`. Reasons behind choices → `docs/decisions/`.

## 1. System shape
A React single-page app and one Cloudflare Worker (Hono) on the same origin. The browser posts
the conversation to `POST /api/chat`; the Worker streams card events back and calls the Claude
Messages API. Voice adds `POST /api/transcribe` (audio in, text out) and `POST /api/speak` (text
in, audio out), both calling ElevenLabs. `GET /api/nearby` returns at most one official
item from the past day for the set area, or 204. Location is found in the browser, which calls the
public OpenStreetMap Nominatim server directly; only the area goes to the Worker. It is deployed with Wrangler, on Martin's go-ahead
(`docs/guides/deploy.md`).

## 2. Boundaries and responsibilities

| ID | Part | Owns | Must not | Notes |
|----|------|------|----------|-------|
| BD1 | `worker/` | Gate, agent loop, tools, prompt | Import a React component | It reads cards through `src/cards/catalog.ts` |
| BD2 | Browser | Conversation history | Expect the Worker to remember a turn | The Worker is stateless |
| BD3 | `worker/safety.ts` | Red-flag matching | Run after, or depend on, a model call | Called first in `worker/index.ts`; serves K2 |
| BD4 | Claude | Card payloads | Write UI code or raw layout | Payloads are validated with zod |
| BD5 | Browser actions | `call`, `directions`, `link`, `copy` | Call the agent | Only `reply` starts a turn |
| BD6 | Location | Coordinates and house number stay in the browser; the Worker gets `area` (ZIP, neighbourhood, street name) | Store location anywhere, or send `area` unvalidated | `src/lib/location.ts#toArea`, `src/lib/protocol.ts#area`; ADR-0004 |

## 3. Technical constraints and invariants
- TC1: keys live in `.dev.vars` or Wrangler secrets, never in the repo.
- TC2: the event names and shapes in `src/lib/protocol.ts` are the seam teammates and voice build on.
- TC3: `claude-opus-5-5` rejects a forced `tool_choice`; the prompt asks for the card and
  `worker/agent.ts#runAgent` allows one correction, six rounds (two searches, one page read, the
  card, one retry) and 60 seconds.
- TC4: `@cloudflare/vite-plugin` stays on 1.x; 2.x does not read `wrangler.jsonc`.
- TC5: card payloads carry no `id` or `type`; the Worker assigns the id.
- TC6: ElevenLabs is called only from `worker/speech.ts`; see ADR-0002 (proposed).
- TC7: the mic needs `localhost` or HTTPS; a phone opening the laptop's IP address gets none.

## 4. Data and flows that cross boundaries
- F1: chat turn: status card, then one `patch` with a validated card; any failure ends in an
  `error` card that Retry can resend.
- F2: red flag: one `emergency` card, its `speak` line and `done`, with no model call; serves K2. The card carries the person's words (`said`) for the text to 911; the
  location block under the Call button is filled in the browser and nothing typed there is sent.
- F3: voice turn: recording to `/api/transcribe`, the text goes through F1 or F2 as if typed, and
  the card's `speak` line goes to `/api/speak`.

## 5. Integration points

| System | Used for | On failure | Quirks and limits (pagination, rate limits, delays, auth) |
|--------|----------|------------|------------------------------------------------------------|
| Claude API | Filling cards | `error` card with Retry | A live turn took about 4–7 s. Uses the server-side fallback beta |
| Tavily | `search_web` and `read_page` (Extract) in `worker/search.ts`; Happening now in `worker/nearby.ts` (news, past day, its own official-domain list) | Search: the tool returns words; Claude gives general guidance and says so. Happening now: the row is hidden | `TAVILY_API_KEY`. Scope `official` (default) limits to `topic.officialSites`; `news` adds a time range. `read_page` only reads URLs search returned in the turn or official sites. Extract's `raw_content` field is from the docs, not yet checked live. See ADR-0003 (proposed). Happening now is cached 10 minutes per ZIP and sends no message text, street or coordinates; its domain list is a proposal (`PRODUCT.md` Q9) |
| Nominatim (public OSM server) | Address from coordinates, place name from a ZIP; called from the browser | The ZIP field; a ZIP is kept without its name | Receives the exact coordinates and the person's IP. No periodic or bulk use, about 1 request per second for the whole app: prototype only (ADR-0004) |
| ElevenLabs | Speech to text and text to speech | The mic says voice is unavailable; the card stays and typing works | `ELEVEN_API_KEY`. `scribe_v3`, retried as `scribe_v2` on 400 or 422. Recordings up to 30 s and 2 MB, spoken lines up to 300 characters. Live on 2026-12-12: `scribe_v3` accepted, WebM and MP4 transcribe |

## 6. Deliberate oddities and gotchas
- GO1: `src/cards/catalog.ts` globs card folders so a new card needs no Worker change; it only
  works through Vite and vitest.
- GO2: the prompt names two placeholder sources because the action card requires two
  (`worker/prompt.ts#searchRules`). This stops by itself once `extraTools` is non-empty.
- GO3: the red-flag list over-matches on purpose ("there is no fire" triggers it), and it also
  checks the label of a tapped button, including labels Claude wrote.
- GO4: `step`, `resource` and `summary` are registered but not offered to Claude, so the
  action card is the answer.

## 7. Risks

| ID | Risk | Evidence | Mitigation | Basis |
|----|------|----------|------------|-------|
| R1 | A public URL lets anyone spend the Claude, Tavily and ElevenLabs credits | `worker/index.ts` has no auth; `worker/limit.ts#overLimit` limits each IP per minute, not per day | Per-visitor rate limit (ADR-0005) and a spending limit at each provider | DOCUMENTED |
| R2 | Claude states facts no source supports | Two live runs gave 30 and 35 feet for a downed line | Tavily search (`worker/search.ts`) and a prompt rule to cite only returned pages; not enforced in code | DOCUMENTED |
| R3 | An emergency phrased another way ("choking") passes the gate | `worker/safety.ts#isRedFlag` | Prompt says to send them to 911 | INFERRED |
| R4 | A very long chat is refused until Start over | `src/lib/protocol.ts#chatRequest` caps history at 80 items | None | INFERRED |

## 8. Where decisions live
- Reasoning for architectural choices: `docs/decisions/` (see its `README.md`
  for status rules).
- Product-level choices: the system of record named in `PRODUCT.md` §7.
