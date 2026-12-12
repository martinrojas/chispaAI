import { z } from 'zod'
import { topic } from '../src/topic'
import type { Env } from './env'
import type { ExtraTool } from './tools'

const SEARCH_TIMEOUT_MS = 10_000
const SNIPPET_CHARS = 700

const input = z.object({
  query: z.string().min(1).max(400).describe('A web search query. Name the place when the answer depends on it.'),
})

const tavilyResponse = z.object({
  results: z.array(z.object({ title: z.string(), url: z.string(), content: z.string() })),
})

const FAILED =
  'Search failed. Give only safe, general guidance, leave out places, phone numbers, hours and prices, and say in confidence_note that search did not work.'

/** Tavily web search. Returns text for Claude; a failure is reported in words, never thrown. */
async function run(raw: unknown, env: Env): Promise<string> {
  const parsed = input.safeParse(raw)
  if (!parsed.success) return z.prettifyError(parsed.error)
  try {
    const response = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${env.TAVILY_API_KEY}` },
      body: JSON.stringify({ query: parsed.data.query, search_depth: 'basic', max_results: 5 }),
      signal: AbortSignal.timeout(SEARCH_TIMEOUT_MS),
    })
    if (!response.ok) {
      console.error('Tavily search failed', response.status)
      return FAILED
    }
    const { results } = tavilyResponse.parse(await response.json())
    if (results.length === 0) return 'No results. Try one different query, or answer with general guidance only.'
    return results
      .map((result, index) => `${index + 1}. ${result.title}\n${result.url}\n${result.content.slice(0, SNIPPET_CHARS)}`)
      .join('\n\n')
  } catch (error) {
    // Log the kind only; the query holds what the person typed.
    console.error('Tavily search failed', error instanceof Error ? error.name : 'unknown')
    return FAILED
  }
}

export const searchTool: ExtraTool = {
  definition: {
    name: 'search_web',
    description:
      'Search the web for current facts: places, phone numbers, hours, rules, prices, official guidance. Returns page titles, URLs and excerpts.',
    input_schema: z.toJSONSchema(input) as ExtraTool['definition']['input_schema'],
  },
  status: topic.searching,
  run,
}
