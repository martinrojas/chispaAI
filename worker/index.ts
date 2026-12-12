import { Hono } from 'hono'
import { streamSSE } from 'hono/streaming'
import { chatRequest, type Emit, type HistoryItem } from '../src/lib/protocol'
import { runAgent } from './agent'
import type { Env } from './env'

const app = new Hono<{ Bindings: Env }>()

app.post('/api/chat', async (c) => {
  const body = chatRequest.safeParse(await c.req.json().catch(() => null))
  if (!body.success) return c.json({ error: 'Bad request' }, 400)

  const { messages, action } = body.data
  const history: HistoryItem[] = action ? [...messages, { role: 'user', action }] : messages

  return streamSSE(c, async (stream) => {
    const emit: Emit = (event, data) => stream.writeSSE({ event, data: JSON.stringify(data) })
    await runAgent({ env: c.env, history, emit, signal: c.req.raw.signal })
  })
})

export default app
