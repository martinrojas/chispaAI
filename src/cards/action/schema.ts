import { z } from 'zod'
import { action, common, source } from '../common'

export const schema = z.object({
  title: z.string().describe('Short name of the situation'),
  do_now: z.string().describe(
      'The one thing to do right now, in at most 12 words. It is shown very large. Lists, examples and warnings go in steps.',
    ),
  steps: z.array(z.object({ label: z.string(), detail: z.string().optional() })).min(2).max(5),
  places: z
    .array(
      z.object({
        name: z.string(),
        phone: z.string().optional(),
        hours: z.string().optional(),
        note: z.string().optional().describe('For example an insurance-list excerpt'),
        coverage: z.enum(['likely_covered', 'unknown']).optional(),
        url: z.string().optional(),
      }),
    )
    .max(3)
    .optional()
    .describe('Clinics, charging spots and similar. Only places a source supports.'),
  confidence_note: z.string().describe('What is verified and what to confirm by phone'),
  draft_message: z
    .object({ label: z.string(), text: z.string() })
    .optional()
    .describe('A letter or call script'),
  ...common,
  actions: z.array(action).min(1).max(4).describe('At least one reply action to what usually comes next'),
  sources: z.array(source).min(2),
})

export type Payload = z.infer<typeof schema>
