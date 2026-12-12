// The loop against a stubbed Messages API; the live call needs a key.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fixtures } from '@/cards/action/fixture'
import { runAgent } from '../worker/agent'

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

async function turn() {
  const events: [string, any][] = []
  await runAgent({
    env: { ANTHROPIC_API_KEY: 'test-key' },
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
})
