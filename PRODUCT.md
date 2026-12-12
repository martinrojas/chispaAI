---
name: oh-shit.fyi (Triage Copilot)
version: 0.2.0
status: draft
last_reviewed: 2026-12-12
owner: Martin
type: web app
---

# oh-shit.fyi (Triage Copilot) — Product Grounding

> **For agents:** This page grounds you in why the product exists and tells you
> where its rules live. It is a map, not the rulebook: rules for a domain live
> in that domain's file (§7) or in the system of record it names. How to treat
> this file (precedence, code wins, verify or label, cite IDs, propose rather
> than edit) is stated once, in `AGENTS.md` §Grounding documents.
> Look and feel → `DESIGN.md`. Technical constraints → `ARCHITECTURE.md`.
> Why past choices were made → `docs/decisions/`.

## 1. Purpose
When something goes wrong at night or in a storm, a person says what happened and gets one
action card: what to do now, where to go, and what to say if a bill shows up.

## 2. Users
| ID | User | Primary need |
|----|------|--------------|
| U1 | An Atlanta resident in the first hour after a problem | The next step, read at a glance on a phone |

## 3. Goals and how we measure them
| ID | Goal | Signal |
|----|------|--------|
| G1 | A plain-language description becomes one action card | A card arrives, with a do-this-now line and steps |
| G2 | Every claim links to a source and shows when it was found | Partly met: Tavily search feeds the sources; nothing checks that each claim is in them |
| G3 | The three scenarios run as one story in the demo | Outage, injury, bill in under 3 minutes (inferred, not verified) |

## 4. Non-goals
Deliberately **not** done. Agents must not add these, even if helpful.
- NG1: medical diagnosis or legal advice — the product points to people who can.
- NG2: replacing 911 — red-flag input stops the flow.
- NG3: accounts or a database — nothing is kept between visits. That includes location: it is
  asked only on a tap, held in memory, and gone on Start over or reload.
- NG4: scenarios beyond outage, injury and bill — roadmap only.
- NG5: hands-free voice — no always-listening or two-way conversation; tap to talk, typing
  always works, and typed turns stay silent until the mic has been used.

## 5. Core terms

| Term | Definition | Not to be confused with |
|------|------------|-------------------------|
| Action card | The main answer: do-now line, steps, confidence note, dated sources | The `step` card, which Claude is not offered |
| Red flag | A phrase that means someone's life may be in danger | An ordinary injury |
| Location | Where the person says they are: the phone's address or a typed ZIP, set on a tap | The area |
| Area | The only part of the location that leaves the phone: ZIP, neighbourhood, street name | The house number or coordinates |
| Source | A link with `date_found`, the day the page was read | A recommendation |
| Confidence note | What is verified and what to confirm by phone | The page disclaimer |
| Cached mode | `?cached=1`, fixed cards with no Claude call | Live mode |

## 6. Constraints
- K1: all cards carry a short "not medical or legal advice" line — team PRD.
- K2: a red flag returns a Call 911 card and nothing else runs — team PRD.
- K3: never invent phone numbers, addresses or hours — team PRD; enforced only by the prompt.
- K4: uploaded documents live only in the session — team PRD; upload is not built (inferred, not verified).
- K5: samples carry no real member data — team PRD.

## 7. Where product truth lives

| Domain | Owner | System of record (PRDs, tickets, policies) | Rules file |
|--------|-------|--------------------------------------------|------------|
| Product and scenarios | Team | [Triage Copilot PRD](https://app.notion.com/p/43469a2b7bad803a97f6ec737e5c8059) | — (ask owner) |
| Power outage (S1) | Martin | same, plus [flows](https://app.notion.com/p/43469a2b7bad80b6978efaa39f4c8c58) | — |
| Injury and coverage (S2) | Jose | same | — |
| Medical bill (S3) | Natalia | same | — |
| Task ownership | Team | [Build tasks](https://app.notion.com/p/43469a2b7bad80c08a05ca0792be66f9) | — |

Rules files are YAML (schema: `docs/rules/TEMPLATE.yaml`) so tools can
validate them and generate tests from their examples.

## 8. Open questions
- Q1: is the submission deadline 4:00 or 5:00 PM? — owner: team, needed by: now
- Q2: keep the agent choosing its tools, or the PRD's fixed router-then-search pipeline? — owner: team, needed by: before search is added
- Q3: the step and summary cards inline their labels instead of using `src/topic.ts`; move them? — owner: Martin, needed by: before a topic or language change
- Q4: which sample insurer and plan? "Sample Health" is made up. — owner: Jose, needed by: plan upload
- Q5: which hackathon track? — owner: team, needed by: submission
- Q6: confirm this draft of §1–7, including G3, K4, and the S1–S3 owners in §7 (read from the idea tags in Notion, not an assignment). — owner: Martin, needed by: before the doc is `active`
- Q7: does one disclaimer bar above the card stack satisfy K1, or must each card carry the line? — owner: Martin, needed by: submission
- Q8: which geocoding provider for launch, and who pays? The public Nominatim server is for the
  prototype only (ADR-0004). — owner: Natalia, needed by: launch
- Q9: which official sites are on the Happening now allowlist, and who keeps it current? —
  owner: team, needed by: launch
- Q10: should Happening now ever show two items during a big storm? — owner: Natalia, needed by: launch
- Q11: Spanish versions of every string, and who reviews them? This build is English only. —
  owner: Natalia, needed by: a Spanish release
- Q12: who owns the emergency flow: Martin, Jose or Natalia? — owner: team, needed by: launch

## 9. Maintaining this file
- Write only what code cannot tell you; mark sections that do not apply
  `N/A — <reason>`; rewrite to current state, do not append history.
- **Grow by demand.** When an agent meets a rule that is in neither code nor a
  rules file, it proposes a row in the domain's file (created from
  `docs/rules/TEMPLATE.yaml`); the owner accepts it. Never inventory a domain
  up front.
- Changes: propose as a diff; on approval bump `version` and `last_reviewed`.
