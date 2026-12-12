import { useState } from 'react'
import { StartScreen } from './app/StartScreen'
import { DisclaimerBar } from './app/DisclaimerBar'
import { Header } from './app/Header'
import { Chips, Composer } from './app/Composer'
import { VoiceDock } from './app/VoiceDock'

export function App() {
  const [started, setStarted] = useState(false)
  const sendText = () => setStarted(true)

  if (!started) return <StartScreen sendText={sendText} />

  return (
    <div className="mx-auto flex h-dvh max-w-md flex-col">
      <Header onReset={() => setStarted(false)} />
      <DisclaimerBar />
      <main className="min-h-0 flex-1 overflow-y-auto p-4" />
      <footer className="flex flex-col gap-3 border-t border-border p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <Chips sendText={sendText} />
        <Composer sendText={sendText}>
          <VoiceDock sendText={sendText} />
        </Composer>
      </footer>
    </div>
  )
}
