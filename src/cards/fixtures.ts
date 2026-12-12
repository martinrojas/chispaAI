const found = import.meta.glob<unknown[]>('./*/fixture.ts', { eager: true, import: 'fixtures' })

export const fixtures: Record<string, unknown[]> = Object.fromEntries(
  Object.entries(found).map(([path, list]) => [path.split('/')[1], list]),
)
