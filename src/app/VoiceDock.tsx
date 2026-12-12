import { Ellipsis, Mic, MicOff, Square, Volume2 } from 'lucide-react'
import type { Voice, VoiceState } from '@/lib/useVoice'
import { cn } from '@/lib/utils'
import { topic } from '@/topic'

const icons: Record<VoiceState, typeof Mic> = {
  ready: Mic,
  listening: Square,
  working: Ellipsis,
  speaking: Volume2,
  blocked: MicOff,
}

const labels: Record<VoiceState, string> = {
  ready: topic.micLabel,
  listening: topic.micListeningLabel,
  working: topic.micWorkingLabel,
  speaking: topic.micSpeakingLabel,
  blocked: topic.micBlockedLabel,
}

export type VoiceDockProps = { voice: Voice; busy?: boolean; large?: boolean; readyLabel?: string }

export function VoiceDock({ voice, busy, large, readyLabel }: VoiceDockProps) {
  const { state } = voice
  const label = state === 'ready' && readyLabel ? readyLabel : labels[state]
  const Icon = icons[state]
  // A message sent mid-turn is dropped, so no new take while a card loads.
  const disabled = state === 'working' || (!!busy && state !== 'listening' && state !== 'speaking')
  return (
    <div className="flex shrink-0 flex-col items-center gap-2">
      <button
        type="button"
        disabled={disabled}
        onClick={voice.toggle}
        aria-label={label}
        title={label}
        className={cn(
          'flex items-center justify-center rounded-md border border-outline-control bg-primary text-primary-foreground shadow-stamp outline-none active:translate-x-(--press-x) active:translate-y-(--press-y) active:shadow-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-60',
          large ? 'size-32' : 'size-11',
          state === 'listening' && 'motion-safe:animate-pulse',
        )}
      >
        <Icon className={large ? 'size-14' : 'size-5'} />
      </button>
      {large && <span className="meta">{label}</span>}
    </div>
  )
}

/** What the mic heard. The small dock has no room for a label, so the footer shows problems here. */
export function VoiceStatus({ voice, footer }: { voice: Voice; footer?: boolean }) {
  const blocked = footer && voice.state === 'blocked'
  return (
    <p aria-live="polite" className="text-center text-base italic empty:hidden">
      {blocked ? topic.micBlockedLabel : voice.heard && `${topic.heardLabel}: ${voice.heard}`}
    </p>
  )
}
