import { z } from 'zod'
import { action, common } from '../common'

export const schema = z.object({
  question: z.string().describe('One short question'),
  ...common,
  actions: z.array(action).min(2).max(4).describe('One reply action per option'),
})

export type Payload = z.infer<typeof schema>
