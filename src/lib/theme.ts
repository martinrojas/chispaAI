import { useSyncExternalStore } from 'react'

// The two looks, both light (see ADR-0001). The values are the data-theme attribute.
export const themes = ['bamboo', 'latte'] as const
export type Theme = (typeof themes)[number]

const groundColor: Record<Theme, string> = { bamboo: '#fbfcf5', latte: '#ebe4d8' }

function isTheme(value: unknown): value is Theme {
  return themes.includes(value as Theme)
}

export function parseTheme(search: string): Theme {
  const asked = new URLSearchParams(search).get('theme')
  return isTheme(asked) ? asked : 'bamboo'
}

// Kept in memory only: nothing is stored between visits (NG3). `?theme=latte` picks the start.
function initialTheme(): Theme {
  if (typeof window === 'undefined') return 'bamboo'
  return parseTheme(window.location.search)
}

let current: Theme = initialTheme()
const listeners = new Set<() => void>()

function apply(theme: Theme) {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', groundColor[theme])
}

apply(current)

export function setTheme(theme: Theme) {
  if (theme === current) return
  current = theme
  apply(theme)
  listeners.forEach((listener) => listener())
}

export function nextTheme(theme: Theme): Theme {
  return themes[(themes.indexOf(theme) + 1) % themes.length]
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, () => current, () => 'bamboo')
}
