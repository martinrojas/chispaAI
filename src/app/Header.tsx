import { IdCard, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { topic } from '@/topic'
import { ThemeSwitcher } from './ThemeSwitcher'

export function Header({ onReset, onPlan, busy }: { onReset: () => void; onPlan: () => void; busy: boolean }) {
  return (
    <header className="flex items-center justify-between gap-3 px-4 py-2">
      <h1 className="font-display text-2xl font-bold">{topic.name}</h1>
      <div className="flex gap-2">
        <ThemeSwitcher />
        <Button variant="secondary" size="icon" disabled={busy} onClick={onPlan} aria-label={topic.planRequest} title={topic.planRequest}>
          <IdCard />
        </Button>
        <Button variant="secondary" size="icon" onClick={onReset} aria-label={topic.resetLabel} title={topic.resetLabel}>
          <RotateCcw />
        </Button>
      </div>
    </header>
  )
}
