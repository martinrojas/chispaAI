import type { CardMeta } from '../types'
import type { Payload } from './schema'

export const meta: CardMeta<Payload> = {
  tool: false,
  when: 'The problem is solved or handed off: what was done and what is next.',
  title: (p) => p.title,
}
