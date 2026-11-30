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

describe('paragraphsOf layout', () => {
  const at = (x0: number, x1: number, ...words: Array<[string, number]>) => ({ ...line(...words), bbox: { x0, x1 } })
  it('puts a chapter title on its own and ends a paragraph at its short last line', () => {
    const blocks: OcrBlock[] = [
      {
        paragraphs: [
          {
            lines: [
              at(300, 700, ['Memes', 92], ['Are', 93], ['What', 92], ['Connect', 91], ['Us', 90]),
              at(100, 900, ['began', 95], ['the', 96], ['original', 95], ['edition', 94], ['of', 96], ['this', 95], ['book', 96]),
              at(100, 500, ['with', 95], ['a', 94], ['quote.', 93]),
              at(100, 900, ['More', 95], ['than', 96], ['six', 95], ['years', 94], ['later,', 96], ['my', 95], ['feelings', 96]),
              at(100, 300, ['i', 30], ['etn', 45], ['Wem', 48], ['conklle', 41]),
              at(100, 880, ['have', 95], ['not', 96], ['changed', 95], ['at', 94], ['all', 96], ['since', 95], ['then', 96]),
            ],
          },
        ],
      },
    ]
    expect(paragraphsOf(blocks)).toEqual([
      '## Memes Are What Connect Us',
      'began the original edition of this book with a quote.',
      'More than six years later, my feelings have not changed at all since then',
    ])
  })
})
