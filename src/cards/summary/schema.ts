import { z } from 'zod'
import { common } from '../common'

export const schema = z.object({
  title: z.string(),
  done: z.array(z.string()).describe('What was done'),
  next: z.array(z.string()).describe('What is left, if anything'),
  ...common,
})

export type Payload = z.infer<typeof schema>
