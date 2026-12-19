/** CEFR levels in order, as the app shows them and Notion keeps them. */
export const CEFR = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const
export type Cefr = (typeof CEFR)[number]

/** A level as written anywhere ("b2", "B2 upper") made into A1…C2, or '' when there is none. */
export function cefrOf(text: string | null | undefined): '' | Cefr {
  const match = /\b([ABC][12])\b/i.exec((text ?? '').trim())
  return match ? (match[1]!.toUpperCase() as Cefr) : ''
}
