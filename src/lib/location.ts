// Where the person is. Coordinates and the house number stay in the browser (ADR-0004).
import { z } from 'zod'
import { topic } from '../topic'
import { placeName, zipCode, type Area } from './protocol'

export type Place =
  | { kind: 'address'; house?: string; street?: string; neighbourhood?: string; zip?: string; accuracy: number }
  | { kind: 'zip'; zip: string; neighbourhood?: string }

/** Past this accuracy, in metres, an address is only approximate. */
export const ROUGH_METRES = 50
const TIMEOUT_MS = 8000
const NOMINATIM = 'https://nominatim.openstreetmap.org'

const address = z.object({
  house_number: z.string().optional(),
  road: z.string().optional(),
  suburb: z.string().optional(),
  neighbourhood: z.string().optional(),
  city: z.string().optional(),
  town: z.string().optional(),
  village: z.string().optional(),
  postcode: z.string().optional(),
})
const located = z.object({ address })

const areaName = (a: z.infer<typeof address>) => a.suburb ?? a.neighbourhood ?? a.city ?? a.town ?? a.village
// "30030-1234" and "30030;30031" both mean 30030 here.
const fiveDigits = (postcode?: string) => postcode?.match(/^\d{5}/)?.[0]

async function nominatim(path: string): Promise<unknown> {
  const response = await fetch(`${NOMINATIM}/${path}`, { signal: AbortSignal.timeout(TIMEOUT_MS) })
  if (!response.ok) throw new Error(`Geocoder failed: ${response.status}`)
  return response.json()
}

/** Call only after a tap. Rejects when the phone or the geocoder cannot say where this is. */
export async function locate(): Promise<Place> {
  const { coords } = await new Promise<GeolocationPosition>((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('No geolocation'))
    navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: TIMEOUT_MS })
  })
  const found = located.parse(
    await nominatim(`reverse?format=jsonv2&addressdetails=1&lat=${coords.latitude}&lon=${coords.longitude}`),
  ).address
  const place = {
    kind: 'address' as const,
    house: found.house_number,
    street: found.road,
    neighbourhood: areaName(found),
    zip: fiveDigits(found.postcode),
    accuracy: Math.round(coords.accuracy),
  }
  if (!place.street && !place.neighbourhood && !place.zip) throw new Error('No address here')
  return place
}

/** The ZIP alone is enough; the place name is a nicety. */
export async function lookupZip(zip: string): Promise<Place> {
  try {
    const results = z
      .array(located)
      .parse(await nominatim(`search?format=jsonv2&addressdetails=1&countrycodes=us&limit=1&postalcode=${zip}`))
    return { kind: 'zip', zip, neighbourhood: results[0] && areaName(results[0].address) }
  } catch (error) {
    console.error('ZIP lookup failed', error instanceof Error ? error.name : 'unknown')
    return { kind: 'zip', zip }
  }
}

/** What may leave the phone. A name the Worker would refuse is dropped, never sent. */
export function toArea(place: Place): Area {
  const keep = (schema: z.ZodString, value?: string) => (schema.safeParse(value).success ? value : undefined)
  return {
    zip: keep(zipCode, place.zip),
    neighbourhood: keep(placeName, place.neighbourhood),
    street: place.kind === 'address' ? keep(placeName, place.street) : undefined,
  }
}

/** One line for a person to read or say: "123 Sample St, Decatur". */
export function addressLine(place: Place): string {
  if (place.kind === 'zip') {
    return [`${topic.zipPrefix} ${place.zip}`, place.neighbourhood].filter(Boolean).join(' · ')
  }
  const street = [place.street && place.house, place.street].filter(Boolean).join(' ')
  const line = [street, place.neighbourhood].filter(Boolean).join(', ')
  return line || `${topic.zipPrefix} ${place.zip}`
}
