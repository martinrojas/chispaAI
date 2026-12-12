import type { Action } from '@/cards/common'

/** Only web links are opened; anything else (javascript:, data:) is dropped. */
export function safeUrl(value: string | undefined): string | undefined {
  return value && /^https?:\/\//i.test(value) ? value : undefined
}

export function telUrl(phone: string): string {
  return `tel:${phone.replace(/[^\d+*#]/g, '')}`
}

/** Call, directions and link actions are handled on the phone, never by the agent. */
export function openAction(action: Action) {
  const value = action.value ?? ''
  if (action.kind === 'call') window.location.href = telUrl(value)
  if (action.kind === 'directions') {
    window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(value)}`, '_blank', 'noreferrer')
  }
  const url = action.kind === 'link' ? safeUrl(value) : undefined
  if (url) window.open(url, '_blank', 'noreferrer')
}
