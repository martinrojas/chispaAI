// Per-visitor rate limit on the paid routes, see ADR-0005.
export const tooMany = { error: 'Too many requests' }

/**
 * True when this visitor has used up the limiter. No limiter or no IP (local dev, tests) is
 * never over; a limiter that fails is never over either, so it cannot block a safety reply.
 */
export async function overLimit(limiter: RateLimit | undefined, ip: string | undefined): Promise<boolean> {
  if (!limiter || !ip) return false
  try {
    return !(await limiter.limit({ key: ip })).success
  } catch (error) {
    console.error('rate limit failed', error instanceof Error ? error.name : 'unknown')
    return false
  }
}
