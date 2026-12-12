// Component-free view of every card folder, safe for the Worker to import.
import type { z } from 'zod'
import type { CardMeta } from './types'

const schemas = import.meta.glob<z.ZodType>('./*/schema.ts', { eager: true, import: 'schema' })
const metas = import.meta.glob<CardMeta<any>>('./*/meta.ts', { eager: true, import: 'meta' })

export const catalog: Record<string, { schema: z.ZodType; meta: CardMeta<any> }> = Object.fromEntries(
  Object.entries(schemas).map(([path, schema]) => {
    const type = path.split('/')[1]
    return [type, { schema, meta: metas[`./${type}/meta.ts`] }]
  }),
)
