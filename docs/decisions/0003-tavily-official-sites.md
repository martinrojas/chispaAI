---
id: ADR-0003
title: Tavily searches official sites first and reads a page before a number goes on a card
status: proposed
date: 2026-12-12
updated:
deciders: Natalia Jimenez (proposed); Martin to accept
supersedes:
superseded_by:
relates_to: [G2, K3, R2, TC3]
---

# ADR-0003: Tavily searches official sites first and reads a page before a number goes on a card

## Context
`search_web` ran one open Tavily search, so a card could cite a private trapper's ad as readily
as the county. K3 (never invent numbers) and R2 (facts no source supports) were held only by the
prompt. Live events such as outages, closures and rabies cases need recent news, which an
undated search does not favour. Tested with a spoken "raccoon in my house" turn: the answer is
DeKalb County Animal Services and the Georgia DNR trapper list, both on official sites.

## Options considered
1. **Keep one open search** — simplest; sources stay mixed and numbers come from snippets.
2. **Scopes plus a page read** — `official` (site allowlist), `news` (news topic, time range),
   `general`; a `read_page` tool (Tavily Extract) confirms numbers and hours. One more round per
   turn and an allowlist to keep current.
3. **Only official sites** — safest, but misses news and places no official site lists.

## Decision
We will offer `search_web` with `scope` (default `official`) and `recent`, and a `read_page`
tool limited to URLs search returned in the turn or official sites. Results are labelled
official or not. The allowlist is `topic.officialSites`.

## Consequences
- **Gains:** sources are official by default; phone numbers and hours come from the page;
  "happening now" questions get recent results.
- **Costs:** up to three tool calls per turn, so `MAX_ROUNDS` goes from 5 to 6; the allowlist
  needs an owner; Extract costs credits.
- **Follow-ups:** check live that Tavily returns `raw_content` from Extract (built from the docs,
  not yet run with a key); add sites when a new area or scenario needs them.

## Notes for agents
- Rule this record owns: local facts come from `scope: "official"` first, and a number or hours
  on a card come from a page `read_page` returned.
- Where code depends on it: `worker/search.ts#searchBody`, `worker/search.ts#readPageTool`,
  `src/topic.ts#topic` (`officialSites`), `worker/prompt.ts#searchRules`.
- Revisit if: the pilot area moves beyond DeKalb, or Tavily changes its filters.
