# Plan: ElevenLabs voice in and out

Goal and "Done when": [goal-voice.md](goal-voice.md). One commit per step; each ends with something
that can be checked. API facts below were read from ElevenLabs' docs on 2026-12-12.

## Before starting

- **This reverses a non-goal.** `PRODUCT.md` NG5 and the team's Notion PRD say no voice in the
  first version. Martin asked for it; step 4 updates NG5, and the team should be told.
- **Spend.** The new routes are as open as `/api/chat`: there is no passcode guard, and
  `wrangler.jsonc` now routes `oh-shit.fyi`. Deploying voice without the guard lets anyone spend
  ElevenLabs credits.
- **Mic needs a secure page:** `localhost` or HTTPS. A phone opening the laptop's IP address will
  not get a mic.

## Decisions

| Choice | Why |
| --- | --- |
| Worker proxies both directions | The key never reaches the browser |
| Speech to text: `scribe_v3`, fall back to `scribe_v2` | The docs' model page names v3; their request example still uses v2 |
| Text to speech: `eleven_flash_v2_5`, `mp3_44100_64` | Low latency, plain streaming endpoint |
| Voice id in `worker/speech.ts`, starting with `JBFqnCBsd6RMkjVDRZzb` | The docs' example id; check it works on our account |
| Speak only after the mic has been used | Typed users get no surprise audio or spend, and the tap unlocks playback |
| Mic disabled while a card is loading | `useChat` drops a message sent mid-turn |

## Step 1: speaking (Worker and player)

- `worker/env.ts`: add `ELEVENLABS_API_KEY?: string`.
- New `worker/speech.ts`: `speak(text, env)` posts to
  `https://api.elevenlabs.io/v1/text-to-speech/{voice_id}/stream?output_format=mp3_44100_64`
  with header `xi-api-key` and body `{ text, model_id }`, and returns the audio response.
- `worker/index.ts`: `POST /api/speak`, zod `{ text: string, 1 to 300 chars }`. 503 without a key,
  502 on any non-2xx from ElevenLabs (log the status only).
- `worker/index.ts`, red-flag branch: also emit `speak` with the emergency title and message;
  add it to `test/safety.test.ts`. Live and cached turns already emit `speak`.
- New `src/lib/player.ts`: one shared `Audio` element with `unlock()`, `play(text)`, `stop()`.
  It lives outside React so it survives the Start screen being replaced.
- Check: `test/speech.test.ts` with `fetch` stubbed (key header, model, 300-char limit, 503);
  one live `curl` to `/api/speak` saves a playable MP3.

## Step 2: transcribing (Worker)

- `worker/speech.ts`: `transcribe(audio, env)` posts multipart to
  `https://api.elevenlabs.io/v1/speech-to-text` with `model_id`, `file`, `language_code=en`,
  `tag_audio_events=false`; returns the `text` field.
- `worker/index.ts`: `POST /api/transcribe` with the raw recording as the body. Accept
  `audio/*` up to 2 MB; return `{ text }`; same 503 and 502 rules.
- Check: tests for the form fields, the size and type limits; one live call with a short
  recording. The docs do not name WebM or MP4, so this is where we find out.

## Step 3: the mic

- New `src/lib/recorder.ts`: `MediaRecorder` with the first supported of `audio/webm`,
  `audio/mp4`; `start()`, `stop(): Promise<Blob>`; auto-stop at 30 seconds; release the mic
  track after each take.
- New `src/lib/useVoice.ts`, used once in `src/App.tsx`: owns the state (ready, listening,
  working, speaking, blocked), calls `sendText()` with the transcript, plays `speak`, stops
  audio on reset. An empty transcript returns to ready.
- `src/lib/useChat.ts`: keep `speak` as `{ id, text }` with the card's id, so the same sentence
  on a new card still plays and an old sentence never replays.
- `src/app/VoiceDock.tsx`: enabled button driven by that state, on both screens. Show
  "You said: ..." under the large mic and in the footer. Tap while speaking: stop, then listen.
- `src/topic.ts`: field names are a seam, so keep `micLabel` (new value) and add fields for the
  other states and the blocked message.
- Keep the theme rule (ADR-0001): no colour names in components; only the listening state pulses,
  and not with reduced motion.
- Check: in Chrome on `localhost`, the first three "Done when" lines; then block the mic.

## Cut line

Above this is the demo. Below is finishing.

## Step 4: docs

- `PRODUCT.md` NG5, `ARCHITECTURE.md` (the two routes, ElevenLabs as an integration, risk R1),
  `README.md`, `AGENTS.md` side effects, `docs/guides/deploy.md`
  (`npx wrangler secret put ELEVENLABS_API_KEY`).
- Draft `docs/decisions/0002-elevenlabs-through-the-worker.md` as `proposed`.
- Check: `python3 scripts/validate_standard.py .`, `npm test`, `npm run build`.

## Risks

| Risk | What we do |
| --- | --- |
| Transcription rejects the browser's recording | Found in step 2, before any UI work |
| The turn feels slow: transcribe, about 4 to 7 s of Claude (longer with search), then speech | Show the transcript as soon as it lands; the status card covers the wait |
| Demo room noise | Tap to stop, show what was heard, and typing and tiles still work |
| Autoplay blocked, especially on iOS | `unlock()` on the first mic tap; test on the demo device |
| The 911 gate misses a mis-heard phrase | The transcript is shown; the Claude prompt still says to call 911 |
| Quota or rate limit reached | Any failure leaves the card on screen, silently; typing works |
