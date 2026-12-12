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
   - `npx wrangler secret put ELEVENLABS_API_KEY` (without it, the mic says voice is unavailable)
   - `npx wrangler secret put DEMO_PASSCODE`
3. **Build and deploy:** `npm run build`, then `npx wrangler deploy`. The project uses
   `@cloudflare/vite-plugin`, so the build output already contains the Worker and the static
   assets.
4. **Check:** open the printed `workers.dev` URL on a phone and run the outage scenario once.

## Before the URL is shared

Build the passcode guard first (`DEMO_PASSCODE`, [full PRD](../plans/2026-12-12-chispa-ui/prd.md) section 8.1); **it does not
exist yet**, so setting the secret alone protects nothing. Without it, anyone with the
link can spend the Claude, Tavily and ElevenLabs credits.
