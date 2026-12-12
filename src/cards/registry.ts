// The browser's card list. A new card is its folder plus one import and one line here.
import { catalog } from './catalog'
import action from './action/Card'
import choice from './choice/Card'
import emergency from './emergency/Card'
import error from './error/Card'
import plan from './plan/Card'
import resource from './resource/Card'
import status from './status/Card'
import step from './step/Card'
import summary from './summary/Card'
import type { CardEntry } from './types'

const components = { action, step, resource, choice, summary, status, error, emergency, plan }

export const registry: Record<string, CardEntry> = Object.fromEntries(
  Object.entries(components).map(([type, Card]) => [type, { ...catalog[type], Card }]),
)
