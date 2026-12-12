import { z } from 'zod'

export const schema = z.object({ message: z.string() })

export type Payload = z.infer<typeof schema>
