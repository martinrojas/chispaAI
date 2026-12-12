import type { CardMeta } from '../types'
import type { Payload } from './schema'

export const meta: CardMeta<Payload> = {
  tool: false,
  when: 'Friendly retry. Sent by the Worker or the browser.',
  title: (p) => p.message,
}
