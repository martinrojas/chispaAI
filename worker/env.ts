export type Env = {
  ANTHROPIC_API_KEY?: string
  TAVILY_API_KEY?: string
  ELEVEN_API_KEY?: string
  // Per-visitor rate limits (ADR-0005); absent in local dev and tests.
  CHAT_LIMIT?: RateLimit
  API_LIMIT?: RateLimit
  EMERGENCY_LIMIT?: RateLimit
}
