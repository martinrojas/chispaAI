/** Text-to-911 message: location first, then what happened, always under 140 characters. */
export function textFor911(where: string, details: string, said = ''): string {
  const place = [where, details.trim()].filter(Boolean).join(', ')
  return `${place}. ${said}`.replace(/\s+/g, ' ').trim().slice(0, 139)
}
