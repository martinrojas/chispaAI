import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTheme, parseTheme, setTheme, themes } from '../src/lib/theme'

// ADR-0001: two light looks, Bamboo Breeze first; the switcher cycles them.
describe('theme', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    setTheme('bamboo')
  })

  it('starts the list with Bamboo Breeze, the default look', () => {
    expect(themes[0]).toBe('bamboo')
  })

  it('cycles bamboo -> latte -> bamboo', () => {
    expect(nextTheme('bamboo')).toBe('latte')
    expect(nextTheme('latte')).toBe('bamboo')
  })

  it('parses ?theme= and falls back to bamboo for unknown values', () => {
    expect(parseTheme('?theme=latte')).toBe('latte')
    expect(parseTheme('?theme=bamboo')).toBe('bamboo')
    expect(parseTheme('?theme=dark')).toBe('bamboo')
    expect(parseTheme('')).toBe('bamboo')
  })

  it('updates data-theme and theme-color without touching storage (NG3)', () => {
    const dataset: Record<string, string> = {}
    const meta = { setAttribute: vi.fn() }
    const storage = { setItem: vi.fn(), getItem: vi.fn() }
    vi.stubGlobal('document', {
      documentElement: { dataset },
      querySelector: () => meta,
    })
    vi.stubGlobal('localStorage', storage)
    vi.stubGlobal('sessionStorage', storage)

    setTheme('latte')
    expect(dataset.theme).toBe('latte')
    expect(meta.setAttribute).toHaveBeenCalledWith('content', '#ebe4d8')

    setTheme('bamboo')
    expect(dataset.theme).toBe('bamboo')
    expect(meta.setAttribute).toHaveBeenCalledWith('content', '#fbfcf5')
    expect(storage.setItem).not.toHaveBeenCalled()
    expect(storage.getItem).not.toHaveBeenCalled()
  })
})
