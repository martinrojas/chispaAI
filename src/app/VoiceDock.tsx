import { Mic } from 'lucide-react'
import { cn } from '@/lib/utils'
import { topic } from '@/topic'

/** The voice seam: call sendText() with the transcript, play `speak` when it changes. */
export type VoiceDockProps = {
  sendText: (text: string) => void
  speak?: string
  large?: boolean
}

// Disabled until voice is added.
export function VoiceDock({ large }: VoiceDockProps) {
  return (
    <div className="flex shrink-0 flex-col items-center gap-2">
      <button
        type="button"
        disabled
        aria-label={topic.micLabel}
        title={topic.micLabel}
        className={cn(
          'flex items-center justify-center border border-outline-control bg-primary text-primary-foreground shadow-stamp disabled:opacity-60',
          large ? 'size-32 rounded-md' : 'size-11 rounded-md',
        )}
      >
        <Mic className={large ? 'size-14' : 'size-5'} />
      </button>
      {large && <span className="meta">{topic.micLabel}</span>}
    </div>
  )
}
