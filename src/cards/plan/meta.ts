import type { CardMeta } from '../types'
import type { Payload } from './schema'

export const meta: CardMeta<Payload> = {
  tool: false,
  when: "The person's insurance plan. Sent by the Worker; upload and extraction will fill it.",
  title: (p) => `${p.insurer}: ${p.plan_name}`,
}
