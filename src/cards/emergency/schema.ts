import { z } from 'zod'

export const schema = z.object({
  message: z.string(),
  said: z.string().optional().describe('What the person reported, for the text to 911'),
})

export type Payload = z.infer<typeof schema>
