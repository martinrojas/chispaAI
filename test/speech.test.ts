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

const hear = (body: BodyInit, type = 'audio/webm;codecs=opus', bindings: object = env) =>
  app.request('/api/transcribe', { method: 'POST', headers: { 'content-type': type }, body }, bindings)

describe('POST /api/transcribe', () => {
  const ok = () => Response.json({ text: 'the power is out' })

  it('posts the recording as a form and returns the text', async () => {
    const fetch = stub(ok)
    expect(await (await hear('sound')).json()).toEqual({ text: 'the power is out' })

    const [url, init] = fetch.mock.calls[0]
    expect(url).toContain('/speech-to-text')
    expect(init.headers).toEqual({ 'xi-api-key': 'test-key' })
    const form = init.body as FormData
    expect(form.get('model_id')).toBe('scribe_v3')
    expect(form.get('language_code')).toBe('en')
    expect(form.get('tag_audio_events')).toBe('false')
    expect((form.get('file') as File).name).toBe('speech.webm')
  })

  it('falls back to scribe_v2 when v3 is refused', async () => {
    let calls = 0
    const fetch = stub(() => (++calls === 1 ? new Response('no', { status: 400 }) : ok()))
    expect((await hear('sound', 'audio/mp4')).status).toBe(200)
    expect((fetch.mock.calls[1][1].body as FormData).get('model_id')).toBe('scribe_v2')
  })

  it('takes audio up to 2 MB', async () => {
    const fetch = stub(ok)
    expect((await hear('sound', 'text/plain')).status).toBe(400)
    expect((await hear('')).status).toBe(400)
    expect((await hear(new Uint8Array(2 * 1024 * 1024))).status).toBe(200)
    expect((await hear(new Uint8Array(2 * 1024 * 1024 + 1))).status).toBe(413)
    expect(fetch).toHaveBeenCalledOnce()
  })

  it('is 503 without a key and 502 when ElevenLabs fails', async () => {
    const fetch = stub(() => new Response('down', { status: 500 }))
    expect((await hear('sound', 'audio/webm', {})).status).toBe(503)
    expect(fetch).not.toHaveBeenCalled()
    expect((await hear('sound')).status).toBe(502)
  })
})
