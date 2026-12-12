import { z } from 'zod'
import { common } from '../common'

export const schema = z.object({
  title: z.string().describe('The step, as a short instruction'),
  why: z.string().describe('One or two plain sentences on why, or how'),
  step: z.number().int().positive().optional().describe('Position of this step'),
  total: z.number().int().positive().optional().describe('Expected number of steps'),
  ...common,
})

export type Payload = z.infer<typeof schema>
