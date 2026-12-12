// "Happening now": one official item from the past day. Only ZIP and neighbourhood are searched.
import { z } from 'zod'
import type { NearbyItem } from '../src/lib/protocol'
import type { Env } from './env'

/** A proposal: the PRD leaves the list and its owner open (PRODUCT.md Q9). */
export const NEARBY_DOMAINS = [
  'georgiapower.com',
  'dekalbcountyga.gov',
  'decaturga.com',
  'atlantaga.gov',
  'fultoncountyga.gov',
  'gema.georgia.gov',
  'weather.gov',
]

const EVENT_WORDS = 'power outage, road closed, boil water, shelter'
// The news filter alone returns meeting notices; an item must name an event.
const EVENT = /\b(outages?|without power|road clos|lane clos|boil[- ]water|shelters?|warming cent|flood|storm)/i
const DAY_MS = 24 * 60 * 60 * 1000

const tavilyResponse = z.object({
  results: z.array(
    z.object({ title: z.string(), url: z.string(), content: z.string(), published_date: z.string().nullish() }),
  ),
})

const official = (host: string) => NEARBY_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`))

/** Throws when the search fails; returns undefined when nothing qualifies. */
export async function findNearby(
  env: Env,
  { zip, neighbourhood }: { zip?: string; neighbourhood?: string },
): Promise<NearbyItem | undefined> {
  const response = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${env.TAVILY_API_KEY}` },
    body: JSON.stringify({
      query: [neighbourhood, zip, 'Georgia', EVENT_WORDS].filter(Boolean).join(' '),
      topic: 'news',
      time_range: 'day',
      filter_by_published_date: true,
      include_domains: NEARBY_DOMAINS,
      search_depth: 'basic',
      max_results: 5,
    }),
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) throw new Error(`Tavily search failed: ${response.status}`)

  for (const result of tavilyResponse.parse(await response.json()).results) {
    const host = URL.canParse(result.url) ? new URL(result.url).hostname.replace(/^www\./, '') : undefined
    const published = Date.parse(result.published_date ?? '')
    if (!host || !official(host) || !(Date.now() - published < DAY_MS)) continue
    if (!EVENT.test(`${result.title} ${result.content}`)) continue
    return { title: result.title, source: host, url: result.url, published: new Date(published).toISOString() }
  }
}
