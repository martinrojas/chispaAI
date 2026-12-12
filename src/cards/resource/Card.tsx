import { CardShell } from '../CardShell'
import type { CardProps } from '../types'
import type { Payload } from './schema'

export default function ResourceCard({ payload, onAction }: CardProps<Payload>) {
  const facts = [payload.hours, payload.distance].filter(Boolean)
  return (
    <CardShell {...payload} onAction={onAction}>
      <h2 className="font-display text-[28px] leading-tight font-bold">{payload.name}</h2>
      <p>{payload.description}</p>
      {facts.length > 0 && <p className="meta">{facts.join(' · ')}</p>}
    </CardShell>
  )
}
