# ChispaAI: voice-first action-card chat (PRD and build plan)

* **Date:** 2026-12-12
* **Since written:** the product became Triage Copilot (see the [addendum](goal-shell-addendum.md)
  and the [repo README](../../../README.md) for what is built). This stays the technical design.
* **Status:** agreed direction from the brainstorm; not yet reviewed by fresh reviewers
* **Goal:** a working demo for community day

## 1. What we are building

A single-page, mobile-friendly web app where a person speaks (or types) a question and gets back
one simple action card at a time, with a short spoken reply. The agent (Claude with Tavily search)
decides which card to show. The topic is not chosen yet: everything topic-specific lives in one
config file and the agent prompt.

**Who it is for:** someone stressed, on a phone, who wants the next step and not a menu. Big type,
one thing on screen at a time, thumb-reachable controls, no navigation.

**Success for the demo:** a live back-and-forth voice conversation on a phone or laptop: speak,
see a placeholder card within about a second, see the real card and hear the reply, tap a button
or speak again, and get the next card. Typed input works for the whole flow when voice fails.

## 2. Decisions already made

| Decision | Choice | Reason |
| --- | --- | --- |
| A2UI | Dropped | Our own typed cards give the same behaviour with less risk |
| Card rendering | Our own React components behind a registry | New cards are added one folder at a time |
| Speech | Server-side APIs, not the browser's built-in speech | Built-in recognition is unreliable on iOS and absent in Firefox |
| Speech provider | Cloudflare Workers AI first (see section 7) | Already on a Worker; no extra key or account |
| Hosting | Deployed on Cloudflare: one Worker serving the static app and the API | Same origin, HTTPS, so the mic works |
| Chat agent | Claude Messages API tool loop in the Worker (section 8.1) | Fast enough for a spoken conversation; no beta dependency; nothing to provision |
| Long-running tasks | Claude Managed Agents, for work such as research that takes minutes (section 8.2) | That is what it is built for; kept out of the spoken turn |
| Component references | Kokonut UI (shadcn registry) plus shadcn | Fits the stack; has voice, loading and source pieces |

## 3. Non-goals for the first version

- User accounts, saved history across visits, analytics
- Live partial transcripts while the person is still speaking (the transcript appears on release)
- Full-duplex "always listening" voice; the mic is tap to talk
- Letting Claude write UI code or raw layout; it only fills typed card payloads
- More than one topic at a time

## 4. Stack

- **Client:** React, Vite, TypeScript, Tailwind CSS v4, shadcn/ui, `motion`, lucide-react
- **Server:** one Cloudflare Worker (Hono router) with static assets and a Workers AI binding,
  built with `@cloudflare/vite-plugin`
- **Agent:** `@anthropic-ai/sdk`, Messages API, model `claude-opus-5-5` at effort `low`. If
  replies feel slow, the owner may choose fast mode (`speed: "fast"`) or a smaller model
  (`claude-sonnet-5-5`, `claude-haiku-5-5`). Read the `claude-api` skill before writing any
  agent code; do not write SDK calls from memory.
- **Search:** Tavily REST API (`/search` and `/extract`) through `fetch`
- **Validation:** zod v4, shared by the Worker and the browser
- **Tests:** vitest
- **Secrets (wrangler secrets, `.dev.vars` locally, never committed):** `ANTHROPIC_API_KEY`,
  `TAVILY_API_KEY`, optional `ELEVENLABS_API_KEY`, optional `DEMO_PASSCODE`

## 5. Layout of the repository

```
src/
  topic.ts                 # the one topic config file
  app/                     # shell: Header, DisclaimerBar, CardStack, VoiceDock, SourcesDrawer
  cards/
    registry.ts            # lists every card; the only file edited when a card is added
    common.ts              # shared schema parts: sources, speak, action
    step/                  # one folder per card
      schema.ts            #   zod schema of the payload
      meta.ts              #   name, one-paragraph "when to use" text for the agent
      Card.tsx             #   React component
      fixture.ts           #   one or more example payloads
    resource/ checklist/ choice/ alert/ summary/ status/ error/
  lib/                     # chat client (stream reader), audio recorder, audio player
worker/
  index.ts                 # routes
  agent.ts                 # Messages API tool loop for the chat turn
  research.ts              # Managed Agents research tasks (milestone 7)
  tools.ts                 # builds the tool list from the card registry, plus Tavily tools
  prompt.ts                # system prompt, built from topic.ts and the card meta
  speech.ts                # transcribe() and speak() behind one provider interface
agents/researcher/         # Managed Agents definition files, synced with `ant apply` (milestone 7)
docs/
  components.md            # how to add a card, and the list of reference sources
```

`worker/` imports `src/cards/*/schema.ts` and `meta.ts` only, never the React components.

## 6. The card system

### 6.1 Registry

Each card folder exports a schema, a meta object and a component. `registry.ts` maps the card
type name to those three. Everything else is derived from the registry:

- the Worker's tool list (one tool per card, named `show_<type>`, with the JSON Schema produced
  from the zod schema and the description taken from `meta.ts`)
- the browser's renderer (looks up the component by `type`)
- the fixture gallery page (section 9, milestone 2)

One tool per card is used instead of one `show_card` tool with optional fields, because each tool
then has a strict schema and its own "when to use" text, and adding a card cannot break another.

### 6.2 Shared payload parts (`common.ts`)

```ts
sources?: { title: string; url: string }[]   // shown in the Sources drawer
speak?: string                               // one short line, read aloud
actions?: {
  id: string
  label: string
  kind: "reply" | "call" | "directions" | "link"
  value?: string                             // phone number, address or URL
}[]
```

- `reply` actions go back to the agent as the next turn: `{ cardId, actionId, label }`.
- `call`, `directions` and `link` are handled in the browser (`tel:`, a maps link, a new tab) and
  do not call the agent.
- The Worker assigns each card an `id`. Claude never invents ids.

### 6.3 Starting catalog

| Card | Shows | Actions |
| --- | --- | --- |
| step | One next step, a short why, "step 2 of 5" | Done, Next, Ask a question |
| resource | A place or service: name, what it does, hours and distance if known | Call, Directions, Open site |
| checklist | 3 to 6 items with ticks | Tick items (local), All done |
| choice | A question with 2 to 4 options | One button per option |
| alert | A warning or live status with a severity | Learn more |
| summary | What was done, what is next, sources | Share, Start over |
| status | Placeholder while the agent works (not a tool; sent by the Worker) | none |
| error | Friendly retry (not a tool; sent by the Worker or the client) | Retry |
| research | Progress of a background research task (milestone 7; sent by the Worker) | none |

### 6.4 Adding a card later

1. Copy an existing card folder and rename it.
2. Write the schema, the meta text and the component. A Kokonut or shadcn component can be the
   visual base: install it with `npx shadcn@latest add @kokonutui/<name>` and wrap it so its props
   come from the schema.
3. Add a fixture and one line in `registry.ts`.

No change to the Worker, the prompt or the shell. `docs/components.md` records this recipe and
the reference sources (Kokonut index: `https://kokonutui.com/llms.txt`, registry entry
`"@kokonutui": "https://kokonutui.com/r/{name}.json"`).

Kokonut pieces worth trying first: AI Voice (mic with waveform), AI Text Loading and AI State
Loading (status card), AI Sources (drawer), Inline Alert (alert card). Check each on a phone
screen before keeping it. `[UNVERIFIED]` Kokonut's licence text was not found; confirm it on the
site before the repo goes public.

### 6.5 Motion and visual flourishes

The demo should look alive from the back of a room. Motion is welcome wherever it shows what
the app is doing; it must never delay the content or block a tap.

| Moment | Flourish | Possible base |
| --- | --- | --- |
| Start screen | Slow animated background behind the mic; the tagline types itself in | Kokonut Background Paths or Dot Field; Typing Text |
| Listening | Mic button grows and shows a waveform driven by the real mic level | Kokonut AI Voice |
| Thinking | Status card with a text shimmer and a live step list ("Searching…", "Reading 3 pages…") | Kokonut AI Text Loading, AI State Loading |
| Card arrives | The placeholder morphs into the real card (shared layout animation); content fades in line by line | `motion` layout animations |
| Older cards | Collapse and slide down into the history stack with a spring | Kokonut card-stack as reference |
| Speaking | Mic button pulses with the playback level; the spoken line highlights word by word | Kokonut Synced Transcript |
| Checklist | Ticks draw themselves; a small burst when "All done" is tapped | Kokonut Particle Button |
| Alert | Severity colour sweeps in once; no looping flash | Kokonut Inline Alert |
| Summary | Sources fan out as chips; Share button confirms with a morph to a tick | Kokonut AI Sources |

Rules: use `motion` for all of it, so one library owns the timing; keep each transition under
about 400 ms; honour the device's reduced-motion setting by switching to simple fades; test
every flourish on a mid-range phone, and drop any that stutter. Flourishes are added per
milestone with the feature they belong to, then tuned together in milestone 6.

## 7. Speech

One interface in `worker/speech.ts`, so the provider can change without touching the client:

```ts
transcribe(audio: ArrayBuffer, mimeType: string): Promise<string>
speak(text: string): Promise<ReadableStream>   // audio bytes
```

**Provider order**

1. **Cloudflare Workers AI (default).** Speech-to-text with Whisper
   (`@cf/openai/whisper-large-v3-turbo`) or Deepgram Nova-3 (`@cf/deepgram/nova-3`);
   text-to-speech with Deepgram Aura (`@cf/deepgram/aura-1`) or MeloTTS. `[UNVERIFIED]` Confirm
   the exact model ids and input formats in the Workers AI catalog when building.
2. **ElevenLabs for the spoken voice**, if the Workers AI voice sounds poor. Needs
   `ELEVENLABS_API_KEY`.
3. **Google AI Studio (Gemini)** for transcription, only if Workers AI transcription is not good
   enough.

Claude has no speech API, so it is not an option for either direction.

**Client flow**

1. Tap the mic: `MediaRecorder` starts (state: listening). The first tap also unlocks audio
   playback, which iOS requires.
2. Tap again: the recording is posted to `/api/transcribe` (state: thinking). The returned text
   is shown on the transcript line and sent to `/api/chat`.
3. When the `speak` line arrives, the client requests `/api/speak` and plays it (state: speaking).
4. Tapping the mic while speaking stops playback and starts listening.

Record with whatever type `MediaRecorder` supports (webm/opus in Chrome, mp4 in Safari) and pass
the type to the Worker. If the mic is blocked, show the typed-input prompt.

## 8. API

| Route | In | Out |
| --- | --- | --- |
| `POST /api/chat` | `{ messages, action? }` | Server-sent events (below) |
| `POST /api/transcribe` | audio body with its content type | `{ text }` |
| `POST /api/speak` | `{ text }` | audio stream |

**Conversation state lives in the browser.** The client keeps a compact history (user text,
card payloads shown, actions tapped) and sends it with each request. The Worker is stateless.
Search results are not kept in the history; each card's `sources` are.

**Chat events**

```
status   { text }                 # "Searching official sources…"
card     { id, type, payload }    # a new card; the first one is always the status card
patch    { id, type, payload }    # replaces the placeholder with the real card
speak    { text }
done     {}
error    { message }
```

### 8.1 Chat agent (`worker/agent.ts`)

One Messages API tool loop per turn, run in the Worker.

1. Emit a `status` card at once.
2. Call Claude with the system prompt, the history and the tools: `tavily_search`,
   `tavily_extract`, and one `show_<type>` tool per card.
3. On a Tavily tool call, emit a `status` event, run it, and return the result to Claude.
4. On a `show_<type>` call, validate the input with the card's zod schema. If valid, emit `patch`
   (and `speak` when present) and end the turn. If invalid, return the validation error to Claude
   as the tool result and let it retry once; after a second failure emit an `error` card.
5. Limits: at most 4 tool rounds per turn, and a request timeout that ends in an `error` card.

**Prompt rules:** always finish a turn with exactly one `show_<type>` call; one step at a time;
plain words; cite the pages used in `sources`; keep `speak` to one sentence; never invent phone
numbers, hours or addresses that were not in a search result.

**Abuse guard:** the URL is public and the keys cost money. If `DEMO_PASSCODE` is set, the API
rejects requests without it (the app asks for it once and stores it in the tab's session).

### 8.2 Long-running tasks with Managed Agents (milestone 7, after the demo path works)

Some questions need minutes of work, for example "compare every assistance programme I might
qualify for". These must not hold up the spoken conversation, so they run as a separate
Claude Managed Agents session and report back as a card.

- **Start:** the chat agent gets one more tool, `start_research`, with a question and a short
  reason. The Worker creates a Managed Agents session from a stored researcher agent, returns
  at once, and the chat agent shows a `research` card ("Working on this in the background")
  and carries on with the conversation.
- **Progress:** the browser asks `GET /api/research/:id` every few seconds. The Worker reads
  the session's state and latest progress and returns it; the `research` card shows live steps.
- **Finish:** when the session is done, the Worker turns its final report into a `summary`
  card payload (validated with the same schema) with its sources, and the card is replaced.
- **Setup:** the researcher agent (model, prompt, web search and fetch tools) is defined in
  `agents/researcher/` and synced once with `ant apply`; its id goes in the Worker's config.
  It is never created in the request path.
- **To know:** Managed Agents is in beta, bills session runtime on top of tokens, and keeps
  session history until deleted. Read the `claude-api` skill's Managed Agents guides before
  building this.

The chat flow in milestones 1 to 6 does not depend on any of this.

## 9. Build order

Each milestone ends with something that can be shown, and with its checks passing.

| # | Milestone | Done when |
| --- | --- | --- |
| 1 | Project scaffold and shell | `npm run dev` shows the Start screen from `topic.ts` (name, promise, mic button, 3 starter chips, type field, disclaimer bar, reset) at phone width; `wrangler deploy` serves it on workers.dev |
| 2 | Card registry and catalog from fixtures | A `/gallery` page renders every card's fixtures; vitest proves every fixture passes its schema and every registry entry has schema, meta and component |
| 3 | Chat round trip with a fake agent | Typing or tapping a chip posts to `/api/chat`; the Worker streams a status card and then a fixture card; the stack shows the newest card large and older ones collapsed; `reply` actions start a new turn; local actions open the right link |
| 4 | Real agent | Claude and Tavily replace the fake agent; invalid tool input is retried once; status words appear while searching; the Sources drawer lists the cited pages; error card on failure |
| 5 | Voice | Mic states (listening, thinking, speaking), transcript line, `/api/transcribe` and `/api/speak` working on Chrome desktop, Android Chrome and iOS Safari; tap interrupts speech; blocked mic falls back to typing |
| 6 | Topic and polish | `topic.ts` and the prompt are filled in for the chosen topic; any new cards the topic needs are added through the recipe; passcode on; one full rehearsal of the demo script on the demo device |
| 7 | Background research (optional) | Asking a broad question starts a Managed Agents research session; the `research` card shows progress while the conversation continues; the result arrives as a summary card with sources |

Milestones 1 to 3 need no API keys. Milestone 4 needs `ANTHROPIC_API_KEY` and `TAVILY_API_KEY`.
Milestone 5 needs none unless ElevenLabs is used.

## 10. Risks

| Risk | What we do about it |
| --- | --- |
| A turn takes 8 to 15 seconds (Claude, search, Claude, speech) | Status card within a second; status words during search; limit of 4 tool rounds; low effort, then fast mode or a smaller model; allow Claude to answer without search for follow-up taps |
| Speech quality or latency from Workers AI is poor | Provider interface; ElevenLabs or Gemini swap is a one-file change |
| iOS blocks audio playback or records an unexpected format | Unlock audio on the first tap; pass the recorded mime type; test on a real iPhone in milestone 5, not the day before |
| The chosen topic needs a card we do not have | The registry recipe; milestone 6 reserves time for it |
| Claude returns a wrong or made-up phone number or address | Prompt rule, sources on every card, and the disclaimer bar |
| Demo-room network or noise | Typed input and chips cover the whole flow; record a backup video after milestone 5 |

## 11. Open items for the builder

- Choose the topic (needed by milestone 6, not before).
- Confirm the Workers AI model ids and the Kokonut licence (both marked `[UNVERIFIED]`).
- The folder is not a git repository yet: run `git init`, then work on `feature/ui-shell` and
  commit each milestone.
