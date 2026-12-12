---
id: ADR-0001
title: Bamboo Breeze as the default look, Latte as a switchable second
status: proposed
date: 2026-12-12
updated:
deciders: Natalia Jimenez (proposed); Martin to accept
supersedes:
superseded_by:
relates_to: [NG3, G1]
---

# ADR-0001: Bamboo Breeze as the default look, Latte as a switchable second

## Context
The shell shipped with the NextSteps Latte theme (ink outlines, hard offset shadows, tan
buttons). A calmer look was designed from the tweakcn community theme Bamboo Breeze, keeping
the serif type. The team wants to compare both on a phone during the demo. PRODUCT.md NG3 says
nothing is kept between visits, and DESIGN.md says light only.

## Options considered
1. **Replace Latte with Bamboo Breeze** — simplest; loses the side-by-side comparison.
2. **Two light themes on `[data-theme]`, switched in memory** — one set of classes, a few extra
   variables (outline, shadow, press offset); the choice resets on reload.
3. **Persist the choice in localStorage** — nicer for repeat visits; conflicts with NG3.

## Decision
We will keep both looks as light themes in `src/index.css` under `[data-theme]`, with Bamboo
Breeze as the default, and switch them with a header button that holds the choice in memory.
`?theme=` sets the starting look.

## Consequences
- **Gains:** a calmer default; Latte still one tap away for comparison; components never name
  a colour, so a third look costs one CSS block.
- **Costs:** five more theme variables; the choice resets on reload.
- **Follow-ups:** pick one look before launch and decide whether the switcher stays.

## Notes for agents
- Rule this record owns: themes are light, set by `data-theme` on `<html>`, and never stored.
- Where code depends on it: `src/lib/theme.ts`, `src/app/ThemeSwitcher.tsx`, `src/index.css`.
- Revisit if: a dark theme is requested, or NG3 changes.
