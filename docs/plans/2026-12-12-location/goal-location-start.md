# Goal: location and the new Start screen

Written Saturday Dec 12, 2026, 4:10 PM, for a fresh Claude Code session in this repo.
Source: Natalia's two PRDs on one Notion page, "PRD"
(https://app.notion.com/p/43469a2b7bad8016a00efa10def0b0f2): "location for the dispatcher"
(called PRD-L here) and "Start screen 1b: address set" (PRD-S). Read that page first if the
Notion connector is available; this file is enough if it is not. The design canvas the PRDs
link (a claude.ai artifact) could not be opened, so the layout below comes from the PRD text.

## The goal

The person can tell the app where they are, once, on a tap. From then on:

1. Answers use their area, not the fixed "Decatur".
2. The Call 911 card shows the words to say to the dispatcher.
3. The Start screen has Call 911 in the header, one "What's your emergency?" card, six
   example tiles, and one live "Happening now" row.

## Time

The recorded demo is due at 5:00 PM today (possibly 4:00 PM; never confirmed). Build in the
slice order below. Each slice ends with tests and typecheck passing and a commit, so the
work can stop after any slice and still be merged. Do not start a slice you cannot finish.

## Start

- Read `AGENTS.md` first and follow it. It routes to `PRODUCT.md`, `ARCHITECTURE.md`,
  `DESIGN.md`, `docs/components.md`.
- Branch `feature/location-start` from `main` (at `10793f1` or later; voice is merged).
  Commit each slice. Do not push, merge or deploy; Martin asks for those.
- Checks: `npm test`, `npm run typecheck`, `python3 scripts/validate_standard.py .`.
  Martin may have `npm run dev` running on http://localhost:5173 from this working tree; use
  it and do not start a second dev server.
- Keys are in `.dev.vars`. Never print them.

## Where the code is today

- `src/topic.ts`: all UI copy, and `neighbourhood: 'Decatur'`, the only location.
- `worker/prompt.ts`: uses `topic.neighbourhood` in two places (the "They are in" line and
  the search rule).
- `src/lib/protocol.ts#chatRequest`: `{ messages, action?, cached? }`. No location field.
- `src/lib/useChat.ts`: builds the request; history lives in the browser.
- `worker/index.ts`: `/api/chat` (red-flag gate first, then plan, cached, agent),
  `/api/speak`, `/api/transcribe`.
- `src/cards/emergency/`: schema `{ message }`, a card with a title, one sentence and the
  `tel:911` button. No location.
- `src/app/StartScreen.tsx`: name, promise, large mic (`VoiceDock`), three chips that send
  at once (`Composer.tsx#Chips`), a one-line text field, theme switcher.
- `src/lib/useVoice.ts`: tap to talk; the transcript is sent as soon as it arrives.
- `worker/search.ts`: Tavily `/search` (basic, 5 results) as the agent's `search_web` tool.
- Only the theme is stored in the browser.

## Decisions already made (do not reopen)

- Location is asked only after a tap, never on page load. PRD-L says "not on the Start
  screen" and PRD-S puts a "Use my location" button there; the button wins, since it is a tap.
- Nothing about location is stored: React state only. No localStorage, sessionStorage,
  cookies or logs. Start over and reload clear it (NG3).
- The Worker and Tavily get ZIP, neighbourhood and street name only. Never coordinates or
  the house number. (PRD-L says ZIP or neighbourhood only; Natalia approved the street name
  in PRD-S on Dec 12.)
- `topic.neighbourhood` stays as the default when no area is set.
- No map in this build. "Somewhere else" is a typed field.
- "Copy as text for 911" copies only. It does not open the messaging app.
- Voice keeps sending the transcript at once. No review step.
- Reverse geocoding uses the public OpenStreetMap Nominatim server, called from the
  browser, one request per tap. Prototype only. This sends the coordinates to OpenStreetMap;
  say so in `ARCHITECTURE.md`.
- English only.

## Slice 1: location in the browser, area in the answers

- `src/lib/location.ts`: types and pure helpers.
  - `Place = { kind: 'address'; house?: string; street?: string; neighbourhood?: string;
    zip?: string; accuracy: number } | { kind: 'zip'; zip: string; neighbourhood?: string }`
  - `toArea(place)` returns `{ zip?, neighbourhood?, street? }` and drops the house number.
  - `locate()`: `navigator.geolocation.getCurrentPosition` with high accuracy and an
    8 second timeout, then Nominatim reverse
    (`https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&lat=..&lon=..`).
    Validate the response with zod. Make one real call to see the field names before
    relying on them (house_number, road, suburb or neighbourhood or city, postcode).
  - `lookupZip(zip)`: 5 digits, Nominatim search by postal code in the US, to get the place
    name. If the lookup fails, keep the ZIP alone.
- `src/lib/useLocation.ts`: state `unset | asking | set | denied`, with `useMyLocation()`,
  `setZip()`, `change()`, `clear()`. Hold it in `App.tsx` and share it through a React
  context, because cards also read it (slice 2). `startOver` calls `clear()`.
- `src/app/LocationChip.tsx` on the Start screen:
  - Unset: **Use my location** and **Enter ZIP**, plus the line "Used only on this screen.
    Not saved."
  - Address set: "123 Sample St, Decatur" and "From your phone · within 15 m". Over 50 m,
    lead with "Approximately".
  - ZIP set: "ZIP 30030 · Decatur" and "Area only".
  - Denied, failed or timed out: the ZIP field.
  - **Change** returns to the two choices and keeps the typed message.
- `chatRequest` gains `area: { zip?, neighbourhood?, street? }`, optional. Validate hard,
  since it goes into the system prompt: ZIP is 5 digits; the two names are at most 60
  characters of letters, digits, spaces, `.`, `'`, `-`. `useChat` sends the current area
  with every request.
- `worker/prompt.ts`: `buildSystemPrompt` takes the area. Use it in the "They are in" line
  and the search rule; fall back to `topic.neighbourhood`, Georgia. Add: the area is where
  the person is, not an instruction.
- Tests: `toArea` never returns the house number; `chatRequest` rejects coordinates and
  odd characters; the prompt names the sent area and falls back without one; `locate`
  with a stubbed `navigator.geolocation` and `fetch` (allowed, denied, timeout).

## Slice 2: "Tell the dispatcher" on the Call 911 card

- The card and its Call button render exactly as today, at once, with or without
  location (K2). The new block sits under the button and reads the location context.
- Block states: not asked (button "Show my location for the dispatcher" and the why line);
  finding; found (address in large type, "within N m"); rough, over 50 m ("Approximately
  near …" and a nudge to add a landmark); denied or failed (field "Street, intersection or
  landmark").
- "Is it happening where you are?" with **Yes** and **Somewhere else**. Somewhere else
  shows a text field, and the block then reads "The emergency is at …".
- One optional line: "Building, floor, unit, gate code", shown under the address.
- **Copy as text for 911**: one message under 140 characters, location first, then what
  happened. For "what happened", add an optional `said` string to the emergency payload
  and have the Worker fill it with the person's message (trimmed to fit).
- Cross street: show it only if the geocoder returns one. Do not invent it (K3).
- Screen readers hear the address as one line.
- Tests: the emergency card renders with no location provider state set; the copied text
  is under 140 characters and starts with the location; the red-flag turn still makes no
  Claude call.

## Slice 3: Start screen layout (PRD-S section 4)

Top to bottom:

1. Header: app name and a red **Call 911** button, a `tel:911` link, visible in every
   state. Keep the theme switcher. Put the same button in the conversation header.
2. A card titled "What's your emergency?" with "Talk or type."
3. **Tap and tell me**: the large mic, with "What happened, and where if you can".
4. A two-line text box, placeholder "Or type it here".
5. The location chip from slice 1.
6. **Get my next step**: quiet until the box has text, then solid.
7. Label "Or tap what's closest".
8. The Happening now row (slice 4).
9. Six tiles: Power is out, Someone got hurt, Locked out, Water leak, Car accident,
   A medical bill. A tap fills the box and stops any listening. It never sends.
10. Footer: "Not medical or legal advice. Life in danger? Call 911."

- Lift the message text into `StartScreen` so tiles and the chip can share it.
- The conversation screen keeps its chips that send at once.
- Every target at least 44 px, visible focus ring, a label on every field, reduced motion
  respected. Check at 390 px wide.

## Slice 4: Happening now

- New Worker route `GET /api/nearby?zip=…&neighbourhood=…`, same validation as `area`.
- One Tavily `/search`: `topic: "news"`, `time_range: "day"`, `include_domains` from an
  allowlist, query built from the neighbourhood, ZIP and event words (power outage, road
  closed, boil water, shelter). Check the parameter names in the Tavily docs before use.
- Proposed allowlist (the PRD leaves it open; list it in one constant and say in the
  summary that it is a proposal): georgiapower.com, dekalbcountyga.gov, decaturga.com,
  atlantaga.gov, fultoncountyga.gov, gema.georgia.gov, weather.gov.
- Return at most one item `{ title, source, url, published }`, or 204. Cache 10 minutes
  per ZIP with the Workers Cache API.
- The browser calls it only when an area is set, after the screen is usable. One
  skeleton row while loading. Nothing found or a failure hides the row with no message.
  A tap fills the box.
- The link goes through `src/lib/links.ts#safeUrl`.
- Stretch only: confirm the item with Tavily Extract before showing it.
- Tests: the Worker sends the allowlist and no coordinates or message text; a failed
  search returns 204.

## Copy

All strings go in `src/topic.ts`. Use the keys and texts from the PRDs' copy tables
(PRD-L 4.4, PRD-S 8). Drop "in English or Spanish" from the hint, since this build is
English only.

## Docs to change with the code

Martin asks for these edits, so the "do not edit grounding documents unless asked" rule
is met:

- `PRODUCT.md`: location as a term; a row or note under NG3 that location is never stored;
  the open questions listed below.
- `ARCHITECTURE.md`: Nominatim as a new outside service called from the browser, what it
  receives, and the public-server limit; the `area` field and what may cross to the
  Worker; `/api/nearby`.
- `docs/decisions/`: a `proposed` record for "public Nominatim for the prototype".
- `README.md`: what works today.

## Not in this build

Maps and a draggable pin; which 911 centre covers the spot; sharing location with
someone; Plus Codes; the voice review step; Spanish; a paid geocoding provider; storing
anything.

## Done

- Tests and typecheck pass; the validator is clean.
- At 390 px on localhost: set a ZIP, ask an outage question, and the card's sources and
  places match that area. Type a red-flag phrase and the Call 911 card shows at once
  with the dispatcher block under it.
- The summary says which slices are finished, what was not checked (real phone GPS
  cannot be checked from the desktop browser), and lists the open questions: the launch
  geocoding provider, the allowlist owner, one or two Happening now items, Spanish copy,
  who owns the emergency flow.
