import type { Payload } from './schema'

// Placeholder facts for the gallery and the cached demo: no real places or numbers.
export const fixtures: Payload[] = [
  {
    title: 'Power out after the storm',
    do_now: 'Stay well away from any downed line and report the outage.',
    steps: [
      { label: 'Report the outage to your power company', detail: 'Use the number on your bill.' },
      { label: 'Unplug sensitive electronics' },
      { label: 'Keep the fridge closed', detail: 'It stays cold for about 4 hours.' },
      { label: 'Find a place to charge your phone' },
    ],
    confidence_note: 'These are general safety steps. Sources are placeholders: confirm with your power company.',
    sources: [
      { title: 'Placeholder: power company outage page', url: 'https://example.com/outage', date_found: '2026-12-12' },
      { title: 'Placeholder: storm safety guide', url: 'https://example.com/storm', date_found: '2026-12-12' },
    ],
    speak: 'Stay away from downed lines and report the outage.',
    actions: [{ id: 'hurt', label: 'Is anyone hurt?', kind: 'reply' }],
  },
  {
    title: 'Someone got hurt',
    do_now: 'Call an urgent care now and ask if they can see you today.',
    steps: [
      { label: 'Press a clean cloth on any bleeding' },
      { label: 'Call before you drive', detail: 'Ask about wait time and your insurance.' },
      { label: 'Bring your insurance card' },
    ],
    places: [
      {
        name: 'Example Urgent Care (placeholder)',
        phone: '404-555-0100',
        hours: 'Hours not verified',
        note: 'Sample entry from a placeholder insurance list.',
        coverage: 'likely_covered',
        url: 'https://example.com/clinic-a',
      },
      { name: 'Sample Walk-in Clinic (placeholder)', phone: '404-555-0101', coverage: 'unknown' },
    ],
    confidence_note: 'The places and numbers are samples. Confirm hours and coverage by phone before going.',
    draft_message: {
      label: 'What to say on the phone',
      text: 'Hi, someone in my home got hurt in the storm. Can you see them today, and do you take our plan?',
    },
    sources: [
      { title: 'Placeholder: clinic directory', url: 'https://example.com/clinics', date_found: '2026-12-12' },
      { title: 'Placeholder: insurer provider list', url: 'https://example.com/providers', date_found: '2026-12-12' },
    ],
    actions: [{ id: 'bill', label: 'I got a bill', kind: 'reply' }],
  },
]
