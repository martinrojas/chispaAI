import { IdCard, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { topic } from '@/topic'
import { CallButton } from './CallButton'
import { ThemeSwitcher } from './ThemeSwitcher'

export function Header({ onReset, onPlan, busy }: { onReset: () => void; onPlan: () => void; busy: boolean }) {
  return (
    <header className="flex items-center justify-between gap-1.5 px-3 py-2">
      <h1 className="font-display text-lg font-bold whitespace-nowrap">{topic.name}</h1>
      <div className="flex gap-1.5">
        <CallButton />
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
