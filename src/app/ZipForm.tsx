import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { zipCode } from '@/lib/protocol'
import { topic } from '@/topic'

export function ZipForm({ onZip }: { onZip: (zip: string) => void }) {
  const [zip, setZip] = useState('')
  const valid = zipCode.safeParse(zip).success
  return (
    <form
      className="flex w-full gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        if (valid) onZip(zip)
      }}
    >
      <Input
        value={zip}
        onChange={(event) => setZip(event.target.value.replace(/\D/g, ''))}
        inputMode="numeric"
        autoComplete="postal-code"
        maxLength={5}
        placeholder={topic.zipLabel}
        aria-label={topic.zipLabel}
        autoFocus
      />
      <Button type="submit" disabled={!valid} className="shrink-0">
        {topic.zipSave}
      </Button>
    </form>
  )
}
