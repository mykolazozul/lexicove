/** A page of this site to go to: a plain path, never another address. */
export function safePath(value: string | null | undefined): string | null {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return null
  return value.slice(0, 500)
}
