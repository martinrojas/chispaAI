import { MotionConfig } from 'motion/react'
import { CardStack } from './app/CardStack'
import { Chips, Composer } from './app/Composer'
import { DisclaimerBar } from './app/DisclaimerBar'
import { Header } from './app/Header'
import { StartScreen } from './app/StartScreen'
import { VoiceDock } from './app/VoiceDock'
import { useChat } from './lib/useChat'
import { topic } from './topic'

export function App() {
  const { cards, busy, speak, sendText, onAction, retry, reset } = useChat()

  if (cards.length === 0 && !busy) return <StartScreen sendText={sendText} />

  return (
    <MotionConfig reducedMotion="user">
      <div className="mx-auto flex h-dvh max-w-md flex-col">
        <Header onReset={reset} onPlan={() => sendText(topic.planRequest)} busy={busy} />
        <DisclaimerBar />
        <CardStack cards={cards} onAction={onAction} onRetry={retry} />
        <footer className="flex flex-col gap-3 border-t border-border p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <Chips sendText={sendText} busy={busy} />
          <Composer sendText={sendText} busy={busy}>
            <VoiceDock sendText={sendText} speak={speak} />
          </Composer>
        </footer>
      </div>
    </MotionConfig>
  )
}
