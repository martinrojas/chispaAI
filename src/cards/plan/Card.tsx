import { topic } from '@/topic'
import { CardShell } from '../CardShell'
import type { CardProps } from '../types'
import type { Payload } from './schema'

export default function PlanCard({ payload, onAction }: CardProps<Payload>) {
  const keys = ['insurer', 'plan_name', 'plan_type', 'urgent_care_copay', 'er_copay', 'referral_rule'] as const
  return (
    <CardShell actions={payload.actions} onAction={onAction}>
      <h2 className="font-display text-[28px] leading-tight font-bold">{topic.planTitle}</h2>
      <p className="meta">{topic.planSample}</p>
      <dl className="flex flex-col gap-2">
        {keys.map((key) => (
          <div key={key}>
            <dt className="meta">{topic.planFields[key]}</dt>
            <dd>{payload[key]}</dd>
          </div>
        ))}
      </dl>
    </CardShell>
  )
}
