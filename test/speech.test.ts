import { afterEach, describe, expect, it, vi } from 'vitest'
import app from '../worker/index'

const env = { ELEVENLABS_API_KEY: 'test-key' }
const stub = (response: () => Response) => {
  const fetch = vi.fn(async (_url: string, _init: RequestInit) => response())
  vi.stubGlobal('fetch', fetch)
  return fetch
}
afterEach(() => vi.unstubAllGlobals())

const say = (text: string, bindings: object = env) =>
  app.request(
    '/api/speak',
    { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }) },
    bindings,
  )

describe('POST /api/speak', () => {
  it('sends the key and model and returns the audio', async () => {
    const fetch = stub(() => new Response('mp3'))
    const response = await say('Stay away from downed lines.')
    expect(response.headers.get('content-type')).toBe('audio/mpeg')
    expect(await response.text()).toBe('mp3')

    const [url, init] = fetch.mock.calls[0]
    expect(url).toContain('/text-to-speech/')
    expect(url).toContain('output_format=mp3_44100_64')
    expect(init.headers).toMatchObject({ 'xi-api-key': 'test-key' })
    expect(JSON.parse(init.body as string)).toEqual({ text: 'Stay away from downed lines.', model_id: 'eleven_flash_v2_5' })
  })

  it('takes 1 to 300 characters', async () => {
    const fetch = stub(() => new Response('mp3'))
    expect((await say('a'.repeat(300))).status).toBe(200)
    expect((await say('a'.repeat(301))).status).toBe(400)
    expect((await say('')).status).toBe(400)
    expect(fetch).toHaveBeenCalledOnce()
  })

  it('is 503 without a key, and calls nothing', async () => {
    const fetch = stub(() => new Response('mp3'))
    expect((await say('hi', {})).status).toBe(503)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('is 502 when ElevenLabs refuses', async () => {
    stub(() => new Response('quota', { status: 429 }))
    expect((await say('hi')).status).toBe(502)
  })
})
