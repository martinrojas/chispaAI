import type Anthropic from '@anthropic-ai/sdk'
import { z } from 'zod'
import { catalog } from '../src/cards/catalog'
import type { Env } from './env'

type Tool = Anthropic.Beta.Messages.BetaTool

/** One show_<type> tool per card Claude may pick, built from the card's schema and meta. */
export const cardTools: Tool[] = Object.entries(catalog)
  .filter(([, card]) => card.meta.tool)
  .map(([type, card]) => ({
    name: `show_${type}`,
    description: card.meta.when,
    input_schema: z.toJSONSchema(card.schema) as Tool['input_schema'],
  }))

/**
 * The search seam: add Tavily tools here. The loop emits `status` with the
 * given words, calls run() and hands the returned text back to Claude.
 */
export type ExtraTool = {
  definition: Tool
  status: string
  run: (input: unknown, env: Env) => Promise<string>
}

export const extraTools: ExtraTool[] = []
