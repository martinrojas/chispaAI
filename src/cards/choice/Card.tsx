import { CardShell } from '../CardShell'
import type { CardProps } from '../types'
import type { Payload } from './schema'

export default function ChoiceCard({ payload, onAction }: CardProps<Payload>) {
  return (
    <CardShell {...payload} onAction={onAction} stacked>
      <h2 className="font-display text-[28px] leading-tight font-bold">{payload.question}</h2>
    </CardShell>
  )
}
