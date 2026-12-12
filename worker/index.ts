import { Hono } from 'hono'
import { streamSSE } from 'hono/streaming'
import { z } from 'zod'
import { chatRequest, nearbyQuery, type Emit, type HistoryItem } from '../src/lib/protocol'
import { topic } from '../src/topic'
import { runAgent } from './agent'
import { cachedTurn } from './cached'
import type { Env } from './env'
import { overLimit, tooMany } from './limit'
import { findNearby } from './nearby'
import { asksForPlan, planTurn } from './plan'
import { emergencyLine, isRedFlag } from './safety'
import { speak, transcribe } from './speech'

const app = new Hono<{ Bindings: Env }>()

// Each paid route checks its limit right before the paid call, so free requests are never counted.
const visitor = (c: { req: { header: (name: string) => string | undefined } }) => c.req.header('cf-connecting-ip')
const workersCache = () => (globalThis.caches as (CacheStorage & { default?: Cache }) | undefined)?.default

app.post('/api/chat', async (c) => {
  const body = chatRequest.safeParse(await c.req.json().catch(() => null))
  if (!body.success) return c.json({ error: 'Bad request' }, 400)

  const { messages, action, cached, area } = body.data
  const history: HistoryItem[] = action ? [...messages, { role: 'user', action }] : messages
  const newest = history.findLast((item) => item.role === 'user')
  const text = !newest ? '' : 'text' in newest ? newest.text : newest.action.label

  // Turns that call no paid API are never limited, the emergency turn above all (ADR-0005).
  const free = isRedFlag(text) || (asksForPlan(text) && !action) || cached
  if (!free && (await overLimit(c.env.CHAT_LIMIT, visitor(c)))) return c.json(tooMany, 429)

  return streamSSE(c, async (stream) => {
    const emit: Emit = (event, data) => stream.writeSSE({ event, data: JSON.stringify(data) })
    if (isRedFlag(text)) {
      const payload = { message: topic.emergencyMessage, said: text.trim().slice(0, 100) }
      await emit('card', { id: crypto.randomUUID(), type: 'emergency', payload })
      await emit('speak', { text: emergencyLine })
      return await emit('done', {})
    }
    if (asksForPlan(text) && !action) return await planTurn(emit)
    if (cached) return await cachedTurn(history, emit)
    await runAgent({ env: c.env, history, emit, signal: c.req.raw.signal, area })
  })
})

app.get('/api/nearby', async (c) => {
  const query = nearbyQuery.safeParse(c.req.query())
  if (!query.success) return c.json({ error: 'Bad request' }, 400)
  if (!c.env.TAVILY_API_KEY) return c.body(null, 204)

  // Cached 10 minutes per ZIP. The Workers cache is absent under vitest.
  const cache = workersCache()
  const key = `https://nearby.cache/${encodeURIComponent(query.data.zip ?? query.data.neighbourhood!)}`
  const hit = await cache?.match(key)
  if (hit) return new Response(hit.body, hit)
  if (await overLimit(c.env.API_LIMIT, visitor(c))) return c.json(tooMany, 429)

  try {
    const item = await findNearby(c.env, query.data)
    const response = item ? Response.json(item) : new Response(null, { status: 204 })
    response.headers.set('cache-control', 'max-age=600')
    await cache?.put(key, response.clone())
    return response
  } catch (error) {
    console.error('nearby failed', error instanceof Error ? error.name : 'unknown')
    return c.body(null, 204)
  }
})

const speakRequest = z.object({ text: z.string().min(1).max(300) })
const emergencyAudio = 'https://speak.cache/emergency'

app.post('/api/speak', async (c) => {
  const body = speakRequest.safeParse(await c.req.json().catch(() => null))
  if (!body.success) return c.json({ error: 'Bad request' }, 400)
  if (!c.env.ELEVEN_API_KEY) return c.json({ error: 'Voice unavailable' }, 503)

  // The emergency line never shares the busy limit; it has its own, and a cache where there is one (ADR-0005).
  const emergency = body.data.text === emergencyLine
  const cache = emergency ? workersCache() : undefined
  const hit = await cache?.match(emergencyAudio)
  if (hit) return new Response(hit.body, hit)
  if (await overLimit(emergency ? c.env.EMERGENCY_LIMIT : c.env.API_LIMIT, visitor(c))) return c.json(tooMany, 429)

  const response = await speak(body.data.text, c.env).catch(() => undefined)
  if (!response?.ok) {
    console.error('speak failed', response?.status)
    return c.json({ error: 'Voice failed' }, 502)
  }
  if (!cache) return new Response(response.body, { headers: { 'content-type': 'audio/mpeg' } })
  const audio = new Response(response.body, {
    headers: { 'content-type': 'audio/mpeg', 'cache-control': 'max-age=86400' },
  })
  await cache.put(emergencyAudio, audio.clone())
  return audio
})

const maxRecording = 2 * 1024 * 1024

app.post('/api/transcribe', async (c) => {
  const type = c.req.header('content-type') ?? ''
  if (!type.startsWith('audio/')) return c.json({ error: 'Bad request' }, 400)
  // Refuse a declared oversize before reading it; the real size is checked again after.
  if (Number(c.req.header('content-length')) > maxRecording) return c.json({ error: 'Too large' }, 413)
  if (!c.env.ELEVEN_API_KEY) return c.json({ error: 'Voice unavailable' }, 503)
  const audio = await c.req.arrayBuffer()
  if (audio.byteLength === 0) return c.json({ error: 'Bad request' }, 400)
  if (audio.byteLength > maxRecording) return c.json({ error: 'Too large' }, 413)
  if (await overLimit(c.env.API_LIMIT, visitor(c))) return c.json(tooMany, 429)

  const response = await transcribe(new Blob([audio], { type }), c.env).catch(() => undefined)
  const body = response?.ok ? z.object({ text: z.string() }).safeParse(await response.json().catch(() => null)) : undefined
  if (!body?.success) {
    console.error('transcribe failed', response?.status)
    return c.json({ error: 'Voice failed' }, 502)
  }
  return c.json({ text: body.data.text })
})

export default app
