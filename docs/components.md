# Cards

A card is a typed payload plus a React component. Claude fills payloads; it never writes UI.

## Add a card

1. Create `src/cards/<type>/` with four files (copy an existing folder):
   - `schema.ts` exports `schema` (zod) and `Payload`. Spread `common` for `sources`,
     `speak` and `actions`.
   - `meta.ts` exports `meta`: `tool`, `when` and `title(payload)`.
   - `Card.tsx` default-exports the component. Wrap it in `CardShell`.
   - `fixture.ts` exports `fixtures`, at least one payload.
2. In `src/cards/registry.ts`, add the import and the entry.
3. `npm test`, then look at `/gallery`.

The Worker picks up `schema.ts` and `meta.ts` by folder, so it needs no change.

`tool: true` offers the card to Claude as `show_<type>`, with `when` as its description.
Today only `action` and `choice` are offered. `step`, `resource` and `summary` can be
rendered but are not offered; `status`, `error`, `emergency` and `plan` are sent by the
Worker or the browser.

## Actions

`reply` goes back to Claude. `call`, `directions`, `link` and `copy` happen in the browser.

## Where to look for component ideas

Kokonut UI: `https://kokonutui.com/llms.txt`. None is used yet, and its licence is unconfirmed.
