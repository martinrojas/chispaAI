import { MapPin } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { addressLine, ROUGH_METRES, type Place } from '@/lib/location'
import { useLocation } from '@/lib/useLocation'
import { topic } from '@/topic'
import { ZipForm } from './ZipForm'

function lines(place: Place): [string, string] {
  if (place.kind === 'zip') return [addressLine(place), topic.locationAreaOnly]
  const rough = place.accuracy > ROUGH_METRES
  return [
    rough ? `${topic.locationApprox} ${addressLine(place)}` : addressLine(place),
    topic.locationFromPhone.replace('{n}', String(place.accuracy)),
  ]
}

/** Where answers will be local to. The phone is asked only when a button here is tapped. */
export function LocationChip() {
  const location = useLocation()
  const [typing, setTyping] = useState(false)
  if (!location) return null

  if (location.status === 'set') {
    const [title, detail] = lines(location.place)
    return (
      <div className="flex w-full items-center gap-3 rounded-md border border-outline bg-accent p-3 text-left text-accent-foreground">
        <MapPin className="size-5 shrink-0" aria-hidden />
        <p className="min-w-0 flex-1 break-words" aria-live="polite">
          <span className="block font-bold">{title}</span>
          <span className="block text-base">{detail}</span>
        </p>
        <Button
          variant="secondary"
          onClick={() => {
            setTyping(false)
            location.clear()
          }}
        >
          {topic.change}
        </Button>
      </div>
    )
  }

  const showZip = typing || location.status === 'denied'
  return (
    <div className="flex w-full flex-col items-center gap-2">
      {showZip ? (
        <ZipForm onZip={location.setZip} />
      ) : (
        <div className="flex w-full flex-wrap justify-center gap-2">
          <Button variant="secondary" disabled={location.status === 'asking'} onClick={location.useMyLocation}>
            <MapPin />
            {location.status === 'asking' ? topic.locationFinding : topic.useLocation}
          </Button>
          <Button variant="secondary" onClick={() => setTyping(true)}>
            {topic.enterZip}
          </Button>
        </div>
      )}
      <p className="meta" aria-live="polite">
        {topic.locationWhy}
      </p>
    </div>
  )
}
