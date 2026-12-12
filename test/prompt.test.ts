import { describe, expect, it } from 'vitest'
import { fixtures as plans } from '@/cards/plan/fixture'
import { buildSystemPrompt } from '../worker/prompt'

describe('buildSystemPrompt', () => {
  it('gives Claude the sample plan and the coverage rule', () => {
    const prompt = buildSystemPrompt('2026-12-12', true)
    expect(prompt).toContain(plans[0].insurer)
    expect(prompt).toContain(`Urgent care copay: ${plans[0].urgent_care_copay}`)
    expect(prompt).toContain('Never guess coverage')
  })

  it('asks for placeholder sources when search is off', () => {
    expect(buildSystemPrompt('2026-12-12', false)).toContain('You have no search yet')
  })
})
