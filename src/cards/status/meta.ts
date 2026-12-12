import type { CardMeta } from '../types'
import type { Payload } from './schema'

export const meta: CardMeta<Payload> = {
  tool: false,
  when: 'Placeholder while the agent works. Sent by the Worker.',
  title: (p) => p.text,
}
