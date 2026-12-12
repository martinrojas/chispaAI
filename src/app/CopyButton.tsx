import { Check, Copy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { topic } from '@/topic'

/** Copies in the browser; never calls the agent. */
export function CopyButton({
  value,
  label,
  variant,
}: {
  value: string
  label: string
  variant?: 'default' | 'secondary'
}) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(timer)
  }, [copied])

  return (
    <Button
      variant={variant}
      onClick={() => {
        // Clipboard needs a secure context (localhost or HTTPS); stay quiet if refused.
        navigator.clipboard?.writeText(value).then(
          () => setCopied(true),
          () => {},
        )
      }}
    >
      {copied ? <Check /> : <Copy />}
      {copied ? topic.copiedLabel : label}
    </Button>
  )
}
