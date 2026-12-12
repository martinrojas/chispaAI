import { MapPin, Phone, ExternalLink } from 'lucide-react'
import type { ReactNode } from 'react'
import { CopyButton } from '@/app/CopyButton'
import { Sources } from '@/app/Sources'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { Action, Source } from './common'

const icons = { reply: null, call: Phone, directions: MapPin, link: ExternalLink, copy: null }

export function CardShell({
  children,
  actions,
  sources,
  onAction,
  stacked,
}: {
  children: ReactNode
  actions?: Action[]
  sources?: Source[]
  onAction?: (action: Action) => void
  /** One button per row. */
  stacked?: boolean
}) {
  return (
    <article className="flex flex-col gap-3 rounded-md border border-outline bg-card p-4 text-left break-words text-card-foreground shadow-card">
      {children}
      {actions && actions.length > 0 && (
        <div className={cn('flex gap-2', stacked ? 'flex-col' : 'flex-wrap')}>
          {actions.map((action, i) => {
            const variant = i === 0 ? 'default' : 'secondary'
            if (action.kind === 'copy') {
              return <CopyButton key={action.id} variant={variant} label={action.label} value={action.value ?? ''} />
            }
            const Icon = icons[action.kind]
            return (
              <Button key={action.id} variant={variant} onClick={() => onAction?.(action)}>
                {Icon && <Icon />}
                {action.label}
              </Button>
            )
          })}
        </div>
      )}
      {sources && sources.length > 0 && <Sources sources={sources} />}
    </article>
  )
}
