import { z } from 'zod'
import { safeUrl } from '../src/lib/links'
import { topic } from '../src/topic'
import type { Env } from './env'
import type { ExtraTool, TurnContext } from './tools'

const SEARCH_TIMEOUT_MS = 10_000
const SNIPPET_CHARS = 700
const PAGE_CHARS = 6000

// Scopes and site list: see ADR-0003 (proposed).
const scopes = ['official', 'news', 'general'] as const

const searchInput = z.object({
  query: z.string().min(1).max(400).describe('A web search query. Name the place when the answer depends on it.'),
  scope: z
    .enum(scopes)
    .default('official')
    .describe(
      'official: only government, utility and weather sites; use it for who handles something, phone numbers, hours and rules. ' +
        'news: recent local news; use it for what is happening now. general: any site, only when official finds nothing.',
    ),
  recent: z
    .enum(['day', 'week', 'month', 'year'])
    .optional()
    .describe('Only pages published in this period. Use day or week for outages, closures, alerts and cases.'),
})

const pageInput = z.object({
  url: z.string().max(2000).describe('A URL that search_web returned in this turn, or a page on an official site.'),
})

const searchResponse = z.object({
  results: z.array(z.object({ title: z.string(), url: z.string(), content: z.string() })),
})

const extractResponse = z.object({
  results: z.array(z.object({ url: z.string(), raw_content: z.string().nullish() })),
})

const SEARCH_FAILED =
  'Search failed. Give only safe, general guidance, leave out places, phone numbers, hours and prices, and say in confidence_note that search did not work.'
const READ_FAILED = 'Could not read that page. Use only what the search results said, and say what to confirm by phone.'

/** True when the URL's host is an official site or a subdomain of one. */
export function isOfficial(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase()
    return topic.officialSites.some((site) => host === site || host.endsWith(`.${site}`))
  } catch {
    return false
  }
}

/** The Tavily search request for one tool call. Exported for tests. */
export function searchBody({ query, scope, recent }: z.infer<typeof searchInput>) {
  return {
    query,
    search_depth: 'basic',
    max_results: 5,
    topic: scope === 'news' ? 'news' : 'general',
    ...(scope === 'official' && { include_domains: topic.officialSites }),
    // Tavily boosts a country only for the general topic.
    ...(scope !== 'news' && { country: 'united states' }),
    ...(recent && { time_range: recent }),
  }
}

async function tavily(path: 'search' | 'extract', body: object, env: Env): Promise<Response> {
  return fetch(`https://api.tavily.com/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${env.TAVILY_API_KEY}` },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(SEARCH_TIMEOUT_MS),
  })
}

/** Tavily web search. Returns text for Claude; a failure is reported in words, never thrown. */
async function search(raw: unknown, env: Env, turn: TurnContext): Promise<string> {
  const parsed = searchInput.safeParse(raw)
  if (!parsed.success) return z.prettifyError(parsed.error)
  try {
    const response = await tavily('search', searchBody(parsed.data), env)
    if (!response.ok) {
      console.error('Tavily search failed', response.status)
      return SEARCH_FAILED
    }
    const { results } = searchResponse.parse(await response.json())
    if (results.length === 0) {
      return parsed.data.scope === 'official'
        ? 'No official results. Try one different query, or scope "general" and say the source is not official.'
        : 'No results. Try one different query, or answer with general guidance only.'
    }
    for (const result of results) turn.seenUrls.add(result.url)
    return results
      .map((result, index) => {
        const label = isOfficial(result.url) ? 'official' : 'not official'
        return `${index + 1}. ${result.title} (${label})\n${result.url}\n${result.content.slice(0, SNIPPET_CHARS)}`
      })
      .join('\n\n')
  } catch (error) {
    // Log the kind only; the query holds what the person typed.
    console.error('Tavily search failed', error instanceof Error ? error.name : 'unknown')
    return SEARCH_FAILED
  }
}

/** Tavily Extract on one page, so a phone number or hours come from the page itself. */
async function readPage(raw: unknown, env: Env, turn: TurnContext): Promise<string> {
  const parsed = pageInput.safeParse(raw)
  if (!parsed.success) return z.prettifyError(parsed.error)
  const url = safeUrl(parsed.data.url)
  if (!url || (!turn.seenUrls.has(url) && !isOfficial(url))) {
    return 'Read only pages search_web returned in this turn, or pages on an official site.'
  }
  try {
    const response = await tavily('extract', { urls: [url], extract_depth: 'basic' }, env)
    if (!response.ok) {
      console.error('Tavily extract failed', response.status)
      return READ_FAILED
    }
    const page = extractResponse.parse(await response.json()).results.find((result) => result.raw_content)
    if (!page?.raw_content) return READ_FAILED
    turn.seenUrls.add(url)
    return `${url}\n${page.raw_content.slice(0, PAGE_CHARS)}`
  } catch (error) {
    console.error('Tavily extract failed', error instanceof Error ? error.name : 'unknown')
    return READ_FAILED
  }
}

export const searchTool: ExtraTool = {
  definition: {
    name: 'search_web',
    description:
      'Search the web for current facts: who handles a problem, phone numbers, hours, rules, prices, alerts, official guidance. Returns page titles, URLs, whether each is official, and excerpts.',
    input_schema: z.toJSONSchema(searchInput, { io: 'input' }) as ExtraTool['definition']['input_schema'],
  },
  status: topic.searching,
  run: search,
}

export const readPageTool: ExtraTool = {
  definition: {
    name: 'read_page',
    description:
      'Read one page in full, to confirm a phone number, hours or who to call before you put it on a card. Only for URLs search_web returned in this turn or official sites.',
    input_schema: z.toJSONSchema(pageInput) as ExtraTool['definition']['input_schema'],
  },
  status: topic.reading,
  run: readPage,
}
