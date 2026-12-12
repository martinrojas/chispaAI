// Tavily scopes and page reads (ADR-0003), and the raccoon scenario as a voice-style turn.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fixtures } from '@/cards/action/fixture'
import { topic } from '@/topic'
import { runAgent } from '../worker/agent'
import { isRedFlag } from '../worker/safety'
import { isOfficial, readPageTool, searchBody } from '../worker/search'

const create = vi.hoisted(() => vi.fn())

vi.mock('@anthropic-ai/sdk', () => ({
  default: class {
    static APIError = class extends Error {}
    beta = { messages: { create } }
  },
}))

const env = { ANTHROPIC_API_KEY: 'test-key', TAVILY_API_KEY: 'test-tavily' }
const use = (id: string, name: string, input: unknown) => ({
  stop_reason: 'tool_use',
  content: [{ type: 'tool_use', id, name, input }],
})
const fetchMock = vi.fn()

beforeEach(() => {
  create.mockReset()
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('searchBody', () => {
  it('limits the default official scope to the official sites', () => {
    const body = searchBody({ query: 'who removes a raccoon DeKalb', scope: 'official' })
    expect(body).toMatchObject({ topic: 'general', include_domains: topic.officialSites, country: 'united states' })
    expect(body).not.toHaveProperty('time_range')
  })

  it('uses the news topic and a time range for what is happening now', () => {
    const body = searchBody({ query: 'rabid raccoon DeKalb', scope: 'news', recent: 'month' })
    expect(body).toMatchObject({ topic: 'news', time_range: 'month' })
    expect(body).not.toHaveProperty('include_domains')
    expect(body).not.toHaveProperty('country')
  })

  it('leaves general searches open to any site', () => {
    expect(searchBody({ query: 'raccoon removal', scope: 'general' })).not.toHaveProperty('include_domains')
  })
})

describe('isOfficial', () => {
  it('accepts official sites and their subdomains only', () => {
    expect(isOfficial('https://dph.georgia.gov/rabies')).toBe(true)
    expect(isOfficial('https://www.dekalbcountyga.gov/animal-services')).toBe(true)
    expect(isOfficial('https://notgeorgia.gov/page')).toBe(false)
    expect(isOfficial('https://georgia.gov.example.com/page')).toBe(false)
    expect(isOfficial('not a url')).toBe(false)
  })
})

describe('read_page', () => {
  it('refuses a page that search did not return and that is not official', async () => {
    const result = await readPageTool.run({ url: 'https://trapper.example/call-us' }, env, { seenUrls: new Set() })
    expect(result).toMatch(/^Read only pages/)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('refuses links that are not web pages', async () => {
    const result = await readPageTool.run({ url: 'javascript:alert(1)' }, env, { seenUrls: new Set() })
    expect(result).toMatch(/^Read only pages/)
  })

  it('reports a failed read in words', async () => {
    fetchMock.mockResolvedValueOnce(new Response('nope', { status: 500 }))
    const result = await readPageTool.run({ url: 'https://www.dekalbcountyga.gov/x' }, env, { seenUrls: new Set() })
    expect(result).toMatch(/^Could not read that page/)
  })
})

describe('raccoon in the house (spoken, through the action card)', () => {
  const said = "There's a raccoon in my house and I don't know who to call"
  const county = 'https://www.dekalbcountyga.gov/animal-services'

  it('is not a red flag, so it goes to Claude', () => {
    expect(isRedFlag(said)).toBe(false)
  })

  it('searches official sites, reads the county page, then shows the action card', async () => {
    fetchMock
      .mockResolvedValueOnce(
        Response.json({
          results: [
            { title: 'Animal Services', url: county, content: 'Officers respond to wildlife concerns.' },
            { title: 'Raccoon removal', url: 'https://trapper.example/raccoons', content: 'Call us.' },
          ],
        }),
      )
      .mockResolvedValueOnce(Response.json({ results: [{ url: county, raw_content: 'Synthetic page: call 555-0100, 24/7.' }] }))
    create
      .mockResolvedValueOnce(use('s1', 'search_web', { query: 'raccoon inside home DeKalb County animal services' }))
      .mockResolvedValueOnce(use('r1', 'read_page', { url: county }))
      .mockResolvedValueOnce(use('c1', 'show_action', fixtures[0]))

    const events: [string, any][] = []
    await runAgent({
      env,
      history: [{ role: 'user', text: said }],
      emit: async (event, data) => void events.push([event, data]),
      signal: new AbortController().signal,
    })

    expect(events.map(([name]) => name)).toEqual(['card', 'status', 'status', 'patch', 'speak', 'done'])
    expect(events[1][1].text).toBe(topic.searching)
    expect(events[2][1].text).toBe(topic.reading)

    const [searchUrl, searchRequest] = fetchMock.mock.calls[0]
    expect(searchUrl).toBe('https://api.tavily.com/search')
    expect(JSON.parse(searchRequest.body).include_domains).toEqual(topic.officialSites)
    const [extractUrl, extractRequest] = fetchMock.mock.calls[1]
    expect(extractUrl).toBe('https://api.tavily.com/extract')
    expect(JSON.parse(extractRequest.body).urls).toEqual([county])

    const results = create.mock.calls[2][0].messages
      .flatMap((message: any) => (Array.isArray(message.content) ? message.content : []))
      .filter((block: any) => block.type === 'tool_result')
    expect(results[0].content).toContain('Animal Services (official)')
    expect(results[0].content).toContain('Raccoon removal (not official)')
    expect(results[1].content).toContain('555-0100')
    expect(create.mock.calls[0][0].tools.map((tool: { name: string }) => tool.name)).toEqual([
      'show_action',
      'show_choice',
      'search_web',
      'read_page',
    ])
  })
})
