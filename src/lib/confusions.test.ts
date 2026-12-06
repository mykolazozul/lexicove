import { beforeEach, describe, expect, it } from 'vitest'
import { articleOf, confusionsToStudy, useConfusions, wordByOption } from './confusions'

const w = (id: string, word: string, translation: string) => ({ id, word, translation, pronunciation: '', examples: '', explanation: '', category: '' })
const affect = w('1', 'affect', 'впливати')
const effect = w('2', 'effect', 'ефект, вплив')

describe('words mixed up', () => {
  beforeEach(() => useConfusions.setState({ pairs: {} }))

  it('counts a pair either way round and offers it from the second slip', () => {
    const { note } = useConfusions.getState()
    note(affect, effect)
    expect(confusionsToStudy(useConfusions.getState().pairs, 'en')).toHaveLength(0)
    note(effect, affect)
    const pairs = confusionsToStudy(useConfusions.getState().pairs, 'en')
    expect(pairs).toHaveLength(1)
    expect(pairs[0]!.count).toBe(2)
  })

  it('finds the word behind a picked option', () => {
    expect(wordByOption('ефект, вплив', [affect, effect])?.id).toBe('2')
    expect(wordByOption('Affect', [affect, effect])?.id).toBe('1')
  })

  it('reads a German article from the translation', () => {
    expect(articleOf('собака · der')).toBe('der')
    expect(articleOf('взуття · die (мн.)')).toBe('die')
    expect(articleOf('дякую')).toBeNull()
  })
})
