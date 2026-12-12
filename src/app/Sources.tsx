import { useRef } from 'react'
import type { Source } from '@/cards/common'
import { safeUrl } from '@/lib/links'
import { topic } from '@/topic'

const focus = 'outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2'

function SourceList({ sources }: { sources: Source[] }) {
  return (
    <ul className="flex flex-col gap-2">
      {sources.map((source, i) => {
        const href = safeUrl(source.url)
        return (
          <li key={i} className="flex flex-col">
            {href ? (
              <a className={`text-link underline underline-offset-4 ${focus}`} href={href} target="_blank" rel="noreferrer">
                {source.title}
              </a>
            ) : (
              <span>{source.title}</span>
            )}
            <span className="meta">
              {topic.foundLabel} {source.date_found}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

/** The first two sources sit on the card face; the rest stay behind the Sources link. */
export function Sources({ sources }: { sources: Source[] }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const rest = sources.slice(2)
  return (
    <div className="flex flex-col gap-2 border-t border-border pt-3 text-base">
      <SourceList sources={sources.slice(0, 2)} />
      {rest.length > 0 && (
        <>
          <button
            type="button"
            className={`meta self-start !text-link underline underline-offset-4 ${focus}`}
            onClick={() => dialog.current?.showModal()}
          >
            {topic.sourcesLabel} (+{rest.length})
          </button>
          <dialog
            ref={dialog}
            className="mx-auto mt-auto mb-0 w-full max-w-md rounded-md border border-outline bg-popover p-4 text-popover-foreground"
          >
            <h2 className="pb-3 font-display text-2xl font-bold">{topic.sourcesLabel}</h2>
            <SourceList sources={rest} />
            <form method="dialog" className="pt-4">
              <button className={`meta underline ${focus}`}>{topic.closeLabel}</button>
            </form>
          </dialog>
        </>
      )}
    </div>
  )
}
