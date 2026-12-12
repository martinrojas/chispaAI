import { Phone } from 'lucide-react'
import { CopyButton } from '@/app/CopyButton'
import { Button } from '@/components/ui/button'
import { safeUrl, telUrl } from '@/lib/links'
import { topic } from '@/topic'
import { CardShell } from '../CardShell'
import type { CardProps } from '../types'
import type { Payload } from './schema'

type Place = NonNullable<Payload['places']>[number]

function PlaceRow({ place }: { place: Place }) {
  const url = safeUrl(place.url)
  return (
    <li className="flex flex-col gap-1 rounded-md border border-border p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          {url ? (
            <a className="font-bold text-link underline underline-offset-4" href={url} target="_blank" rel="noreferrer">
              {place.name}
            </a>
          ) : (
            <p className="font-bold">{place.name}</p>
          )}
          {place.hours && <p className="text-base">{place.hours}</p>}
        </div>
        {place.phone && (
          <Button size="sm" onClick={() => (window.location.href = telUrl(place.phone!))}>
            <Phone />
            {topic.callLabel}
          </Button>
        )}
      </div>
      {place.note && <p className="text-base">{place.note}</p>}
      {place.coverage && (
        <p className="meta">{place.coverage === 'likely_covered' ? topic.likelyCovered : topic.coverageUnknown}</p>
      )}
    </li>
  )
}

export default function ActionCard({ payload, onAction }: CardProps<Payload>) {
  return (
    <CardShell {...payload} onAction={onAction}>
      <p className="meta !font-bold !text-accent-text">{topic.doNowLabel}</p>
      <h2 className="font-display text-[30px] leading-tight font-bold">{payload.do_now}</h2>
      <p className="meta">{payload.title}</p>
      <ol className="flex flex-col gap-2">
        {payload.steps.map((step, i) => (
          <li key={i} className="flex gap-3">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-accent font-mono text-sm text-accent-foreground">
              {i + 1}
            </span>
            <span className="min-w-0">
              {step.label}
              {step.detail && <span className="block text-base text-muted-foreground">{step.detail}</span>}
            </span>
          </li>
        ))}
      </ol>
      {payload.places && payload.places.length > 0 && (
        <ul className="flex flex-col gap-2">
          {payload.places.map((place, i) => (
            <PlaceRow key={i} place={place} />
          ))}
        </ul>
      )}
      <p className="rounded-md bg-muted p-3 text-base italic">{payload.confidence_note}</p>
      {payload.draft_message && (
        <details className="rounded-md border border-input p-3">
          <summary className="cursor-pointer font-display font-bold outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {payload.draft_message.label}
          </summary>
          <p className="py-2 text-base whitespace-pre-wrap">{payload.draft_message.text}</p>
          <CopyButton label={topic.copyLabel} value={payload.draft_message.text} />
        </details>
      )}
    </CardShell>
  )
}
