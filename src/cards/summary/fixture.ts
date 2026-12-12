import type { Payload } from './schema'

export const fixtures: Payload[] = [
  {
    title: 'You are back inside',
    done: ['Checked other entrances', 'Called the building manager'],
    next: ['Give a spare key to someone you trust'],
    actions: [{ id: 'more', label: 'Something else', kind: 'reply' }],
  },
]
