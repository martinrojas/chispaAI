import { fixtures } from '../src/cards/action/fixture'
import type { Emit, HistoryItem } from '../src/lib/protocol'
import { topic } from '../src/topic'

/** The demo fallback (?cached=1): the action fixtures in order, outage then urgent care. */
export async function cachedTurn(history: HistoryItem[], emit: Emit) {
  const shown = history.filter((item) => item.role === 'assistant' && item.card.type === 'action').length
  const payload = fixtures[Math.min(shown, fixtures.length - 1)]
  const id = crypto.randomUUID()
  await emit('card', { id, type: 'status', payload: { text: topic.thinking } })
  await new Promise((resolve) => setTimeout(resolve, 700))
  await emit('patch', { id, type: 'action', payload })
  if (payload.speak) await emit('speak', { text: payload.speak })
  await emit('done', {})
}
