import { afterEach, describe, expect, it, vi } from 'vitest'
import app from '../worker/index'
import { NEARBY_DOMAINS } from '../worker/nearby'

const env = { TAVILY_API_KEY: 'test-key' }
const get = (query: string) => app.request(`/api/nearby?${query}`, {}, env)

const hit = {
  title: 'Power outage in Decatur',
  url: 'https://www.georgiapower.com/outage',
  content: 'Crews are working on outages.',
  published_date: new Date(Date.now() - 3_600_000).toUTCString(),
}
const stubTavily = (results: object[], status = 200) => {
  const fetch = vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify({ results }), { status }))
  vi.stubGlobal('fetch', fetch)
  return fetch
}

afterEach(() => vi.unstubAllGlobals())

describe('GET /api/nearby', () => {
  it('searches official news from the past day with the ZIP and neighbourhood only', async () => {
    const fetch = stubTavily([hit])
    const response = await get('zip=30030&neighbourhood=Decatur')
    expect(await response.json()).toMatchObject({ source: 'georgiapower.com', url: hit.url })
    const sent = JSON.parse(fetch.mock.calls[0][1].body as string)
    expect(sent).toMatchObject({ topic: 'news', time_range: 'day', include_domains: NEARBY_DOMAINS })
    expect(sent.query).toBe('Decatur 30030 Georgia power outage, road closed, boil water, shelter')
  })

  it.each(['', 'zip=30030&lat=33.7', 'zip=30030&street=Sample%20St', 'neighbourhood=a%0Ab'])(
    'refuses "%s" without searching',
    async (query) => {
      const fetch = stubTavily([hit])
      expect((await get(query)).status).toBe(400)
      expect(fetch).not.toHaveBeenCalled()
    },
  )

  it('returns 204 when the search fails or nothing qualifies', async () => {
    stubTavily([], 500)
    expect((await get('zip=30030')).status).toBe(204)
    stubTavily([
      { ...hit, url: 'https://example.com/outage' },
      { ...hit, published_date: new Date(Date.now() - 3 * 86_400_000).toUTCString() },
      { ...hit, published_date: null },
      { ...hit, title: 'Board meeting', content: 'Agenda attached.' },
    ])
    expect((await get('zip=30030')).status).toBe(204)
  })
})
