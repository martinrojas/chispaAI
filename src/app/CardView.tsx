import type { Action } from '@/cards/common'
import { registry } from '@/cards/registry'
import type { ShownCard } from '@/lib/protocol'

export function CardView({
  card,
  onAction,
  onRetry,
}: {
  card: ShownCard
  onAction: (action: Action) => void
  onRetry: () => void
}) {
  const entry = registry[card.type]
  if (!entry) return null
  return <entry.Card payload={card.payload} onAction={onAction} onRetry={onRetry} />
}
