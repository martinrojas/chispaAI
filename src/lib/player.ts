// One shared Audio element, outside React so it survives the Start screen being replaced.
let audio: HTMLAudioElement | undefined
let current: AbortController | undefined

const silence = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA=='

/** Call from a tap, so a later play() is not blocked as autoplay. */
export function unlock() {
  if (audio) return
  audio = new Audio(silence)
  void audio.play().catch(() => {})
}

export function stop() {
  current?.abort()
  current = undefined
  audio?.pause()
}

/** Resolves when playback ends, fails or is stopped. 'unavailable' means voice is not set up. */
export async function play(text: string): Promise<'done' | 'unavailable'> {
  stop()
  const controller = new AbortController()
  const { signal } = controller
  current = controller
  let url: string | undefined
  try {
    const response = await fetch('/api/speak', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text }),
      signal,
    })
    if (!response.ok) return response.status === 503 ? 'unavailable' : 'done'
    url = URL.createObjectURL(await response.blob())
    if (signal.aborted) return 'done'
    const element = (audio ??= new Audio())
    element.src = url
    await new Promise<void>((resolve, reject) => {
      element.onended = element.onerror = () => resolve()
      signal.addEventListener('abort', () => resolve())
      element.play().catch(reject)
    })
  } catch (error) {
    if (!signal.aborted) console.error(error)
  } finally {
    if (url) URL.revokeObjectURL(url)
  }
  return 'done'
}
