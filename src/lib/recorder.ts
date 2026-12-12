const types = ['audio/webm', 'audio/mp4']
const maxMs = 30_000

/** Starts one take. `done` resolves when stop() is called or the 30 second limit is reached. */
export async function record() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
  const release = () => stream.getTracks().forEach((track) => track.stop())
  try {
    const mimeType = types.find((type) => MediaRecorder.isTypeSupported(type))
    const recorder = new MediaRecorder(stream, { mimeType })
    const chunks: Blob[] = []
    recorder.ondataavailable = (event) => chunks.push(event.data)
    const stop = () => {
      if (recorder.state !== 'inactive') recorder.stop()
    }
    recorder.start()
    const timer = setTimeout(stop, maxMs)
    const done = new Promise<Blob>((resolve) => {
      recorder.onstop = () => {
        clearTimeout(timer)
        release()
        resolve(new Blob(chunks, { type: recorder.mimeType || mimeType }))
      }
    })
    return { done, stop }
  } catch (error) {
    release()
    throw error
  }
}
