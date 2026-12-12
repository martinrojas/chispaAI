import type { CardMeta } from '../types'
import type { Payload } from './schema'

export const meta: CardMeta<Payload> = {
  tool: false,
  when: 'One next thing the person should do now, with a short reason. Give reply actions such as Done or Ask a question.',
  title: (p) => p.title,
}
