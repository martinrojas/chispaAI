import { motion } from 'motion/react'
import { useEffect, useRef } from 'react'
import type { Action } from '@/cards/common'
import { registry } from '@/cards/registry'
import type { ShownCard } from '@/lib/protocol'
import { CardView } from './CardView'

const transition = { duration: 0.3, ease: 'easeOut' } as const

/** Newest card large on top; older ones collapse to one line and slide down. */
export function CardStack({
  cards,
  onAction,
  onRetry,
}: {
  cards: ShownCard[]
  onAction: (cardId: string, action: Action) => void
  onRetry: () => void
}) {
  const scroller = useRef<HTMLElement>(null)
  const newest = cards[0]?.id
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 })
  }, [newest])

  return (
    <motion.main ref={scroller} layoutScroll className="min-h-0 flex-1 overflow-y-auto p-4" aria-live="polite">
      <div className="flex flex-col gap-3">
        {cards.map((card, i) => (
          // The placeholder and the real card share an id, so layout animates one into the other.
          <motion.div
            key={card.id}
            layout
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={transition}
          >
            <motion.div
              key={i === 0 ? card.type : 'collapsed'}
              layout="position"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={transition}
            >
              {i === 0 ? (
                <CardView card={card} onAction={(action) => onAction(card.id, action)} onRetry={onRetry} />
              ) : (
                <p className="truncate rounded-md border border-outline bg-muted px-4 py-2 shadow-card">
                  {registry[card.type]?.meta.title(card.payload as never)}
                </p>
              )}
            </motion.div>
          </motion.div>
        ))}
      </div>
    </motion.main>
  )
}
