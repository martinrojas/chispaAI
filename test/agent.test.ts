// The loop against a stubbed Messages API; the live call needs a key.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fixtures } from '@/cards/action/fixture'
import { runAgent } from '../worker/agent'
import type { Env } from '../worker/env'

const create = vi.hoisted(() => vi.fn())

vi.mock('@anthropic-ai/sdk', () => ({
  default: class {
    static APIError = class extends Error {}
    beta = { messages: { create } }
  },
}))

const show = (input: unknown) => ({
  stop_reason: 'tool_use',
  content: [{ type: 'tool_use', id: 't1', name: 'show_action', input }],
})

async function turn(env: Env = { ANTHROPIC_API_KEY: 'test-key' }) {
  const events: [string, any][] = []
  await runAgent({
    env,
    history: [{ role: 'user', text: 'Power is out' }],
    emit: async (event, data) => void events.push([event, data]),
    signal: new AbortController().signal,
  })
  return events
}

describe('runAgent', () => {
  beforeEach(() => {
    create.mockReset()
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('patches the placeholder with a valid card', async () => {
    create.mockResolvedValueOnce(show(fixtures[0]))
    const events = await turn()
    expect(events.map(([name]) => name)).toEqual(['card', 'patch', 'speak', 'done'])
    expect(events[1][1]).toMatchObject({ id: events[0][1].id, type: 'action' })
    const [request] = create.mock.calls[0]
    expect(request.model).toBe('claude-opus-5-5')
    expect(request.output_config).toEqual({ effort: 'low' })
    expect(request.tools.map((tool: { name: string }) => tool.name)).toContain('show_action')
    expect(request.tools.map((tool: { name: string }) => tool.name)).not.toContain('show_emergency')
    expect(request.tools.map((tool: { name: string }) => tool.name)).toEqual(['show_action', 'show_choice'])
  })

  it('returns a validation error to Claude once, then accepts the fix', async () => {
    create.mockResolvedValueOnce(show({ title: 'x' })).mockResolvedValueOnce(show(fixtures[0]))
    const events = await turn()
    expect(events[1][1].type).toBe('action')
    expect(create.mock.calls[1][0].messages).toContainEqual({
      role: 'user',
      content: [expect.objectContaining({ type: 'tool_result', tool_use_id: 't1', is_error: true })],
    })
  })

  it('ends in the error card after a second invalid input', async () => {
    create.mockResolvedValue(show({}))
    const events = await turn()
    expect(events.map(([name]) => name)).toEqual(['card', 'patch', 'error', 'done'])
    expect(events[1][1].type).toBe('error')
    expect(create).toHaveBeenCalledTimes(2)
  })

  it('ends in the error card when the API fails', async () => {
    create.mockRejectedValue(new Error('down'))
    expect((await turn())[1][1].type).toBe('error')
  })

  describe('with a Tavily key', () => {
    const env = { ANTHROPIC_API_KEY: 'test-key', TAVILY_API_KEY: 'test-tavily' }
    const search = {
      stop_reason: 'tool_use',
      content: [{ type: 'tool_use', id: 's1', name: 'search_web', input: { query: 'report outage Decatur Georgia' } }],
    }
    const fetchMock = vi.fn()
    // The loop keeps appending to the same array, so find the result instead of indexing.
    const toolResult = () =>
      create.mock.calls[1][0].messages.flatMap((message: any) => message.content).find((block: any) => block.type === 'tool_result')
    beforeEach(() => {
      fetchMock.mockReset()
      vi.stubGlobal('fetch', fetchMock)
    })

    it('offers search_web, runs the search and hands the results to Claude', async () => {
      fetchMock.mockResolvedValueOnce(
        Response.json({ results: [{ title: 'Outage map', url: 'https://power.example/outages', content: 'Report it here.' }] }),
      )
      create.mockResolvedValueOnce(search).mockResolvedValueOnce(show(fixtures[0]))
      const events = await turn(env)
      expect(events.map(([name]) => name)).toEqual(['card', 'status', 'patch', 'speak', 'done'])
      expect(create.mock.calls[0][0].tools.map((tool: { name: string }) => tool.name)).toContain('search_web')
      const [url, request] = fetchMock.mock.calls[0]
      expect(url).toBe('https://api.tavily.com/search')
      expect(request.headers.authorization).toBe('Bearer test-tavily')
      expect(JSON.parse(request.body).query).toBe('report outage Decatur Georgia')
      const result = toolResult()
      expect(result).toMatchObject({ type: 'tool_result', tool_use_id: 's1', is_error: false })
      expect(result.content).toContain('https://power.example/outages')
    })

    it('tells Claude in words when the search fails, and still shows a card', async () => {
      fetchMock.mockResolvedValueOnce(new Response('nope', { status: 500 }))
      create.mockResolvedValueOnce(search).mockResolvedValueOnce(show(fixtures[0]))
      const events = await turn(env)
      expect(events.at(-3)?.[1].type).toBe('action')
      expect(toolResult().content).toMatch(/^Search failed/)
    })
  })
})
