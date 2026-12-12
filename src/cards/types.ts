import type { ComponentType } from 'react'
import type { z } from 'zod'
import type { Action } from './common'

export type CardMeta<P = never> = {
  /** True when Claude may pick this card; false for cards only the Worker sends. */
  tool: boolean
  /** "When to use" text, sent to Claude as the tool description. */
  when: string
  /** One line for the collapsed history card. */
  title: (payload: P) => string
}

export type CardProps<P> = {
  payload: P
  onAction: (action: Action) => void
  onRetry: () => void
}

export type CardEntry = {
  schema: z.ZodType
  meta: CardMeta<any>
  Card: ComponentType<CardProps<any>>
}
