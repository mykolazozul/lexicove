// Ranking the device's text-to-speech voices (src/lib/speech.ts), kept apart so it can be tested.

/**
 * How natural a voice sounds, roughly: the neural ones that Edge and Windows call "Natural" or
 * "Online" (free, they stream from Microsoft), Google's in Chrome, Apple's enhanced and premium
 * ones first; the old robotic desktop voices last.
 */
export function voiceScore(v: { name: string; lang: string; localService?: boolean }, tag: string): number {
  const name = v.name.toLowerCase()
  let score = 0
  if (/natural|neural/.test(name)) score += 60
  if (/online/.test(name)) score += 25
  if (/google/.test(name)) score += 30
  if (/premium|enhanced|siri/.test(name)) score += 30
  if (/aria|jenny|guy|ava|andrew|emma|brian|samantha|alex/.test(name)) score += 10
  if (/desktop|espeak|robot/.test(name)) score -= 30
  if (v.lang.toLowerCase().replace('_', '-') === tag) score += 15
  return score
}
