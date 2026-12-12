import { topic } from '@/topic'

/** In every header: one tap to 911 from any screen. */
export function CallButton() {
  return (
    <a
      href="tel:911"
      className="flex min-h-11 shrink-0 items-center rounded-md border border-outline-control bg-destructive px-3 font-display text-base font-bold whitespace-nowrap text-destructive-foreground shadow-stamp outline-none active:translate-x-(--press-x) active:translate-y-(--press-y) active:shadow-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      {topic.emergencyCall}
    </a>
  )
}
