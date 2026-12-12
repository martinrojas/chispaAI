import type { CardMeta } from '../types'
import type { Payload } from './schema'

export const meta: CardMeta<Payload> = {
  tool: true,
  when: 'You need one answer before you can give the right step: a question with 2 to 4 options, each a reply action.',
  title: (p) => p.question,
}
