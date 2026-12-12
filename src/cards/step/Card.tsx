import { CardShell } from '../CardShell'
import type { CardProps } from '../types'
import type { Payload } from './schema'

export default function StepCard({ payload, onAction }: CardProps<Payload>) {
  const { step, total } = payload
  return (
    <CardShell {...payload} onAction={onAction}>
      {step && (
        <p className="meta !text-accent-text">
          Step {step}
          {total ? ` of ${total}` : ''}
        </p>
      )}
      <h2 className="font-display text-[28px] leading-tight font-bold">{payload.title}</h2>
      <p>{payload.why}</p>
    </CardShell>
  )
}
