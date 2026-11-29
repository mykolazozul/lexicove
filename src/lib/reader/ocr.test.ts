import { describe, expect, it } from 'vitest'
import { paragraphsOf, type OcrBlock } from './ocr'

const line = (...words: Array<[string, number]>) => ({ words: words.map(([text, confidence]) => ({ text, confidence })) })

describe('paragraphsOf', () => {
  it('drops unsure noise, joins lines and broken words, and the running title', () => {
    const blocks: OcrBlock[] = [
      {
        paragraphs: [
          { lines: [line(['E', 30], ['Such', 95], ['encounters', 96], ['are', 97], ['acts', 92], ['of', 96], ['happen-', 90]), line(['stance;', 91], ['they', 95], ['EJ', 22])] },
          { lines: [line(['That', 96], ['is', 97], ['why', 96], ['I', 93], ['go.', 95])] },
          { lines: [line(['Se', 31], ['Se', 28], ['SE', 25], ['The', 88], ['Creative', 90], ['Gene', 91], ['9', 80], ['»', 20], ['<', 15])] },
        ],
      },
    ]
    expect(paragraphsOf(blocks)).toEqual(['Such encounters are acts of happenstance; they', 'That is why I go.'])
  })
})

describe('paragraphsOf noise', () => {
  it('drops short unsure capitals and stray digits inside a paragraph', () => {
    const blocks: OcrBlock[] = [{ paragraphs: [{ lines: [line(['can', 95], ['seem', 96], ['like', 95], ['a', 94], ['EJ', 75], ['product', 93]), line(['movies,', 92], ['mu-', 88]), line(['1', 70], ['sic,', 90], ['or', 96])] }] }]
    expect(paragraphsOf(blocks)).toEqual(['can seem like a product movies, music, or'])
  })
})
