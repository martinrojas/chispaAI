import { useRef } from 'react'
import { topic } from '@/topic'

// The list is left empty for now; search will fill it from the card's sources.
export function SourcesDrawer() {
  const dialog = useRef<HTMLDialogElement>(null)
  return (
    <>
      <button
        type="button"
        className="meta self-start !text-link underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        onClick={() => dialog.current?.showModal()}
      >
        {topic.sourcesLabel}
      </button>
      <dialog
        ref={dialog}
        className="mx-auto mt-auto mb-0 w-full max-w-md rounded-md border border-ink bg-popover p-4 text-popover-foreground"
      >
        <h2 className="font-display text-2xl font-bold">{topic.sourcesLabel}</h2>
        <p className="py-3">{topic.noSources}</p>
        <form method="dialog">
          <button className="meta underline outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {topic.closeLabel}
          </button>
        </form>
      </dialog>
    </>
  )
}
