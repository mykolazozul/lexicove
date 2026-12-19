import { describe, expect, it } from 'vitest'
import { cefrOf } from './cefr'
import { gameVariant, mineOfLevel, variantLabel, type GameMeta } from './games'
import { FIELDS, rowToProperties, suggestMapping } from '../../supabase/functions/notion/mapping'

describe('word levels', () => {
  it('reads levels as written anywhere', () => {
    expect(cefrOf('b2')).toBe('B2')
    expect(cefrOf(' C1 advanced')).toBe('C1')
    expect(cefrOf('A3')).toBe('')
    expect(cefrOf(undefined)).toBe('')
  })

  it('picks my words of one level, all of them for "all"', () => {
    const words = [{ id: '1', level: 'A1' }, { id: '2', level: 'B1' }, { id: '3', level: '' }, { id: '4' }]
    expect(mineOfLevel(words, 'all')).toHaveLength(4)
    expect(mineOfLevel(words, 'B1')).toEqual([{ id: '2', level: 'B1' }])
  })

  it('keeps records per word level, for the decks and for my own words', () => {
    const meta = { id: 'match', needs: 6 } as unknown as GameMeta
    expect(gameVariant(meta, {}, 'c2')).toBe('wc2')
    expect(gameVariant(meta, {}, 'myb1')).toBe('wmyb1')
    expect(gameVariant(meta, {})).toBe('')
    const t = (key: string, o?: Record<string, unknown>) => `${key}:${String(o?.level ?? '')}`
    expect(variantLabel('wc2', t)).toBe('games.setup.wordsLevel:C2')
    expect(variantLabel('wmyb1', t)).toBe('games.setup.mineLevelRecord:B1')
  })

  it('finds and writes a Notion level column', () => {
    expect(FIELDS.words).toContain('level')
    expect(suggestMapping('words', { Word: 'title', Рівень: 'select' }).level).toBe('Рівень')
    const props = rowToProperties('words', { word: 'maze', level: 'B1' }, { word: 'Word', level: 'Level' }, { Word: 'title', Level: 'select' })
    expect(props.Level).toEqual({ select: { name: 'B1' } })
    const none = rowToProperties('words', { word: 'maze', level: '' }, { word: 'Word', level: 'Level' }, { Word: 'title', Level: 'select' })
    expect(none.Level).toEqual({ select: null })
  })
})

describe('lesson on one level', () => {
  it('takes only the words of the level, or all of them when that level has fewer than 4', async () => {
    const { lessonWords } = await import('./study')
    const words = [...Array(5)].map((_, i) => ({ id: `b${i}`, level: 'B1' })).concat([{ id: 'a', level: 'A1' }, { id: 'n', level: '' }])
    expect(lessonWords(words, 'all')).toHaveLength(7)
    expect(lessonWords(words, 'B1').map((w) => w.id)).toEqual(['b0', 'b1', 'b2', 'b3', 'b4'])
    expect(lessonWords(words, 'A1')).toHaveLength(7)
  })
})

describe('my word groups', () => {
  it('picks a group’s words, keeps a record table of its own, and falls back for small lessons', async () => {
    const { inScope, groupScope, scopeVariant } = await import('./wordScope')
    const { lessonWords } = await import('./study')
    const words = [...Array(6)].map((_, i) => ({ id: `w${i}`, level: i < 3 ? 'A1' : 'B2' }))
    const groups = [{ id: '1234abcd-0000-0000-0000-000000000000', word_ids: ['w0', 'w4', 'gone'] }]
    const scope = groupScope(groups[0]!.id)
    expect(inScope(words, scope, groups).map((w) => w.id)).toEqual(['w0', 'w4'])
    expect(inScope(words, 'B2').map((w) => w.id)).toEqual(['w3', 'w4', 'w5'])
    expect(scopeVariant(scope)).toBe('myg1234abcd0000')
    expect(scopeVariant('B1')).toBe('myb1')
    expect(scopeVariant('all')).toBeUndefined()
    expect(/^[a-z0-9-]{0,24}$/.test(`w${scopeVariant(scope)}`)).toBe(true)
    expect(lessonWords(words, scope, groups)).toHaveLength(6)
  })
})
