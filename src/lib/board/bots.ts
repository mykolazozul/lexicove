import type { Level } from './session'

/**
 * The bots you play against, each with a name and a face of its own. One bot takes its persona
 * from its level; with several, each gets a different one.
 */
export const BOT_PERSONAS = [
  { id: 'pixel', name: 'Pixel', color: '#5ec8f2', eyes: 'round', top: 'antenna' },
  { id: 'nova', name: 'Nova', color: '#a78bfa', eyes: 'visor', top: 'ears' },
  { id: 'rex', name: 'Rex', color: '#f2655e', eyes: 'angry', top: 'crest' },
  { id: 'mila', name: 'Mila', color: '#5ed3a0', eyes: 'happy', top: 'bow' },
  { id: 'bolt', name: 'Bolt', color: '#f2c14e', eyes: 'round', top: 'bolt' },
] as const
export type BotPersona = (typeof BOT_PERSONAS)[number]

const BY_LEVEL: Record<Level, number> = { easy: 0, normal: 1, hard: 2 }

/** The persona of the n-th bot (counting from 0) out of `count` at this level. */
export function botPersona(level: Level, n: number, count: number): BotPersona {
  if (count <= 1) return BOT_PERSONAS[BY_LEVEL[level]]!
  return BOT_PERSONAS[(BY_LEVEL[level] + n) % BOT_PERSONAS.length]!
}

export function botById(id: string | undefined): BotPersona | undefined {
  return BOT_PERSONAS.find((p) => p.id === id)
}
