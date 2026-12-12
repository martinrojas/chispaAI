import type { Payload } from './schema'

export const fixtures: Payload[] = [
  {
    title: 'Check every other way in',
    why: 'A back door or window may be unlocked, and it costs nothing to look.',
    step: 1,
    total: 3,
    speak: 'First, check every other way in.',
    actions: [
      { id: 'done', label: 'Done, still out', kind: 'reply' },
      { id: 'in', label: 'I got in', kind: 'reply' },
    ],
  },
]
