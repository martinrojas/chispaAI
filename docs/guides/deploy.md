# Deploying with Wrangler

* **Date:** 2026-12-12
* **Decision:** stay on Wrangler. The newer Cloudflare CLI (`cf`) was considered and dropped:
  it needs the repo converted to `cloudflare.config.ts` with `cf migrate` and gives this
  project nothing in return.
* **When:** after the shell's "Done when" list passes locally. Deploying makes a public URL
  that spends API credits, so it happens only on Martin's go-ahead. A demo recorded from
  `localhost` needs no deployment.

## Steps

1. **Martin, once on his machine:** `npx wrangler login`, then `npx wrangler whoami` to confirm
   the account.
2. **Secrets, one at a time; each command prompts for the value, so it is never typed into a
   chat or a file in the repo:**
   - `npx wrangler secret put ANTHROPIC_API_KEY`
   - `npx wrangler secret put TAVILY_API_KEY` (without it the app runs, with placeholder sources)
   - `npx wrangler secret put ELEVEN_API_KEY` (without it, the mic says voice is unavailable)
3. **Build and deploy:** `npm run build`, then `npx wrangler deploy`. The project uses
   `@cloudflare/vite-plugin`, so the build output already contains the Worker and the static
   assets.
4. **Check:** open the printed `workers.dev` URL on a phone and run the outage scenario once.

## Before the URL is shared

There is no passcode: anyone with the link can use the app. Two things limit the spend
([ADR-0005](../decisions/0005-per-visitor-rate-limit.md)):

- **Per-visitor rate limits** ship in `wrangler.jsonc` (`ratelimits`): 10 chat turns a minute
  and 30 voice or nearby requests a minute for each IP address; the spoken emergency line
  has its own limit of 10 a minute. A `namespace_id` is unique
  across the Cloudflare account, so no other Worker on the account may use `1001`, `1002` or `1003`.
- **Spending limits** at Anthropic, Tavily and ElevenLabs are the ceiling; confirm each is set.
  The rate limit slows one visitor down; it does not cap a day's total.
