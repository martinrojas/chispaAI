import type { Payload } from './schema'

export const fixtures: Payload[] = [
  {
    name: 'Your building manager',
    description: 'They often hold a spare key and can let you in for free.',
    hours: 'Office hours vary',
    distance: 'On site',
    sources: [{ title: 'Example source', url: 'https://example.com', date_found: '2026-12-12' }],
    actions: [
      { id: 'call', label: 'Call', kind: 'call', value: '555-0100' },
      { id: 'directions', label: 'Directions', kind: 'directions', value: '1 Example Street' },
      { id: 'site', label: 'Open site', kind: 'link', value: 'https://example.com' },
    ],
  },
]
