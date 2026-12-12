import { Phone } from 'lucide-react'
import { topic } from '@/topic'
import type { CardProps } from '../types'
import { Dispatcher } from './Dispatcher'
import type { Payload } from './schema'

// Its own surface rather than CardShell: destructive colour, one button, nothing else.
export default function EmergencyCard({ payload }: CardProps<Payload>) {
  return (
    <article className="flex flex-col gap-4 rounded-md border border-outline-control bg-destructive p-4 text-destructive-foreground shadow-card">
      {/* The alert covers only what must be read at once, not the block that changes under it. */}
      <div role="alert" className="flex flex-col gap-4">
        <h2 className="font-display text-4xl leading-tight font-bold">{topic.emergencyTitle}</h2>
        <p>{payload.message}</p>
        <a
          href="tel:911"
          className="flex min-h-14 items-center justify-center gap-2 rounded-md border border-outline-control bg-card font-display text-[22px] font-bold text-foreground shadow-stamp outline-none active:translate-x-(--press-x) active:translate-y-(--press-y) active:shadow-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <Phone className="size-6" />
          {topic.emergencyCall}
        </a>
      </div>
      <Dispatcher said={payload.said} />
    </article>
  )
}
