import { Hono } from 'hono'

export type Env = { ANTHROPIC_API_KEY?: string }

const app = new Hono<{ Bindings: Env }>()

app.get('/api/health', (c) => c.json({ ok: true }))

export default app
