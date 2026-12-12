import { topic } from '@/topic'
import { Chips, Composer } from './Composer'
import { ThemeSwitcher } from './ThemeSwitcher'
import { VoiceDock } from './VoiceDock'

export function StartScreen({ sendText }: { sendText: (text: string) => void }) {
  return (
    <main className="relative mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-8 px-4 pt-14 pb-8 text-center">
      <div className="absolute top-2 right-4">
        <ThemeSwitcher />
      </div>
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
