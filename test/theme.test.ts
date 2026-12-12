import { describe, expect, it } from 'vitest'
import { nextTheme, setTheme, themes } from '../src/lib/theme'

// ADR-0001: two light looks, Bamboo Breeze first; the switcher cycles them.
describe('theme', () => {
  it('starts the list with Bamboo Breeze, the default look', () => {
    expect(themes[0]).toBe('bamboo')
  })

  it('cycles bamboo -> latte -> bamboo', () => {
    expect(nextTheme('bamboo')).toBe('latte')
    expect(nextTheme('latte')).toBe('bamboo')
  })

  it('switches without a document (no storage is touched, NG3)', () => {
    expect(() => setTheme('latte')).not.toThrow()
    expect(() => setTheme('bamboo')).not.toThrow()
  })
})
