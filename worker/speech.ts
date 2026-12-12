// ElevenLabs, called only from the Worker so the key never reaches the browser (TC1).
import type { Env } from './env'

const api = 'https://api.elevenlabs.io/v1'
const voiceId = 'JBFqnCBsd6RMkjVDRZzb' // the docs' example voice
const speakModel = 'eleven_flash_v2_5'
// The docs' model page names v3; their request example still uses v2.
const transcribeModels = ['scribe_v3', 'scribe_v2']

export function speak(text: string, env: Env) {
  return fetch(`${api}/text-to-speech/${voiceId}/stream?output_format=mp3_44100_64`, {
    method: 'POST',
    headers: { 'xi-api-key': env.ELEVENLABS_API_KEY!, 'content-type': 'application/json' },
    body: JSON.stringify({ text, model_id: speakModel }),
  })
}

export async function transcribe(audio: Blob, env: Env) {
  const extension = audio.type.startsWith('audio/mp4') ? 'mp4' : 'webm'
  const post = (model: string) => {
    const form = new FormData()
    form.set('model_id', model)
    form.set('file', audio, `speech.${extension}`)
    form.set('language_code', 'en')
    form.set('tag_audio_events', 'false')
    return fetch(`${api}/speech-to-text`, {
      method: 'POST',
      headers: { 'xi-api-key': env.ELEVENLABS_API_KEY! },
      body: form,
    })
  }
  const response = await post(transcribeModels[0])
  // A refused model name is a 400 or 422; anything else would fail the same way twice.
  return response.status === 400 || response.status === 422 ? post(transcribeModels[1]) : response
}
