import { CardShell } from '../CardShell'
import type { CardProps } from '../types'
import type { Payload } from './schema'

function List({ label, items }: { label: string; items: string[] }) {
  if (items.length === 0) return null
  return (
    <div>
      <p className="meta">{label}</p>
      <ul className="list-disc pl-5">
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    </div>
  )
}

export default function SummaryCard({ payload, onAction }: CardProps<Payload>) {
  return (
    <CardShell {...payload} onAction={onAction}>
      <h2 className="font-display text-[28px] leading-tight font-bold">{payload.title}</h2>
      <List label="Done" items={payload.done} />
      <List label="Next" items={payload.next} />
    </CardShell>
  )
}
