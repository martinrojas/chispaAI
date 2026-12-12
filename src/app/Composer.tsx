import { ArrowUp } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { topic } from '@/topic'

export type SendProps = { sendText: (text: string) => void; busy?: boolean }

/** `tiles` stacks them full width on the Start screen. */
export function Chips({ sendText, busy, tiles }: SendProps & { tiles?: boolean }) {
  return (
    <div className={tiles ? 'flex w-full flex-col gap-3' : 'flex flex-wrap justify-center gap-2'}>
      {topic.chips.map((chip) => (
        <Button key={chip} size={tiles ? 'default' : 'sm'} disabled={busy} onClick={() => sendText(chip)}>
          {chip}
        </Button>
      ))}
    </div>
  )
}

export function Composer({ sendText, busy, children }: SendProps & { children?: React.ReactNode }) {
  const [text, setText] = useState('')
  return (
    <form
      className="flex w-full items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        if (!text.trim() || busy) return
        sendText(text.trim())
        setText('')
      }}
    >
      {children}
      <Input
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={topic.inputPlaceholder}
        aria-label={topic.inputPlaceholder}
        enterKeyHint="send"
      />
      <Button type="submit" size="icon" disabled={busy || !text.trim()} aria-label={topic.sendLabel}>
        <ArrowUp />
      </Button>
    </form>
  )
}
