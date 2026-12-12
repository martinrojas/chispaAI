// The per-visitor rate limit (ADR-0005) against stubbed paid calls and a fake limiter.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import app from '../worker/index'
import { emergencyLine } from '../worker/safety'

const mocks = vi.hoisted(() => ({
  runAgent: vi.fn(),
  speak: vi.fn(),
  transcribe: vi.fn(),
  findNearby: vi.fn(),
}))

vi.mock('../worker/agent', () => ({ runAgent: mocks.runAgent }))
vi.mock('../worker/speech', () => ({ speak: mocks.speak, transcribe: mocks.transcribe }))
vi.mock('../worker/nearby', () => ({ findNearby: mocks.findNearby }))

const IP = '203.0.113.7'
const limiter = (success: boolean) => ({ limit: vi.fn(async (_options: { key: string }) => ({ success })) })
const keys = { ANTHROPIC_API_KEY: 'test-key', ELEVEN_API_KEY: 'test-key', TAVILY_API_KEY: 'test-key' }

const post = (path: string, body: unknown, env: object, ip: string | undefined = IP) =>
  app.request(
    path,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(ip && { 'cf-connecting-ip': ip }) },
      body: JSON.stringify(body),
    },
    env,
  )
const chat = (body: object, env: object, ip?: string) => post('/api/chat', body, env, ip)
const said = (text: string) => ({ messages: [{ role: 'user', text }] })

/** An in-memory stand-in for the Workers cache, which vitest does not have. */
function stubCache() {
  const store = new Map<string, Response>()
  vi.stubGlobal('caches', {
    default: {
      match: async (key: string) => store.get(key)?.clone(),
      put: async (key: string, response: Response) => void store.set(key, response),
    },
  })
  return store
}

beforeEach(() => {
  for (const mock of Object.values(mocks)) mock.mockReset()
  mocks.speak.mockImplementation(async () => new Response('audio'))
  mocks.transcribe.mockImplementation(async () => Response.json({ text: 'hello' }))
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => vi.unstubAllGlobals())

describe('chat limit', () => {
  it('over the chat limit, a normal turn gets 429 and never reaches Claude', async () => {
    const response = await chat(said('Power is out'), { ...keys, CHAT_LIMIT: limiter(false) })
    expect(response.status).toBe(429)
    expect(await response.json()).toEqual({ error: 'Too many requests' })
    expect(mocks.runAgent).not.toHaveBeenCalled()
  })

  it('over the chat limit, a red-flag turn still gets the emergency card', async () => {
    const CHAT_LIMIT = limiter(false)
    const response = await chat(said('he is not breathing'), { ...keys, CHAT_LIMIT })
    expect(response.status).toBe(200)
    expect(await response.text()).toContain('"type":"emergency"')
    expect(CHAT_LIMIT.limit).not.toHaveBeenCalled()
  })

  it('a red-flag choice label over the limit still gets the emergency card', async () => {
    const CHAT_LIMIT = limiter(false)
    const action = { cardId: 'c1', actionId: 'a1', label: 'She passed out' }
    const response = await chat({ messages: [], action }, { ...keys, CHAT_LIMIT })
    expect(response.status).toBe(200)
    expect(await response.text()).toContain('"type":"emergency"')
    expect(CHAT_LIMIT.limit).not.toHaveBeenCalled()
  })

  it('cached and plan turns are not limited', async () => {
    const CHAT_LIMIT = limiter(false)
    const cached = await chat({ ...said('Power is out'), cached: true }, { ...keys, CHAT_LIMIT })
    expect(cached.status).toBe(200)
    await cached.text()
    const plan = await chat(said('show me my plan'), { ...keys, CHAT_LIMIT })
    expect(plan.status).toBe(200)
    await plan.text()
    expect(CHAT_LIMIT.limit).not.toHaveBeenCalled()
    expect(mocks.runAgent).not.toHaveBeenCalled()
  })

  it('without a visitor IP nothing is limited', async () => {
    const CHAT_LIMIT = limiter(false)
    const response = await chat(said('Power is out'), { ...keys, CHAT_LIMIT }, '')
    await response.text()
    expect(response.status).toBe(200)
    expect(CHAT_LIMIT.limit).not.toHaveBeenCalled()
    expect(mocks.runAgent).toHaveBeenCalled()
  })

  it('a limiter error lets the request through', async () => {
    const CHAT_LIMIT = { limit: vi.fn(async () => Promise.reject(new Error('down'))) }
    const response = await chat(said('Power is out'), { ...keys, CHAT_LIMIT })
    await response.text()
    expect(response.status).toBe(200)
    expect(mocks.runAgent).toHaveBeenCalled()
  })

  it('the limiter is keyed by the visitor IP', async () => {
    const CHAT_LIMIT = limiter(true)
    const response = await chat(said('Power is out'), { ...keys, CHAT_LIMIT })
    await response.text()
    expect(CHAT_LIMIT.limit).toHaveBeenCalledWith({ key: IP })
    expect(mocks.runAgent).toHaveBeenCalled()
  })
})

describe('shared limit', () => {
  it('over the shared limit, speak gets 429 and never reaches ElevenLabs', async () => {
    const response = await post('/api/speak', { text: 'Hello' }, { ...keys, API_LIMIT: limiter(false) })
    expect(response.status).toBe(429)
    expect(mocks.speak).not.toHaveBeenCalled()
  })

  it('over the shared limit, the emergency line is still spoken', async () => {
    const API_LIMIT = limiter(false)
    const response = await post('/api/speak', { text: emergencyLine }, { ...keys, API_LIMIT })
    expect(response.status).toBe(200)
    expect(await response.text()).toBe('audio')
    expect(API_LIMIT.limit).not.toHaveBeenCalled()
    expect(mocks.speak).toHaveBeenCalledTimes(1)
  })

  it('the emergency line has its own limit, so it cannot be looped for free', async () => {
    const EMERGENCY_LIMIT = limiter(false)
    const response = await post('/api/speak', { text: emergencyLine }, { ...keys, EMERGENCY_LIMIT })
    expect(response.status).toBe(429)
    expect(EMERGENCY_LIMIT.limit).toHaveBeenCalledWith({ key: IP })
    expect(mocks.speak).not.toHaveBeenCalled()
  })

  it('the emergency line is cached', async () => {
    stubCache()
    for (let i = 0; i < 2; i++) {
      const response = await post('/api/speak', { text: emergencyLine }, keys)
      expect(await response.text()).toBe('audio')
    }
    expect(mocks.speak).toHaveBeenCalledTimes(1)
  })

  it('a failed emergency line is not cached', async () => {
    const store = stubCache()
    mocks.speak.mockImplementationOnce(async () => new Response('no', { status: 500 }))
    expect((await post('/api/speak', { text: emergencyLine }, keys)).status).toBe(502)
    expect(store.size).toBe(0)
  })

  it('over the shared limit, transcribe gets 429 and never reaches ElevenLabs', async () => {
    const response = await app.request(
      '/api/transcribe',
      { method: 'POST', headers: { 'content-type': 'audio/webm', 'cf-connecting-ip': IP }, body: 'clip' },
      { ...keys, API_LIMIT: limiter(false) },
    )
    expect(response.status).toBe(429)
    expect(mocks.transcribe).not.toHaveBeenCalled()
  })

  const nearby = (env: object) => app.request('/api/nearby?zip=30030', { headers: { 'cf-connecting-ip': IP } }, env)

  it('over the shared limit, nearby gets 429 and never reaches Tavily', async () => {
    const response = await nearby({ ...keys, API_LIMIT: limiter(false) })
    expect(response.status).toBe(429)
    expect(mocks.findNearby).not.toHaveBeenCalled()
  })

  it('a nearby cache hit is not counted', async () => {
    stubCache().set('https://nearby.cache/30030', Response.json({ title: 'Outage' }))
    const API_LIMIT = limiter(false)
    const response = await nearby({ ...keys, API_LIMIT })
    expect(response.status).toBe(200)
    expect(API_LIMIT.limit).not.toHaveBeenCalled()
  })

  it('an invalid request is not counted', async () => {
    const API_LIMIT = limiter(false)
    expect((await post('/api/speak', { text: '' }, { ...keys, API_LIMIT })).status).toBe(400)
    expect(API_LIMIT.limit).not.toHaveBeenCalled()
  })
})
