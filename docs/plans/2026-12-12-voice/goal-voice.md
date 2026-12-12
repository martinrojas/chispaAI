# Goal: talk to it, and hear it answer (ElevenLabs)

* **Date:** 2026-12-12
* **Branch:** `feature/voice`, from `main`
* **Plan:** [plan-voice.md](plan-voice.md). Where the plan and the [PRD](../2026-12-12-chispa-ui/prd.md)
  section 7 differ, the plan wins.

## The goal

I tap the mic, say what happened, tap again, and see my words, then the card, and hear one short
sentence from it. Tapping the mic while it talks stops it and listens again. Typing keeps working
exactly as it does today, and stays silent until I have used the mic.

## In scope

- ElevenLabs for both directions, called only from the Worker.
- `POST /api/transcribe` (audio in, `{ text }` out) and `POST /api/speak` (`{ text }` in, audio out).
- The mic button in both screens, with states: ready, listening, working, speaking, blocked.
- The spoken line comes from the existing `speak` event. The emergency card speaks too.

## Out of scope

Always-listening or full-duplex voice, live captions while speaking, voice picking in the UI,
Workers AI or Gemini providers, a waveform driven by the real mic level, deployment.

## Done when

- On `localhost` in Chrome, tapping the mic, saying "the power is out" and tapping again shows
  that text, then a card, and plays its `speak` line.
- Saying "he is not breathing" shows the emergency card and says to call 911, with no Claude call.
- Tapping the mic while it is speaking stops the audio and starts listening.
- With the mic blocked, or with `ELEVENLABS_API_KEY` removed, the app says voice is unavailable
  and typing works as before.
- `npm test` and `npm run typecheck` pass; no key appears in the browser bundle or the repo.
- Committed on `feature/voice`; nothing merged, pushed or deployed without Martin's go-ahead.

## What the builder needs from Martin

`ELEVENLABS_API_KEY=...` as a new line in `.dev.vars`, added by Martin, never pasted in chat.
Without it, build everything, test with a stubbed API, and say the live check did not run.

## Time box

Freeze new work 30 minutes before the submission deadline (3:30 PM for a 4:00 deadline, 4:30 PM
for 5:00). If it is past that when this starts, do not start: record the demo with what is on
`main`. At the freeze, merge only what passes "Done when"; a half-working mic stays on the branch.
