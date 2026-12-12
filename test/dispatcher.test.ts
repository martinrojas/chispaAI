import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import EmergencyCard from '@/cards/emergency/Card'
import { textFor911 } from '@/cards/emergency/text'
import { LocationContext, type LocationApi } from '@/lib/useLocation'

const card = createElement(EmergencyCard, { payload: { message: 'Stay on the line.' }, onAction: () => {}, onRetry: () => {} })
const render = (state: object) =>
  renderToString(createElement(LocationContext, { value: state as LocationApi }, card))

describe('emergency card', () => {
  it('renders the Call button with no location provider', () => {
    const html = renderToString(card)
    expect(html).toContain('href="tel:911"')
    expect(html).not.toContain('Tell the dispatcher')
  })

  it.each([
    [{ status: 'unset' }, 'Show my location for the dispatcher'],
    [{ status: 'asking' }, 'Finding you'],
    [{ status: 'denied' }, 'Street, intersection or landmark'],
  ])('keeps the Call button while location is %o', (state, shown) => {
    const html = render(state)
    expect(html).toContain('href="tel:911"')
    expect(html).toContain(shown)
  })

  it('shows the address as one line, and says when it is rough', () => {
    const place = { kind: 'address', house: '123', street: 'Sample St', neighbourhood: 'Decatur', accuracy: 15 }
    expect(render({ status: 'set', place })).toContain('>123 Sample St, Decatur<')
    expect(render({ status: 'set', place: { ...place, accuracy: 80 } })).toContain(
      'Approximately near 123 Sample St, Decatur',
    )
  })
})

describe('textFor911', () => {
  it('starts with the location and stays under 140 characters', () => {
    const text = textFor911('123 Sample St, Decatur', 'Apt 312', 'my neighbour is not breathing '.repeat(8))
    expect(text.startsWith('123 Sample St, Decatur, Apt 312. my neighbour')).toBe(true)
    expect(text.length).toBeLessThan(140)
  })
})
