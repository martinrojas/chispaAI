import { TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { topic } from '@/topic'
import { CardShell } from '../CardShell'
import type { CardProps } from '../types'
import type { Payload } from './schema'

export default function ErrorCard({ payload, onRetry }: CardProps<Payload>) {
  return (
    <CardShell>
      <div role="alert" className="flex items-start gap-3">
        <TriangleAlert className="mt-1 size-6 shrink-0 text-destructive" />
        <p>{payload.message}</p>
      </div>
      <Button onClick={onRetry}>{topic.retryLabel}</Button>
    </CardShell>
  )
}
