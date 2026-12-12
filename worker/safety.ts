import { topic } from '../src/topic'

// Fixed red-flag phrases, checked before anything else. Erring towards a match is
// intended: a false alarm costs a tap, a miss could cost a life.
const RED_FLAGS: RegExp[] = [
  /\b(not|isn'?t|aren'?t|stopped|can'?t|cannot|trouble) breath(e|ing)\b/,
  /\bchest (pains?|hurts)\b/,
  /\b(unconscious|unresponsive|passed out)\b/,
  /\b(gas smell|smells? (of |like )?gas|gas leak)\b/,
  /\b(fire|on fire)\b/,
  /\b(severe(ly)? bleeding|bleeding (badly|heavily|a lot)|won'?t stop bleeding)\b/,
  /\bbone (is )?sticking out\b/,
  /\bstroke\b/,
]

export function isRedFlag(text: string): boolean {
  const normal = text.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ')
  return RED_FLAGS.some((flag) => flag.test(normal))
}

/** The one line spoken on a red flag. `/api/speak` gives it a limit of its own (ADR-0005). */
export const emergencyLine = `${topic.emergencyTitle}. ${topic.emergencyMessage}`
