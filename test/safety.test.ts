import { beforeEach, describe, expect, it, vi } from 'vitest'
import { runAgent } from '../worker/agent'
import app from '../worker/index'
import { isRedFlag } from '../worker/safety'

vi.mock('../worker/agent', () => ({
  runAgent: vi.fn(async ({ emit }) => emit('done', {})),
}))

const ask = async (body: object) => {
  const response = await app.request(
    '/api/chat',
    { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) },
    {},
  )
  return response.text()
}

describe('safety gate', () => {
  beforeEach(() => vi.clearAllMocks())

  it.each([
    'he is not breathing',
    'I have chest pain',
    'she is unconscious',
    'there is a gas smell',
    'the shed is on fire',
    'severe bleeding from his arm',
    'the bone sticking out',
    'I think it is a stroke',
    'He isn’t breathing',
  ])('flags %s', (text) => expect(isRedFlag(text)).toBe(true))

  it.each(['Power is out after the storm', 'Someone got hurt', 'I got fired', 'A medical bill arrived'])(
    'leaves %s alone',
    (text) => expect(isRedFlag(text)).toBe(false),
  )

  it('answers with the emergency card and never calls the agent', async () => {
    const out = await ask({ messages: [{ role: 'user', text: 'he is not breathing' }] })
    expect(out).toContain('"type":"emergency"')
    expect(out).toContain('event: speak')
    expect(out).toContain('Call 911 now')
    expect(out).toContain('"said":"he is not breathing"')
    expect(out).toContain('event: done')
    expect(runAgent).not.toHaveBeenCalled()
  })

  it('checks a tapped button too', async () => {
    await ask({ messages: [], action: { cardId: 'a', actionId: 'y', label: 'Yes, chest pain' } })
    expect(runAgent).not.toHaveBeenCalled()
  })

  it('still gates in cached mode, and cached turns skip the agent', async () => {
    const flagged = await ask({ messages: [{ role: 'user', text: 'chest pain' }], cached: true })
    expect(flagged).toContain('"type":"emergency"')
    const cached = await ask({ messages: [{ role: 'user', text: 'Power is out' }], cached: true })
    expect(cached).toContain('Power out after the storm')
    expect(runAgent).not.toHaveBeenCalled()
  })

  it('passes ordinary questions to the agent', async () => {
    await ask({ messages: [{ role: 'user', text: 'Someone got hurt' }] })
    expect(runAgent).toHaveBeenCalledOnce()
  })
})
