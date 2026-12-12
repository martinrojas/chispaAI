import { MotionConfig } from 'motion/react'
import { CardStack } from './app/CardStack'
import { Chips, Composer } from './app/Composer'
import { DisclaimerBar } from './app/DisclaimerBar'
import { Header } from './app/Header'
import { StartScreen } from './app/StartScreen'
import { VoiceDock, VoiceStatus } from './app/VoiceDock'
import { toArea } from './lib/location'
import { useChat } from './lib/useChat'
import { LocationContext, useLocationState } from './lib/useLocation'
import { useVoice } from './lib/useVoice'
import { topic } from './topic'

export function App() {
  const location = useLocationState()
  const { cards, busy, speak, sendText, onAction, retry, reset } = useChat(
    location.status === 'set' ? toArea(location.place) : undefined,
  )
  const voice = useVoice({ sendText, speak })
  const startOver = () => {
    voice.reset()
    reset()
    location.clear()
  }

  if (cards.length === 0 && !busy) {
    return (
      <LocationContext value={location}>
        <StartScreen sendText={sendText} voice={voice} />
      </LocationContext>
    )
  }

  return (
    <LocationContext value={location}>
      <MotionConfig reducedMotion="user">
        <div className="mx-auto flex h-dvh max-w-md flex-col">
          <Header onReset={startOver} onPlan={() => sendText(topic.planRequest)} busy={busy} />
          <DisclaimerBar />
          <CardStack cards={cards} onAction={onAction} onRetry={retry} />
          <footer className="flex flex-col gap-3 border-t border-border p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <VoiceStatus voice={voice} footer />
            <Chips sendText={sendText} busy={busy} />
            <Composer sendText={sendText} busy={busy}>
              <VoiceDock voice={voice} busy={busy} />
            </Composer>
          </footer>
        </div>
      </MotionConfig>
    </LocationContext>
  )
}
