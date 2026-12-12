import { Bandage, Car, Droplets, KeyRound, Receipt, ZapOff } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import type { Voice } from '@/lib/useVoice'
import { topic } from '@/topic'
import { CallButton } from './CallButton'
import { HappeningNow } from './HappeningNow'
import { LocationChip } from './LocationChip'
import { ThemeSwitcher } from './ThemeSwitcher'
import { VoiceDock, VoiceStatus } from './VoiceDock'

// In the order of topic.examples.
const exampleIcons = [ZapOff, Bandage, KeyRound, Droplets, Car, Receipt]

export function StartScreen({ sendText, voice }: { sendText: (text: string) => void; voice: Voice }) {
  const [text, setText] = useState('')

  /** An example fills the box and stops listening. It never sends. */
  const fill = (example: string) => {
    voice.reset()
    setText(example)
  }
  const send = () => {
    if (!text.trim()) return
    voice.reset()
    sendText(text.trim())
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-2 bg-background px-4 py-2">
        <h1 className="font-display text-2xl font-bold">{topic.name}</h1>
        <div className="flex gap-2">
          <CallButton />
          <ThemeSwitcher />
        </div>
      </header>

      <main className="flex flex-1 flex-col gap-5 px-4 py-2">
        <section className="flex flex-col items-center gap-4 rounded-md border border-outline bg-card p-4 text-center text-card-foreground shadow-card">
          <div>
            <h2 className="font-display text-[28px] leading-tight font-bold">{topic.askTitle}</h2>
            <p className="italic">{topic.askHint}</p>
          </div>
          <div className="flex flex-col items-center gap-1">
            <VoiceDock large voice={voice} readyLabel={topic.talkLabel} />
            <p className="text-base">{topic.talkHint}</p>
            <VoiceStatus voice={voice} />
          </div>
          <form
            id="ask"
            className="w-full"
            onSubmit={(event) => {
              event.preventDefault()
              send()
            }}
          >
            <textarea
              rows={2}
              value={text}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
                event.preventDefault()
                send()
              }}
              placeholder={topic.typePlaceholder}
              aria-label={topic.typePlaceholder}
              enterKeyHint="send"
              maxLength={2000}
              className="w-full resize-none rounded-md border border-input bg-card px-3 py-2 text-[18px] outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            />
          </form>
          <LocationChip />
          <Button type="submit" form="ask" variant={text.trim() ? 'default' : 'secondary'} disabled={!text.trim()} className="min-h-12 w-full">
            {topic.send}
          </Button>
        </section>

        <section aria-labelledby="examples" className="flex flex-col gap-3">
          <h2 id="examples" className="meta">
            {topic.examplesLabel}
          </h2>
          <HappeningNow onPick={fill} />
          <div className="grid grid-cols-2 gap-3">
            {topic.examples.map((example, i) => {
              const Icon = exampleIcons[i]
              return (
                <Button key={example} variant="secondary" className="min-h-20 flex-col" onClick={() => fill(example)}>
                  <Icon />
                  {example}
                </Button>
              )
            })}
          </div>
        </section>
      </main>

      <footer className="meta flex flex-col gap-2 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-center">
        <p>{topic.footer}</p>
        <nav className="flex justify-center gap-5">
          <a className="underline underline-offset-4" href="/about">
            {topic.aboutLink}
          </a>
          <a className="underline underline-offset-4" href="/video">
            {topic.videoLink}
          </a>
        </nav>
        <p>
          <strong className="text-foreground">{topic.poweredBy}</strong>
          <br />
          {topic.builtAt}
        </p>
      </footer>
    </div>
  )
}
