import { Palette } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { nextTheme, setTheme, useTheme } from '@/lib/theme'
import { topic } from '@/topic'

// One button that cycles the looks; its label names the look it switches to (ADR-0001).
export function ThemeSwitcher() {
  const theme = useTheme()
  const next = nextTheme(theme)
  const label = `${topic.themeSwitchLabel}: ${topic.themeNames[next]}`
  return (
    <Button variant="secondary" size="icon" onClick={() => setTheme(next)} aria-label={label} title={label}>
      <Palette />
    </Button>
  )
}
