import type { Payload } from './schema'

// A built-in sample, not anyone's real plan.
export const fixtures: Payload[] = [
  {
    insurer: 'Sample Health (placeholder)',
    plan_name: 'Sample Silver 3000',
    plan_type: 'HMO',
    urgent_care_copay: '$50',
    er_copay: '$350',
    referral_rule: 'Referral needed to see a specialist. No referral for urgent care or the ER.',
    actions: [{ id: 'confirm', label: 'Looks right', kind: 'reply' }],
  },
]
