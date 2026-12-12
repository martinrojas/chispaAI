import { RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { topic } from '@/topic'

export function Header({ onReset }: { onReset: () => void }) {
  return (
    <header className="flex items-center justify-between gap-3 px-4 py-2">
      <h1 className="font-display text-2xl font-bold">{topic.name}</h1>
      <Button variant="secondary" size="icon" onClick={onReset} aria-label={topic.resetLabel} title={topic.resetLabel}>
        <RotateCcw />
      </Button>
    </header>
  )
}
