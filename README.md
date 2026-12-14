# oh-shit.fyi (Triage Copilot; repo: ChispaAI)

Tell it what happened; it gives you the next step as one action card. Built at the
Claude Community x Tavily Build Day, Atlanta, 2026-12-12.

## Run it

```bash
npm install
```

Create `.dev.vars` in the project root with one line, `ANTHROPIC_API_KEY=...`. It is
git-ignored; never commit a key.

```bash
npm run dev
```

| URL | What you get |
| --- | --- |
| http://localhost:5173 | Live: Claude fills the cards |
| http://localhost:5173/?cached=1 | Demo fallback: the outage card, then the urgent-care card, no Claude call |
| http://localhost:5173/gallery | Every card from its fixtures |

`npm test` runs the tests, `npm run typecheck` the types, `npm run build` the production build.

## What works today

- Chat with Claude (`claude-opus-5-5`) through one Cloudflare Worker; cards stream in.
- Tavily web search (`worker/search.ts`): Claude searches official sites first (county, city,
  Georgia agencies, DNR wildlife, Georgia Power, weather.gov), uses recent news for what is
  happening now, and reads the page with Tavily Extract before it puts a phone number or hours on
  a card. Sources are pages the search returned. Needs `TAVILY_API_KEY`; without it, cards show
  labelled placeholder sources.
- Red-flag phrases return a Call 911 card without calling Claude. Under the Call button,
  **Tell the dispatcher** shows the address on a tap (or takes a typed place) and copies a text
  for 911 under 140 characters.
- A read-only sample insurance plan card ("Show my plan" button in the header).
  Claude also gets that sample plan in its prompt, so care answers give the copay; a place is
  marked likely covered only when a searched page lists the plan's insurer.
- Voice through ElevenLabs: tap the mic, speak, tap again; the card's one-line summary is read
  back. Needs `ELEVEN_API_KEY` in `.dev.vars`; without it the mic says voice is unavailable.
  Checked live in Chrome with a generated clip in place of the mic.
- **Happening now**: with an area set, one item from official sites in the past day (Tavily news
  search), or nothing. The site list is a proposal.
- Start screen: **Call 911** in the header, one "What's your emergency?" card (mic, text box,
  location, **Get my next step**) and six examples that fill the box without sending.
- Location, on a tap only: **Use my location** (address from OpenStreetMap Nominatim) or a typed
  ZIP. Only ZIP, neighbourhood and street name reach the Worker; nothing is stored.
- Pilot neighbourhood, used until a location is set: Decatur. Sample insurer: "Sample Health" (made up).

## Not built yet

- A check in code that every source on a card came from a search result (the prompt asks for it).
- A Tavily Extract check of a Happening now item.
- Plan and bill upload, care-level rules, clinic matching, bill checks.
- A daily cap per visitor; the per-visitor limit is per minute (ADR-0005).

## Documentation

Coding agents start at [AGENTS.md](AGENTS.md).

**In this repo**

| Doc | Read it for |
| --- | --- |
| [Product](PRODUCT.md) | Goals, non-goals, terms, constraints, open questions |
| [Architecture](ARCHITECTURE.md) | Boundaries, gotchas, risks |
| [Design](DESIGN.md) | Colours, type, components |
| [Technical design](docs/plans/2026-12-12-chispa-ui/prd.md) | Stack, card system, chat API, speech, risks |
| [Shell goal](docs/plans/2026-12-12-chispa-ui/goal-shell.md) | What the first slice had to do, and the Latte theme |
| [Addendum](docs/plans/2026-12-12-chispa-ui/goal-shell-addendum.md) | The Triage Copilot changes and **where teammates plug in** |
| [Cards](docs/components.md) | How to add a card |
| [Deploy](docs/guides/deploy.md) | Wrangler steps (on Martin's go-ahead) |

**In Notion** (needs team access)

| Page | Read it for |
| --- | --- |
| [Build Day hub](https://app.notion.com/p/43269a2b7bad807ba739eae33a61e47a) | Event, deadline, demo script, task board |
| [Triage Copilot PRD](https://app.notion.com/p/43469a2b7bad803a97f6ec737e5c8059) | The product: users, the three scenarios, acceptance criteria |
| [Scenarios and user flows](https://app.notion.com/p/43469a2b7bad80b6978efaa39f4c8c58) | The flows behind the scenarios |
| [Build tasks](https://app.notion.com/p/43469a2b7bad80c08a05ca0792be66f9) | Who does what |
| [Shell: live state and contracts](https://app.notion.com/p/43469a2b7bad811b88d6e73db577be28) | Status of this repo for the team |

The Notion PRD decides **what** we build; the docs here decide **how**. Where the shell goal
and its addendum differ, the addendum wins.
