import { useEffect, useState } from 'react'
import { safeUrl } from '@/lib/links'
import { toArea } from '@/lib/location'
import { nearbyItem, type NearbyItem } from '@/lib/protocol'
import { useLocation } from '@/lib/useLocation'
import { topic } from '@/topic'

function ago(published: string): string {
  const minutes = Math.max(1, Math.round((Date.now() - Date.parse(published)) / 60_000))
  return minutes < 60
    ? topic.minutesAgo.replace('{n}', String(minutes))
    : topic.hoursAgo.replace('{n}', String(Math.round(minutes / 60)))
}

/** One official item near the set area. No area, nothing found or a failure: no row at all. */
export function HappeningNow({ onPick }: { onPick: (title: string) => void }) {
  const location = useLocation()
  const area = location?.status === 'set' ? toArea(location.place) : undefined
  const query = new URLSearchParams(
    Object.entries({ zip: area?.zip, neighbourhood: area?.neighbourhood }).filter(
      (entry): entry is [string, string] => !!entry[1],
    ),
  ).toString()
  const [loaded, setLoaded] = useState<{ query: string; item?: NearbyItem }>()

  useEffect(() => {
    if (!query) return
    const controller = new AbortController()
    // A short wait: a typed ZIP gets its place name a moment later, and one search is enough.
    const timer = setTimeout(() => {
      fetch(`/api/nearby?${query}`, { signal: controller.signal })
        .then(async (response) => {
          const item = response.status === 200 ? nearbyItem.parse(await response.json()) : undefined
          setLoaded({ query, item })
        })
        .catch(() => {
          if (!controller.signal.aborted) setLoaded({ query })
        })
    }, 800)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query])

  if (!query) return null
  if (loaded?.query !== query) return <div aria-hidden className="shimmer h-20 rounded-md bg-muted" />
  const { item } = loaded
  if (!item) return null
  const url = safeUrl(item.url)

  return (
    <div aria-live="polite" className="flex flex-col rounded-md border border-accent-text bg-card shadow-card">
      <button
        type="button"
        onClick={() => onPick(item.title)}
        className="min-h-11 rounded-md px-3 pt-3 pb-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="meta block text-accent-text">
          {topic.happeningNow} · {ago(item.published)}
        </span>
        <span className="block font-bold break-words">{item.title}</span>
      </button>
      {url && (
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="flex min-h-11 items-center rounded-md px-3 text-base text-link underline outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {item.source}
        </a>
      )}
    </div>
  )
}
