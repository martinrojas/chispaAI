import { topic } from '@/topic'
import { Chips, Composer } from './Composer'
import { VoiceDock } from './VoiceDock'

export function StartScreen({ sendText }: { sendText: (text: string) => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-8 px-4 py-8 text-center">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-4xl font-bold">{topic.name}</h1>
        <p className="text-xl italic">{topic.promise}</p>
      </div>
      <VoiceDock large sendText={sendText} />
      <Chips tiles sendText={sendText} />
      <Composer sendText={sendText} />
    </main>
  )
}
