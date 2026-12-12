import { fixtures } from '../src/cards/plan/fixture'
import type { Emit } from '../src/lib/protocol'

export const asksForPlan = (text: string) => /^\s*show (me )?my (insurance )?plan\b/i.test(text)

/** Read-only sample until plan upload and extraction replace the fixture. */
export async function planTurn(emit: Emit) {
  await emit('card', { id: crypto.randomUUID(), type: 'plan', payload: fixtures[0] })
  await emit('done', {})
}
