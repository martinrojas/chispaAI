import { describe, expect, it } from 'vitest'
import { fixtures } from '@/cards/fixtures'
import { registry } from '@/cards/registry'

describe.each(Object.entries(registry))('%s card', (type, entry) => {
  it('has a schema, meta and component', () => {
    expect(entry.schema).toBeDefined()
    expect(entry.meta.when).toBeTruthy()
    expect(entry.Card).toBeTypeOf('function')
  })

  it('has fixtures that pass its schema', () => {
    expect(fixtures[type]?.length).toBeGreaterThan(0)
    for (const payload of fixtures[type]) {
      expect(() => entry.schema.parse(payload)).not.toThrow()
      expect(entry.meta.title(payload as never)).toBeTruthy()
    }
  })
})
