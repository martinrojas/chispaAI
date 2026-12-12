// ElevenLabs, called only from the Worker so the key never reaches the browser (TC1).
import type { Env } from './env'

const api = 'https://api.elevenlabs.io/v1'
const voiceId = 'JBFqnCBsd6RMkjVDRZzb' // the docs' example voice
const speakModel = 'eleven_flash_v2_5'

export function speak(text: string, env: Env) {
  return fetch(`${api}/text-to-speech/${voiceId}/stream?output_format=mp3_44100_64`, {
    method: 'POST',
    headers: { 'xi-api-key': env.ELEVENLABS_API_KEY!, 'content-type': 'application/json' },
    body: JSON.stringify({ text, model_id: speakModel }),
  })
}
