import { MapPin } from 'lucide-react'
import { useState } from 'react'
import { CopyButton } from '@/app/CopyButton'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { addressLine, ROUGH_METRES } from '@/lib/location'
import { useLocation } from '@/lib/useLocation'
import { topic } from '@/topic'
import { textFor911 } from './text'

/**
 * The words to say to the dispatcher. It sits under the Call button and never delays it (K2).
 * Everything typed here stays in the browser.
 */
export function Dispatcher({ said }: { said?: string }) {
  const location = useLocation()
  const [elsewhere, setElsewhere] = useState(false)
  const [typed, setTyped] = useState('')
  const [details, setDetails] = useState('')
  if (!location) return null

  // A ZIP is an area, not somewhere to send help, so only a phone address counts.
  const found = location.status === 'set' && location.place.kind === 'address' ? location.place : undefined
  // Without a house number the pin may be doors away (K3: never present a guess as exact).
  const rough = !!found && (found.accuracy > ROUGH_METRES || !found.street || !found.house)
  const useTyped = !found || elsewhere
  const where = useTyped
    ? typed.trim()
    : rough
      ? `${topic.locationNear} ${addressLine(found)}`
      : addressLine(found)

  return (
    <section
      aria-label={topic.locationLabel}
      className="flex flex-col gap-3 rounded-md border border-outline-control bg-card p-3 text-foreground"
    >
      <h3 className="meta">{topic.locationLabel}</h3>

      {location.status === 'asking' && <p className="meta shimmer">{topic.locationFinding}</p>}
      {(location.status === 'unset' || (location.status === 'set' && !found)) && (
        <div className="flex flex-col gap-1">
          <Button variant="secondary" onClick={location.useMyLocation}>
            <MapPin />
            {topic.locationAsk}
          </Button>
          <p className="meta text-center">{topic.locationWhy}</p>
        </div>
      )}

      {where && (
        <p className="font-display text-2xl leading-tight font-bold break-words" aria-live="polite">
          {elsewhere ? `${topic.locationEmergencyAt} ${where}` : where}
          {details.trim() && <span className="block text-xl">{details.trim()}</span>}
        </p>
      )}
      {found && !elsewhere && (
        <p className="meta">
          {topic.locationWithin.replace('{n}', String(found.accuracy))}
          {rough && ` · ${topic.locationNudge}`}
        </p>
      )}

      {found && (
        <div className="flex flex-col gap-2">
          <p>{topic.locationWhere}</p>
          <div className="flex gap-2">
            <Button variant={elsewhere ? 'secondary' : 'default'} aria-pressed={!elsewhere} onClick={() => setElsewhere(false)}>
              {topic.locationYes}
            </Button>
            <Button variant={elsewhere ? 'default' : 'secondary'} aria-pressed={elsewhere} onClick={() => setElsewhere(true)}>
              {topic.locationElsewhere}
            </Button>
          </div>
        </div>
      )}

      {(elsewhere || (!found && location.status !== 'unset')) && (
        <Input
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          placeholder={topic.locationManual}
          aria-label={topic.locationManual}
          maxLength={120}
        />
      )}
      {location.status !== 'unset' && (
        <Input
          value={details}
          onChange={(event) => setDetails(event.target.value)}
          placeholder={topic.locationDetails}
          aria-label={topic.locationDetails}
          maxLength={60}
        />
      )}
      {where && <CopyButton variant="secondary" label={topic.locationCopy} value={textFor911(where, details, said)} />}
    </section>
  )
}
