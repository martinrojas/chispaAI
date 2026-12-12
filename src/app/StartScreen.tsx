import { topic } from '@/topic'
import { Chips, Composer } from './Composer'
import { LocationChip } from './LocationChip'
import { ThemeSwitcher } from './ThemeSwitcher'
import type { Voice } from '@/lib/useVoice'
import { VoiceDock, VoiceStatus } from './VoiceDock'

export function StartScreen({ sendText, voice }: { sendText: (text: string) => void; voice: Voice }) {
  return (
    <main className="relative mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-8 px-4 pt-14 pb-8 text-center">
      <div className="absolute top-2 right-4">
        <ThemeSwitcher />
      </div>
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-4xl font-bold">{topic.name}</h1>
        <p className="text-xl italic">{topic.promise}</p>
      </div>
      <div className="flex flex-col items-center gap-2">
        <VoiceDock large voice={voice} />
        <VoiceStatus voice={voice} />
      </div>
      <Chips tiles sendText={sendText} />
      <Composer sendText={sendText} />
      <LocationChip />
    </main>
  )
}
