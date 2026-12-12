# Addendum to the shell goal: fit the Triage Copilot PRD

* **Date:** 2026-12-12
* **Applies to:** `goal-shell.md`, already in progress. Where the two differ, this file wins.
* **Why:** the team's product PRD (Triage Copilot: storm outage, "I got hurt", "the bill
  arrived", told as one story in Decatur) needs one main card and a few shell features that the
  shell goal did not have.

Finish the step you are on, commit, then apply these in order. Each is one commit. Stop at the
cut line if time runs out; everything above it is required.

## 1. Sources carry a date (required)

In `src/cards/common.ts`, a source becomes `{ title, url, date_found }`, where `date_found` is
an ISO date string. Cards show their first two sources on the card face as a link plus
"found <date>"; the rest stay behind the Sources link.

## 2. The `action` card, the main card (required)

New folder `src/cards/action/`. It is the card the agent should use for almost every answer.

```ts
{
  title: string
  do_now: string                       // one sentence, the largest text on the card
  steps: { label: string; detail?: string }[]      // 2 to 5
  places?: {                           // clinics, charging spots
    name: string
    phone?: string
    hours?: string
    note?: string                      // e.g. the insurance-list excerpt
    coverage?: "likely_covered" | "unknown"
    url?: string
  }[]                                  // at most 3
  confidence_note: string              // what is verified, what to confirm by phone
  draft_message?: { label: string; text: string }  // letter or call script
  sources: Source[]                    // at least 2
  actions?: Action[]
  speak?: string
}
```

Rendering: `do_now` in Playfair at the top under a mono "DO THIS NOW" label in accent; steps
numbered; each place as a row with a Call button (`tel:`) and a "Likely covered. Call to
confirm." or "Coverage unknown" tag; the confidence note in italic Lora on a `muted` panel;
the draft in a collapsible block with a Copy button; then the two dated sources. Add two
fixtures: an outage card and an urgent-care card with two places.

`step`, `resource` and `summary` stay in the registry if already built. Do not build any of
them now if they are not started; `choice`, `status` and `error` are still needed.

## 3. Copy action (required)

Add `"copy"` to the action kinds. It copies `value` to the clipboard in the browser, shows
"Copied" for two seconds, and does not call the agent. The draft block's Copy button uses it.

## 4. Safety gate (required)

`worker/safety.ts`: a list of red-flag phrases (not breathing, chest pain, unconscious, gas
smell, fire, severe bleeding, bone sticking out, stroke). `/api/chat` checks the newest user
text before anything else. On a match it emits one `emergency` card and `done`, and makes no
Claude call. The `emergency` card is a new Worker-sent card: destructive colour, "Call 911
now", a Call button for `tel:911`, no other actions. Add a test that a red-flag phrase
produces the card and that the agent function is not called.

## 5. Topic and prompt (required)

`src/topic.ts`: name "Triage Copilot" unless Martin gives another, promise "Tell me what
happened. I'll give you the next step.", disclaimer "Not medical or legal advice. Call 911 for
life-threatening emergencies.", default neighbourhood "Decatur", and three starter tiles:
"Power is out after the storm", "Someone got hurt", "A medical bill arrived". Add a
`neighbourhood` field to the topic object and pass it to the prompt.

`worker/prompt.ts`: answer with the `action` card; use `choice` only to ask one short
question; state only what a source supports and put the rest in `confidence_note`; every card
ends with a reply action leading to the next scenario ("Is anyone hurt?", "I got a bill").
Until the Tavily tools arrive from teammates, the agent has no search, so the prompt tells it
to say in `confidence_note` that sources are placeholders.

--- cut line: everything below is optional ---

## 6. Live and cached toggle

`?cached=1` on the page makes `/api/chat` answer from the card fixtures (outage, then
urgent care) and skip Claude. This is the demo fallback.

## 7. Plan panel, read-only

A `plan` card (Worker-sent) showing insurer, plan name, plan type, urgent care copay, ER copay
and referral rule from a built-in sample fixture, with a "Looks right" reply action. No file
upload and no editing in this slice; teammates own upload and extraction.

## Seams, updated

| Teammates add | Where |
| --- | --- |
| Tavily search and extract | Tools in `worker/tools.ts`; results feed `sources` with `date_found` |
| Plan and bill upload, extraction, editable plan panel | An upload control beside the text field calling a new route; replaces the read-only `plan` fixture |
| Care-level rules, clinic matching, bill checks | Scenario playbooks in `worker/prompt.ts`, or fixed code per scenario behind the same chat events |

## Done when (replaces the list in the shell goal)

- The Start screen shows the three scenario tiles in the NextSteps Latte theme at 390 px.
- `/gallery` shows the action, choice, status, error and emergency cards; `npm test` passes.
- Tapping "Power is out after the storm" shows the status card, then a Claude-filled action
  card with a do-this-now line, steps, a confidence note and dated sources; its reply button
  leads to a second card.
- Typing "he is not breathing" shows the emergency card and makes no Claude call.
- Committed on `feature/ui-shell`; nothing pushed or deployed.

## Time

The submission deadline may be 4:00 PM, not 5 PM. Until Martin confirms, treat 3:15 PM as the
stop for new work in this slice, and report what runs at that point.
