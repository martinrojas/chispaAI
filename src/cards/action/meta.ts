import type { CardMeta } from '../types'
import type { Payload } from './schema'

export const meta: CardMeta<Payload> = {
  tool: true,
  when: 'The main card: use it for almost every answer. What to do right now, the steps after that, places to call if a source supports them, and an honest confidence note.',
  title: (p) => p.title,
}
