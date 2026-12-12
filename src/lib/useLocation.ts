import { createContext, useContext, useRef, useState } from 'react'
import { locate, lookupZip, type Place } from './location'

export type LocationState = { status: 'unset' | 'asking' | 'denied' } | { status: 'set'; place: Place }

export type LocationApi = LocationState & {
  useMyLocation: () => void
  setZip: (zip: string) => void
  /** Forget the place: Change and Start over. */
  clear: () => void
}

/** Held in memory only: nothing about location is ever stored (NG3). */
export function useLocationState(): LocationApi {
  const [state, setState] = useState<LocationState>({ status: 'unset' })
  // Bumped by every tap, so a slow answer cannot overwrite a newer choice.
  const request = useRef(0)

  return {
    ...state,
    useMyLocation() {
      const current = ++request.current
      // A refused or failed fix must not throw away a ZIP already set.
      const onFail: LocationState = state.status === 'set' ? state : { status: 'denied' }
      setState({ status: 'asking' })
      locate().then(
        (place) => current === request.current && setState({ status: 'set', place }),
        () => current === request.current && setState(onFail),
      )
    },
    setZip(zip) {
      const current = ++request.current
      setState({ status: 'set', place: { kind: 'zip', zip } })
      void lookupZip(zip).then((place) => current === request.current && setState({ status: 'set', place }))
    },
    clear() {
      request.current++
      setState({ status: 'unset' })
    },
  }
}

export const LocationContext = createContext<LocationApi | undefined>(undefined)

/** Undefined outside the app, for example on /gallery. */
export const useLocation = () => useContext(LocationContext)
