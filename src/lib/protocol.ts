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

// The only location that leaves the phone: no coordinates, no house number (ADR-0003).
// Held to a narrow alphabet because it goes into the system prompt and search queries.
export const zipCode = z.string().regex(/^\d{5}$/)
export const placeName = z.string().max(60).regex(/^[\p{L}\p{M}0-9 .'-]+$/u)
export const area = z.strictObject({
  zip: zipCode.optional(),
  neighbourhood: placeName.optional(),
  street: placeName.optional(),
})

// GET /api/nearby: the same rules as `area`, without the street.
export const nearbyQuery = area
  .pick({ zip: true, neighbourhood: true })
  .strict()
  .refine((query) => query.zip || query.neighbourhood)

export const nearbyItem = z.object({ title: z.string(), source: z.string(), url: z.string(), published: z.string() })
export type NearbyItem = z.infer<typeof nearbyItem>

export const chatRequest = z.object({
  messages: z.array(historyItem).max(80),
  action: turnAction.optional(),
  cached: z.boolean().optional(),
  area: area.optional(),
})

export type Area = z.infer<typeof area>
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
