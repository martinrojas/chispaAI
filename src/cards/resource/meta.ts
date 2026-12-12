import type { CardMeta } from '../types'
import type { Payload } from './schema'

export const meta: CardMeta<Payload> = {
  tool: false,
  when: 'A specific place or service to contact, with call, directions or link actions. Never invent a phone number, address or hours.',
  title: (p) => p.name,
}
