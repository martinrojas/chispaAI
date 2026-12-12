import type { Payload } from './schema'

export const fixtures: Payload[] = [
  {
    question: 'Is anything urgent inside, like a stove left on?',
    actions: [
      { id: 'yes', label: 'Yes, something is', kind: 'reply' },
      { id: 'no', label: 'No, all safe', kind: 'reply' },
    ],
  },
]
