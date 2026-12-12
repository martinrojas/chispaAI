import { Hono } from 'hono'
import { streamSSE } from 'hono/streaming'
import { z } from 'zod'
import { chatRequest, type Emit, type HistoryItem } from '../src/lib/protocol'
import { topic } from '../src/topic'
import { runAgent } from './agent'
import { cachedTurn } from './cached'
import type { Env } from './env'
import { asksForPlan, planTurn } from './plan'
import { isRedFlag } from './safety'
import { speak, transcribe } from './speech'

const app = new Hono<{ Bindings: Env }>()

app.post('/api/chat', async (c) => {
  const body = chatRequest.safeParse(await c.req.json().catch(() => null))
  if (!body.success) return c.json({ error: 'Bad request' }, 400)

  const { messages, action, cached, area } = body.data
  const history: HistoryItem[] = action ? [...messages, { role: 'user', action }] : messages

  return streamSSE(c, async (stream) => {
    const emit: Emit = (event, data) => stream.writeSSE({ event, data: JSON.stringify(data) })
    const newest = history.findLast((item) => item.role === 'user')
    const text = !newest ? '' : 'text' in newest ? newest.text : newest.action.label
    if (isRedFlag(text)) {
      const payload = { message: topic.emergencyMessage, said: text.trim().slice(0, 100) }
      await emit('card', { id: crypto.randomUUID(), type: 'emergency', payload })
      await emit('speak', { text: `${topic.emergencyTitle}. ${topic.emergencyMessage}` })
      return await emit('done', {})
    }
    if (asksForPlan(text) && !action) return await planTurn(emit)
    if (cached) return await cachedTurn(history, emit)
    await runAgent({ env: c.env, history, emit, signal: c.req.raw.signal, area })
  })
})

const speakRequest = z.object({ text: z.string().min(1).max(300) })

app.post('/api/speak', async (c) => {
  const body = speakRequest.safeParse(await c.req.json().catch(() => null))
  if (!body.success) return c.json({ error: 'Bad request' }, 400)
  if (!c.env.ELEVEN_API_KEY) return c.json({ error: 'Voice unavailable' }, 503)

  const response = await speak(body.data.text, c.env).catch(() => undefined)
  if (!response?.ok) {
    console.error('speak failed', response?.status)
    return c.json({ error: 'Voice failed' }, 502)
  }
  return new Response(response.body, { headers: { 'content-type': 'audio/mpeg' } })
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

  const response = await transcribe(new Blob([audio], { type }), c.env).catch(() => undefined)
  const body = response?.ok ? z.object({ text: z.string() }).safeParse(await response.json().catch(() => null)) : undefined
  if (!body?.success) {
    console.error('transcribe failed', response?.status)
    return c.json({ error: 'Voice failed' }, 502)
  }
  return c.json({ text: body.data.text })
})

export default app
