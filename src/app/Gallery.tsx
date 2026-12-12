import { fixtures } from '@/cards/fixtures'
import { registry } from '@/cards/registry'
import { CardView } from './CardView'
import { ThemeSwitcher } from './ThemeSwitcher'

const noop = () => {}

export function Gallery() {
  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 p-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-4xl font-bold">Gallery</h1>
        <ThemeSwitcher />
      </div>
      {Object.keys(registry).flatMap((type) =>
        (fixtures[type] ?? []).map((payload, i) => (
          <section key={`${type}-${i}`} className="flex flex-col gap-2">
            <p className="meta">{type}</p>
            <CardView card={{ id: `${type}-${i}`, type, payload }} onAction={noop} onRetry={noop} />
          </section>
        )),
      )}
    </main>
  )
}
