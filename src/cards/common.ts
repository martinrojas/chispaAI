import { z } from 'zod'

export const source = z.object({
  title: z.string(),
  url: z.string(),
  date_found: z.iso.date().describe('Day the page was read, YYYY-MM-DD'),
})

export const action = z.object({
  id: z.string().describe('Short unique id within this card, e.g. "done"'),
  label: z.string().describe('Button text, a few words'),
  kind: z
    .enum(['reply', 'call', 'directions', 'link', 'copy'])
    .describe('reply sends the choice back to you; call, directions, link and copy happen on the phone'),
  value: z.string().optional().describe('Phone number, address, URL or text to copy'),
})

export const sources = z.array(source).optional().describe('Pages this card relies on')
export const speak = z.string().optional().describe('One short sentence to read aloud')
export const actions = z.array(action).max(4).optional()

/** Shared payload parts; spread into a card's z.object. */
export const common = { sources, speak, actions }

export type Source = z.infer<typeof source>
export type Action = z.infer<typeof action>
