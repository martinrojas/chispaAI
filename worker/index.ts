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
import { speak } from './speech'

const app = new Hono<{ Bindings: Env }>()

app.post('/api/chat', async (c) => {
  const body = chatRequest.safeParse(await c.req.json().catch(() => null))
  if (!body.success) return c.json({ error: 'Bad request' }, 400)

  const { messages, action, cached } = body.data
  const history: HistoryItem[] = action ? [...messages, { role: 'user', action }] : messages

  return streamSSE(c, async (stream) => {
    const emit: Emit = (event, data) => stream.writeSSE({ event, data: JSON.stringify(data) })
    const newest = history.findLast((item) => item.role === 'user')
    const text = !newest ? '' : 'text' in newest ? newest.text : newest.action.label
    if (isRedFlag(text)) {
      const payload = { message: topic.emergencyMessage }
      await emit('card', { id: crypto.randomUUID(), type: 'emergency', payload })
      await emit('speak', { text: `${topic.emergencyTitle}. ${topic.emergencyMessage}` })
      return await emit('done', {})
    }
    if (asksForPlan(text) && !action) return await planTurn(emit)
    if (cached) return await cachedTurn(history, emit)
    await runAgent({ env: c.env, history, emit, signal: c.req.raw.signal })
  })
})

const speakRequest = z.object({ text: z.string().min(1).max(300) })

app.post('/api/speak', async (c) => {
  const body = speakRequest.safeParse(await c.req.json().catch(() => null))
  if (!body.success) return c.json({ error: 'Bad request' }, 400)
  if (!c.env.ELEVENLABS_API_KEY) return c.json({ error: 'Voice unavailable' }, 503)

  const response = await speak(body.data.text, c.env).catch(() => undefined)
  if (!response?.ok) {
    console.error('speak failed', response?.status)
    return c.json({ error: 'Voice failed' }, 502)
  }
  return new Response(response.body, { headers: { 'content-type': 'audio/mpeg' } })
})

export default app
