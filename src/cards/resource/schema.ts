import { z } from 'zod'
import { common } from '../common'

export const schema = z.object({
  name: z.string().describe('The place or service'),
  description: z.string().describe('What it does, in plain words'),
  hours: z.string().optional().describe('Only if known for certain'),
  distance: z.string().optional().describe('Only if known for certain'),
  ...common,
})

export type Payload = z.infer<typeof schema>
