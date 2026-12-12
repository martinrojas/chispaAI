import { z } from 'zod'
import { action } from '../common'

export const schema = z.object({
  insurer: z.string(),
  plan_name: z.string(),
  plan_type: z.string(),
  urgent_care_copay: z.string(),
  er_copay: z.string(),
  referral_rule: z.string(),
  actions: z.array(action),
})

export type Payload = z.infer<typeof schema>
