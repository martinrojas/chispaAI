import { expect, it } from 'vitest'
import { readEvents } from '@/lib/sse'

it('reassembles events split across chunks', async () => {
  const chunks = ['event: card\nda', 'ta: {"id":"1"}\n', '\nevent: done\ndata: {}\n\n']
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(new TextEncoder().encode(chunk))
      controller.close()
    },
  })
  const seen: [string, unknown][] = []
  await readEvents(body, (event, data) => seen.push([event, data]))
  expect(seen).toEqual([
    ['card', { id: '1' }],
    ['done', {}],
  ])
})
