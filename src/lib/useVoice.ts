import { useEffect, useRef, useState } from 'react'
import * as player from './player'
import { record } from './recorder'

export type VoiceState = 'ready' | 'listening' | 'working' | 'speaking' | 'blocked'
export type Spoken = { id: string; text: string }

/** Owns the mic and playback. Speaks only once the mic has been used. */
export function useVoice({ sendText, speak }: { sendText: (text: string) => void; speak?: Spoken }) {
  const [state, setState] = useState<VoiceState>('ready')
  const [heard, setHeard] = useState('')
  const used = useRef(false)
  const spoken = useRef<string>(undefined)
  const take = useRef<{ stop: () => void }>(undefined)
  // Bumped on every new take and on reset, so an older one cannot change anything.
  const session = useRef(0)

  useEffect(() => {
    if (!speak || speak.id === spoken.current) return
    spoken.current = speak.id
    if (!used.current || take.current) return
    const current = session.current
    setState('speaking')
    void player.play(speak.text).then((result) => {
      // A newer line or take owns the state once this playback was stopped.
      if (session.current !== current || spoken.current !== speak.id) return
      setState(result === 'unavailable' ? 'blocked' : 'ready')
    })
  }, [speak?.id])

  async function listen() {
    player.stop()
    player.unlock()
    const current = ++session.current
    const stale = () => session.current !== current
    setHeard('')
    setState('working') // until the browser grants the mic
    try {
      const recording = await record()
      if (stale()) return recording.stop()
      used.current = true // a refused mic does not turn on speech for typed turns
      take.current = recording
      setState('listening')
      const audio = await recording.done
      if (stale()) return
      take.current = undefined
      setState('working')
      if (audio.size === 0) return setState('ready')

      const response = await fetch('/api/transcribe', {
        method: 'POST',
        headers: { 'content-type': audio.type },
        body: audio,
      })
      if (!response.ok) throw new Error(`Transcribe failed: ${response.status}`)
      const text = ((await response.json()) as { text: string }).text.trim()
      if (stale()) return
      setState('ready')
      setHeard(text)
      if (text) sendText(text)
    } catch (error) {
      console.error(error)
      if (stale()) return
      take.current = undefined
      setState('blocked')
    }
  }

  return {
    state,
    heard,
    toggle() {
      if (state === 'listening') take.current?.stop()
      else if (state !== 'working') void listen()
    },
    reset() {
      session.current++
      take.current?.stop()
      take.current = undefined
      player.stop()
      setHeard('')
      setState('ready')
    },
  }
}

export type Voice = ReturnType<typeof useVoice>
