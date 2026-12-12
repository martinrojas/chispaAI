import { CardShell } from '../CardShell'
import type { CardProps } from '../types'
import type { Payload } from './schema'

export default function StatusCard({ payload }: CardProps<Payload>) {
  return (
    <CardShell>
      <div role="status" className="shimmer flex flex-col gap-3">
        <p className="meta">{payload.text}…</p>
        <div className="h-7 w-3/4 rounded-md bg-muted" />
        <div className="h-4 w-full rounded-md bg-muted" />
        <div className="h-4 w-2/3 rounded-md bg-muted" />
      </div>
    </CardShell>
  )
}
