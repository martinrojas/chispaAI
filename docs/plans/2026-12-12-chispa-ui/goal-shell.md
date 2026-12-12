# Goal: shell, cards from fixtures, and a live Claude conversation

* **Date:** 2026-12-12 (build day; recorded demo due 5 PM)
* **Owner of this slice:** Martin (shell). Teammates own Tavily, voice, the topic and the rest of
  the PRD, and will plug into the seams listed below.
* **Full PRD:** `docs/plans/2026-12-12-chispa-ui/prd.md`. Where this file and the PRD differ,
  this file wins for today.

## The goal

A phone-width web app, running locally with `npm run dev`, where I type a question (or tap a
starter chip), see a placeholder card at once, and then see a real card that Claude chose and
filled in. Tapping a button on that card sends the choice back and Claude answers with the next
card. No search, no voice, no deployment yet.

## In scope

1. **Scaffold.** `git init`, branch `feature/ui-shell`. React + Vite + TypeScript, Tailwind v4,
   shadcn/ui, `motion`, zod v4, one Cloudflare Worker (Hono) through `@cloudflare/vite-plugin`
   serving the app and `/api/*` on one origin. Commit after each numbered step.
2. **Shell.** One page, two states.
   - Start: app name, one-line promise, a large mic button (visible but disabled, labelled
     "voice coming"), 3 starter chips, a text field.
   - Conversation: disclaimer bar, card stack (newest card large on top, older cards collapsed
     below), text field and chips pinned at the bottom, reset button in the header.
   - All text comes from `src/topic.ts` with placeholder values.
3. **Card registry with four cards.** `step`, `resource`, `choice`, `summary`, plus the two
   Worker-sent cards `status` and `error`. One folder per card under `src/cards/<type>/` with
   `schema.ts` (zod), `meta.ts` (name and "when to use" text), `Card.tsx`, `fixture.ts`.
   `src/cards/registry.ts` lists them; `src/cards/common.ts` holds `sources`, `speak`, `actions`
   exactly as in PRD section 6.2.
4. **Fixture gallery.** `/gallery` renders every fixture of every card. One vitest file checks
   that every fixture passes its schema.
5. **Chat endpoint with Claude.** `POST /api/chat` takes `{ messages, action? }` and streams the
   events from PRD section 8 (`status`, `card`, `patch`, `speak`, `done`, `error`).
   - `worker/tools.ts` builds one `show_<type>` tool per registry card from the zod schemas.
   - `worker/agent.ts` runs the Messages API tool loop: emit the status card, call Claude, on a
     `show_<type>` call validate with zod and emit `patch`; on invalid input return the error to
     Claude once, then emit the `error` card. At most 4 tool rounds.
   - Model `claude-opus-5-5`, effort `low`. Read the `claude-api` skill before writing this file.
   - `worker/prompt.ts` builds the system prompt from `topic.ts` and the card meta: always end a
     turn with exactly one `show_<type>` call, one step at a time, plain words.
6. **Client wiring.** The browser keeps the history, posts it, reads the stream, and renders
   cards by `type` through the registry. `reply` actions start a new turn; `call`, `directions`
   and `link` actions open the right link locally.
7. **Two flourishes only.** The placeholder morphs into the real card, and older cards slide
   into the stack (`motion` layout animations).

## Look and feel: the NextSteps theme (Latte)

The app borrows the NextSteps design system so that every visual choice is already made. Set
it up in step 1 as the shadcn theme, before any component is written, and restyle every
shadcn and Kokonut component to it. Latte only; no dark theme today.

**Colour tokens** (shadcn CSS variables in the Tailwind v4 stylesheet)

| Token | Value | Use |
| --- | --- | --- |
| `background` | `#ebe4d8` | Page ground |
| `foreground`, `card-foreground`, `popover-foreground` | `#3d2b1f` | Text |
| `card`, `popover` | `#f6f1e8` | Cards; lighter than the ground |
| `primary` | `#d4a574` | Main buttons, chips |
| `primary-foreground` | `#3d2b1f` | Text on primary; never white on tan |
| `secondary` | `#c4b8a8` | Quiet buttons |
| `secondary-foreground` | `#3d2b1f` | Text on secondary |
| `muted` | `#e3d8c5` | Quiet fills, collapsed history cards |
| `muted-foreground` | `#6b5d4d` | Meta text, status words |
| `accent`, `ring` | `#9a3a24` | The one warm accent: active mic, focus ring, card step number |
| `accent-foreground` | `#ffffff` | Text on accent |
| `accent-text` (extra) | `#9a3a24` | Accent used as text |
| `link` (extra) | `#8c4483` | Source links |
| `destructive` | `#9f4040` | Error card, alert at high severity |
| `destructive-foreground` | `#ffffff` | Text on destructive |
| `border` | `#c4b8a8` | Dividers only |
| `input`, `border-strong` (extra) | `#8b7d6b` | Input and control outlines |
| `ink` (extra) | `#3d2b1f` | Card and button outlines, offset shadows |
| `--radius` | `4px` | Every corner; nearly square on purpose |

**Type** (install `@fontsource/playfair-display`, `@fontsource/lora`,
`@fontsource/jetbrains-mono`; load only weights 400 and 700, plus Lora 400 italic)

| Role | Family | Phone sizes |
| --- | --- | --- |
| Card titles, app name, buttons | Playfair Display 700 | App name 36px; card title 28px; button 18px |
| Body, the one-line promise (italic), the transcript line (italic) | Lora 400 | Body 18px; promise 20px |
| Step counter, source tags, status words | JetBrains Mono 400, uppercase, 0.05em tracking | 12px |

**Surfaces**

- Cards: `card` fill, 1px `ink` outline, 4px radius, hard offset shadow
  `2px 2px 0 0 rgba(61,43,31,0.3)`. No blur, no glow, no gradient anywhere.
- Buttons: `primary` fill, `ink` outline, shadow `2px 2px 0 0 #3d2b1f`; on press the button
  moves 2px and the shadow collapses, like a stamp.
- Focus: `focus-visible:ring-2 ring-ring ring-offset-2` on everything tappable.
- Icons: Lucide, stroke 2, `currentColor`.
- The newest card may carry the stepped dog-ear on its top-right corner (32px, eight 4px
  steps, fold in `accent`); skip it if it costs more than 15 minutes.

**Kokonut components in this theme**

Kokonut pieces are used for behaviour and layout, and repainted: replace their greys, glows
and gradients with the tokens above, their fonts with the three families, their rounded
corners with 4px. Leave out the animated gradient and particle backgrounds; the piedra ground
with flat cards is the background. Motion stays short and physical (lift, press, slide, the
card morph), and nothing loops except live state: the mic waveform while listening and the
status shimmer while waiting.

**Not borrowed:** the Volante mark, the Muisca motifs and the NextSteps wordmark. This is
ChispaAI wearing the NextSteps palette and type, not a NextSteps page.

## Out of scope for this slice

Tavily search, speech in either direction, Managed Agents, the passcode guard, deployment to
Cloudflare, the checklist and alert cards, the Sources drawer contents (render the link, leave
the list empty), and the real topic.

## Seams for teammates

| They add | Where it plugs in | What must not change |
| --- | --- | --- |
| Tavily tools | `worker/tools.ts` (extra tools) and the loop in `worker/agent.ts`, which already emits `status` on any non-card tool call | The chat event names and shapes |
| Voice | The mic button component in `src/app/VoiceDock.tsx`, which calls the same `sendText()` the text field uses and receives `speak` events | `sendText()` and the `speak` event |
| Topic | `src/topic.ts` and `worker/prompt.ts` | The fields of the topic object |
| New cards | A new folder under `src/cards/` plus one line in `registry.ts` | The registry entry shape |

## Done when

- `npm run dev` shows the Start screen at 390 px width with no horizontal scroll, in the
  NextSteps Latte theme: piedra ground, Playfair titles, Lora body, ink-outlined cards.
- `/gallery` shows all six cards from fixtures, and `npm test` passes.
- Typing "I locked myself out of my apartment, what do I do?" shows the status card within a
  second and then a Claude-filled card; tapping one of its reply buttons produces a second card.
- With the API key removed, the same question ends in the error card with a working Retry.
- The work is committed on `feature/ui-shell`. Nothing is pushed or deployed.

## What the builder needs from Martin

- `ANTHROPIC_API_KEY` for the Worker. Martin creates `.dev.vars` himself with that one line;
  the key is never pasted into the chat and `.dev.vars` is in `.gitignore` from the first commit.
- If the key is not there yet, build steps 1 to 4, stub the agent with a fixture, and say so.

## Time box

About 90 minutes. If step 5 is not working by 4 PM, stop and report what runs, so the demo can
be recorded from what exists.
