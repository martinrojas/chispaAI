import type { CardMeta } from '../types'
import type { Payload } from './schema'

export const meta: CardMeta<Payload> = {
  tool: false,
  when: 'A red-flag phrase was said. Sent by the Worker without asking Claude.',
  title: (p) => p.message,
}
