// Recorded pronunciations of single words (dictionaryapi.dev), by word: kept apart from
// src/lib/speech.ts so the dictionary can store them without pulling the speech code in.

export const recorded = new Map<string, string>()

export function rememberAudio(word: string, url: string): void {
  if (url) recorded.set(word.trim().toLowerCase(), url.startsWith('//') ? `https:${url}` : url)
}
