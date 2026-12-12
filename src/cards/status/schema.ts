import { z } from 'zod'

export const schema = z.object({ text: z.string() })

export type Payload = z.infer<typeof schema>
