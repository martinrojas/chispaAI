import Anthropic from '@anthropic-ai/sdk'
import { z } from 'zod'
import { catalog } from '../src/cards/catalog'
import type { Area, Emit, HistoryItem } from '../src/lib/protocol'
import { topic } from '../src/topic'
import type { Env } from './env'
import { buildSystemPrompt } from './prompt'
import { readPageTool, searchTool } from './search'
import { cardTools, type TurnContext } from './tools'

type MessageParam = Anthropic.Beta.Messages.BetaMessageParam
type ToolUse = Anthropic.Beta.Messages.BetaToolUseBlock

// Two searches, one page read, the card, and one retry of an invalid card.
const MAX_ROUNDS = 6
const TURN_TIMEOUT_MS = 60_000

/** The browser's compact history as plain-text turns. */
export function toMessages(history: HistoryItem[]): MessageParam[] {
  const messages: { role: 'user' | 'assistant'; content: string }[] = []
  for (const item of history) {
    const content =
      item.role === 'assistant'
        ? `[Showed ${item.card.type} card ${item.card.id}: ${JSON.stringify(item.card.payload)}]`
        : 'text' in item
          ? item.text
          : `[Tapped "${item.action.label}" on card ${item.action.cardId}]`
    const last = messages.at(-1)
    if (last?.role === item.role) last.content += `\n${content}`
    else messages.push({ role: item.role, content })
  }
  while (messages[0]?.role === 'assistant') messages.shift()
  return messages
}

export async function failCard(emit: Emit, id: string, message = topic.errorMessage) {
  await emit('patch', { id, type: 'error', payload: { message } })
  await emit('error', { message })
  await emit('done', {})
}

/** One Messages API tool loop per turn: status card first, then exactly one card. */
export async function runAgent({
  env,
  history,
  emit,
  signal,
  area,
}: {
  env: Env
  history: HistoryItem[]
  emit: Emit
  signal: AbortSignal
  area?: Area
}) {
  const id = crypto.randomUUID()
  await emit('card', { id, type: 'status', payload: { text: topic.thinking } })

  const messages = toMessages(history)
  if (!env.ANTHROPIC_API_KEY || messages.at(-1)?.role !== 'user') {
    console.error(env.ANTHROPIC_API_KEY ? 'No user turn to answer' : 'ANTHROPIC_API_KEY is not set')
    return failCard(emit, id)
  }

  try {
    const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 1 })
    // Without the key the tool is not offered and the prompt asks for labelled placeholder sources.
    const extraTools = env.TAVILY_API_KEY ? [searchTool, readPageTool] : []
    const turn: TurnContext = { seenUrls: new Set() }
    const system = buildSystemPrompt(new Date().toISOString().slice(0, 10), extraTools.length > 0, area)
    const tools = [...cardTools, ...extraTools.map((tool) => tool.definition)]
    const deadline = AbortSignal.any([signal, AbortSignal.timeout(TURN_TIMEOUT_MS)])
    let failures = 0

    for (let round = 0; round < MAX_ROUNDS; round++) {
      const response = await client.beta.messages.create(
        {
          model: 'claude-opus-5-5',
          max_tokens: 16000,
          output_config: { effort: 'low' },
          system,
          tools,
          // This model rejects a forced tool_choice; the prompt asks for the card instead.
          tool_choice: { type: 'auto', disable_parallel_tool_use: true },
          messages,
          betas: ['server-side-fallback-2026-07-01'],
          fallbacks: 'default',
        },
        { signal: deadline, timeout: TURN_TIMEOUT_MS },
      )
      if (response.stop_reason === 'refusal' || response.stop_reason === 'max_tokens') {
        console.error('Claude stopped early:', response.stop_reason)
        break
      }

      messages.push({ role: 'assistant', content: response.content })
      const call = response.content.find((block): block is ToolUse => block.type === 'tool_use')

      if (!call) {
        if (failures++ > 0) break
        messages.push({ role: 'user', content: 'Finish by calling exactly one show_ tool.' })
        continue
      }

      let result: string
      let isError = false
      const type = call.name.replace(/^show_/, '')
      const card = cardTools.some((tool) => tool.name === call.name) ? catalog[type] : undefined
      if (card) {
        const parsed = card.schema.safeParse(call.input)
        if (parsed.success) {
          await emit('patch', { id, type, payload: parsed.data })
          const { speak } = parsed.data as { speak?: string }
          if (speak) await emit('speak', { text: speak })
          return await emit('done', {})
        }
        result = z.prettifyError(parsed.error)
        console.error(`Invalid ${call.name} input:`, result)
        if (failures++ > 0) break
        isError = true
      } else {
        const extra = extraTools.find((tool) => tool.definition.name === call.name)
        if (extra) {
          await emit('status', { text: extra.status })
          result = await extra.run(call.input, env, turn)
        } else {
          result = `Unknown tool ${call.name}`
          isError = true
        }
      }
      messages.push({
        role: 'user',
        content: [{ type: 'tool_result', tool_use_id: call.id, content: result, is_error: isError }],
      })
    }
  } catch (error) {
    // Log the class and status only; request bodies hold what the person typed.
    if (error instanceof Anthropic.APIError) console.error('Claude API error', error.status, error.message)
    else console.error('Agent failed', error)
  }
  await failCard(emit, id)
}
