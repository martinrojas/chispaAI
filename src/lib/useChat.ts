import { useRef, useState } from 'react'
import type { Action } from '@/cards/common'
import { topic } from '@/topic'
import { openAction } from './links'
import type { Area, ChatEvents, ChatRequest, HistoryItem, ShownCard } from './protocol'
import { readEvents } from './sse'

// ?cached=1 is the demo fallback: the Worker answers from fixtures and skips Claude.
const cached = new URLSearchParams(window.location.search).get('cached') === '1' || undefined

/** The browser keeps the conversation; the Worker is stateless. */
export function useChat(area?: Area) {
  // A ref, so a send that was bound before the location arrived still carries the current area.
  const currentArea = useRef(area)
  currentArea.current = area
  const [cards, setCards] = useState<ShownCard[]>([])
  const [busy, setBusy] = useState(false)
  const [speak, setSpeak] = useState<{ id: string; text: string }>()
  const history = useRef<HistoryItem[]>([])
  const lastRequest = useRef<ChatRequest>(undefined)
  const turn = useRef<AbortController>(undefined)

  async function run(request: ChatRequest) {
    const controller = new AbortController()
    turn.current = controller
    lastRequest.current = request
    setBusy(true)
    setSpeak(undefined)
    setCards((shown) => shown.filter((card) => card.type !== 'error'))

    let cardId: string | undefined
    let finished = false
    const update = (next: ShownCard) =>
      setCards((shown) =>
        shown.some((card) => card.id === next.id)
          ? shown.map((card) => (card.id === next.id ? next : card))
          : [next, ...shown],
      )
    // A turn joins the history only once it produced a real card, so Retry resends it unchanged.
    const remember = (card: ShownCard) => {
      if (card.type === 'status' || card.type === 'error') return
      const { messages, action } = request
      history.current = [...messages, ...(action ? [{ role: 'user' as const, action }] : []), { role: 'assistant', card }]
    }

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...request, area: currentArea.current, cached }),
        signal: controller.signal,
      })
      if (!response.ok || !response.body) throw new Error(`Chat failed: ${response.status}`)

      await readEvents(response.body, (event, data) => {
        if (controller.signal.aborted) return
        if (event === 'card' || event === 'patch') {
          const card = data as ShownCard
          cardId = card.id
          update(card)
          remember(card)
        } else if (event === 'status' && cardId) {
          update({ id: cardId, type: 'status', payload: data })
        } else if (event === 'speak') {
          setSpeak({ id: cardId!, text: (data as ChatEvents['speak']).text })
        } else if (event === 'done') {
          finished = true
        }
      })
      if (!finished) throw new Error('The stream ended early')
    } catch (error) {
      if (controller.signal.aborted) return
      console.error(error)
      update({ id: cardId ?? `local-${Date.now()}`, type: 'error', payload: { message: topic.errorMessage } })
    }
    if (turn.current === controller) {
      turn.current = undefined
      setBusy(false)
    }
  }

  return {
    cards,
    busy,
    speak,
    sendText(text: string) {
      if (turn.current) return
      void run({ messages: [...history.current, { role: 'user', text }] })
    },
    onAction(cardId: string, action: Action) {
      if (action.kind !== 'reply') return openAction(action)
      if (turn.current) return
      void run({ messages: history.current, action: { cardId, actionId: action.id, label: action.label } })
    },
    retry() {
      if (!turn.current && lastRequest.current) void run(lastRequest.current)
    },
    reset() {
      turn.current?.abort()
      turn.current = undefined
      history.current = []
      setCards([])
      setBusy(false)
      setSpeak(undefined)
    },
  }
}
