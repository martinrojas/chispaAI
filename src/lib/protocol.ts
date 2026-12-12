// Shapes shared by the browser and the Worker (PRD section 8).
import { z } from 'zod'

const text = z.string().max(2000)

export const turnAction = z.object({ cardId: text, actionId: text, label: text })

export const shownCard = z.object({ id: text, type: z.string().max(40), payload: z.unknown() })

export const historyItem = z.union([
  z.object({ role: z.literal('user'), text }),
  z.object({ role: z.literal('user'), action: turnAction }),
  z.object({ role: z.literal('assistant'), card: shownCard }),
])

export const chatRequest = z.object({
  messages: z.array(historyItem).max(80),
  action: turnAction.optional(),
  cached: z.boolean().optional(),
})

export type TurnAction = z.infer<typeof turnAction>
export type ShownCard = z.infer<typeof shownCard>
export type HistoryItem = z.infer<typeof historyItem>
export type ChatRequest = z.infer<typeof chatRequest>

export type ChatEvents = {
  status: { text: string }
  card: ShownCard
  patch: ShownCard
  speak: { text: string }
  done: Record<string, never>
  error: { message: string }
}

export type Emit = <E extends keyof ChatEvents>(event: E, data: ChatEvents[E]) => Promise<void>
