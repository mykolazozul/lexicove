// Word families (the "Word family" game): a root and the words made from it with a prefix or a
// suffix — help → helpful, helpless, helper. A round shows the root and what the new word should
// mean ("without it"); the player picks the piece that makes that meaning. The words are listed by
// hand, so spelling changes (happy → happiness, strong → strengthen) are always right.

/** What a prefix or suffix adds to the root. Pieces of one kind are never offered side by side. */
export type AffixKind = 'ful' | 'less' | 'state' | 'person' | 'act' | 'able' | 'ly' | 'not' | 're' | 'mis' | 'make' | 'pre' | 'over'

export type FamilyForm = { word: string; affix: string; kind: AffixKind }
export type Family = { root: string; forms: FamilyForm[] }

const f = (word: string, affix: string, kind: AffixKind): FamilyForm => ({ word, affix, kind })

export const FAMILIES: Family[] = [
  { root: 'help', forms: [f('helpful', '-ful', 'ful'), f('helpless', '-less', 'less'), f('helper', '-er', 'person')] },
  { root: 'care', forms: [f('careful', '-ful', 'ful'), f('careless', '-less', 'less')] },
  { root: 'hope', forms: [f('hopeful', '-ful', 'ful'), f('hopeless', '-less', 'less')] },
  { root: 'use', forms: [f('useful', '-ful', 'ful'), f('useless', '-less', 'less'), f('user', '-er', 'person'), f('usable', '-able', 'able'), f('reuse', 're-', 're'), f('misuse', 'mis-', 'mis')] },
  { root: 'power', forms: [f('powerful', '-ful', 'ful'), f('powerless', '-less', 'less')] },
  { root: 'pain', forms: [f('painful', '-ful', 'ful'), f('painless', '-less', 'less')] },
  { root: 'fear', forms: [f('fearful', '-ful', 'ful'), f('fearless', '-less', 'less')] },
  { root: 'joy', forms: [f('joyful', '-ful', 'ful'), f('joyless', '-less', 'less')] },
  { root: 'taste', forms: [f('tasteful', '-ful', 'ful'), f('tasteless', '-less', 'less')] },
  { root: 'color', forms: [f('colorful', '-ful', 'ful'), f('colorless', '-less', 'less')] },
  { root: 'home', forms: [f('homeless', '-less', 'less')] },
  { root: 'end', forms: [f('endless', '-less', 'less')] },
  { root: 'child', forms: [f('childless', '-less', 'less')] },
  { root: 'sleep', forms: [f('sleepless', '-less', 'less'), f('oversleep', 'over-', 'over')] },
  { root: 'success', forms: [f('successful', '-ful', 'ful')] },
  { root: 'wonder', forms: [f('wonderful', '-ful', 'ful')] },
  { root: 'beauty', forms: [f('beautiful', '-ful', 'ful'), f('beautify', '-ify', 'make')] },
  { root: 'danger', forms: [f('dangerous', '-ous', 'ful'), f('endanger', 'en-', 'make')] },
  { root: 'fame', forms: [f('famous', '-ous', 'ful')] },
  { root: 'happy', forms: [f('happiness', '-ness', 'state'), f('unhappy', 'un-', 'not'), f('happily', '-ly', 'ly')] },
  { root: 'kind', forms: [f('kindness', '-ness', 'state'), f('unkind', 'un-', 'not'), f('kindly', '-ly', 'ly')] },
  { root: 'dark', forms: [f('darkness', '-ness', 'state'), f('darken', '-en', 'make')] },
  { root: 'sad', forms: [f('sadness', '-ness', 'state'), f('sadden', '-en', 'make'), f('sadly', '-ly', 'ly')] },
  { root: 'weak', forms: [f('weakness', '-ness', 'state'), f('weaken', '-en', 'make')] },
  { root: 'strong', forms: [f('strengthen', '-en', 'make'), f('strongly', '-ly', 'ly')] },
  { root: 'quick', forms: [f('quickly', '-ly', 'ly'), f('quicken', '-en', 'make')] },
  { root: 'slow', forms: [f('slowly', '-ly', 'ly')] },
  { root: 'possible', forms: [f('impossible', 'im-', 'not'), f('possibility', '-ity', 'state'), f('possibly', '-ly', 'ly')] },
  { root: 'able', forms: [f('unable', 'un-', 'not'), f('ability', '-ity', 'state')] },
  { root: 'honest', forms: [f('dishonest', 'dis-', 'not'), f('honesty', '-y', 'state'), f('honestly', '-ly', 'ly')] },
  { root: 'legal', forms: [f('illegal', 'il-', 'not'), f('legalize', '-ize', 'make'), f('legally', '-ly', 'ly')] },
  { root: 'real', forms: [f('unreal', 'un-', 'not'), f('reality', '-ity', 'state'), f('realize', '-ize', 'make'), f('really', '-ly', 'ly')] },
  { root: 'modern', forms: [f('modernize', '-ize', 'make')] },
  { root: 'special', forms: [f('specialize', '-ize', 'make'), f('specialist', '-ist', 'person'), f('specially', '-ly', 'ly')] },
  { root: 'simple', forms: [f('simplify', '-ify', 'make'), f('simplicity', '-ity', 'state'), f('simply', '-ly', 'ly')] },
  { root: 'pure', forms: [f('purify', '-ify', 'make'), f('purity', '-ity', 'state')] },
  { root: 'correct', forms: [f('incorrect', 'in-', 'not'), f('correction', '-ion', 'act'), f('correctly', '-ly', 'ly')] },
  { root: 'teach', forms: [f('teacher', '-er', 'person')] },
  { root: 'write', forms: [f('writer', '-er', 'person'), f('rewrite', 're-', 're')] },
  { root: 'play', forms: [f('player', '-er', 'person'), f('playful', '-ful', 'ful'), f('replay', 're-', 're')] },
  { root: 'paint', forms: [f('painter', '-er', 'person'), f('repaint', 're-', 're')] },
  { root: 'build', forms: [f('builder', '-er', 'person'), f('rebuild', 're-', 're')] },
  { root: 'drive', forms: [f('driver', '-er', 'person')] },
  { root: 'sing', forms: [f('singer', '-er', 'person')] },
  { root: 'visit', forms: [f('visitor', '-or', 'person'), f('revisit', 're-', 're')] },
  { root: 'art', forms: [f('artist', '-ist', 'person')] },
  { root: 'science', forms: [f('scientist', '-ist', 'person')] },
  { root: 'develop', forms: [f('development', '-ment', 'act'), f('developer', '-er', 'person')] },
  { root: 'move', forms: [f('movement', '-ment', 'act'), f('movable', '-able', 'able')] },
  { root: 'agree', forms: [f('agreement', '-ment', 'act'), f('disagree', 'dis-', 'not'), f('agreeable', '-able', 'able')] },
  { root: 'enjoy', forms: [f('enjoyment', '-ment', 'act'), f('enjoyable', '-able', 'able')] },
  { root: 'pay', forms: [f('payment', '-ment', 'act'), f('payable', '-able', 'able'), f('repay', 're-', 're'), f('prepay', 'pre-', 'pre')] },
  { root: 'govern', forms: [f('government', '-ment', 'act'), f('governor', '-or', 'person')] },
  { root: 'inform', forms: [f('information', '-ation', 'act')] },
  { root: 'educate', forms: [f('education', '-ion', 'act'), f('educator', '-or', 'person')] },
  { root: 'create', forms: [f('creation', '-ion', 'act'), f('creator', '-or', 'person')] },
  { root: 'decide', forms: [f('decision', '-sion', 'act')] },
  { root: 'invent', forms: [f('invention', '-ion', 'act'), f('inventor', '-or', 'person')] },
  { root: 'connect', forms: [f('connection', '-ion', 'act'), f('disconnect', 'dis-', 'not'), f('reconnect', 're-', 're')] },
  { root: 'appear', forms: [f('appearance', '-ance', 'act'), f('disappear', 'dis-', 'not'), f('reappear', 're-', 're')] },
  { root: 'read', forms: [f('reader', '-er', 'person'), f('readable', '-able', 'able'), f('reread', 're-', 're'), f('misread', 'mis-', 'mis')] },
  { root: 'wash', forms: [f('washable', '-able', 'able')] },
  { root: 'break', forms: [f('breakable', '-able', 'able')] },
  { root: 'believe', forms: [f('believable', '-able', 'able'), f('believer', '-er', 'person')] },
  { root: 'understand', forms: [f('misunderstand', 'mis-', 'mis'), f('understandable', '-able', 'able')] },
  { root: 'spell', forms: [f('misspell', 'mis-', 'mis')] },
  { root: 'lead', forms: [f('leader', '-er', 'person'), f('mislead', 'mis-', 'mis')] },
  { root: 'like', forms: [f('dislike', 'dis-', 'not'), f('likeable', '-able', 'able')] },
  { root: 'pack', forms: [f('unpack', 'un-', 'not'), f('repack', 're-', 're')] },
  { root: 'lock', forms: [f('unlock', 'un-', 'not')] },
  { root: 'heat', forms: [f('preheat', 'pre-', 'pre'), f('heater', '-er', 'person')] },
  { root: 'view', forms: [f('preview', 'pre-', 'pre'), f('viewer', '-er', 'person'), f('review', 're-', 're')] },
  { root: 'cook', forms: [f('overcook', 'over-', 'over'), f('cooker', '-er', 'person')] },
  { root: 'eat', forms: [f('overeat', 'over-', 'over')] },
  { root: 'work', forms: [f('overwork', 'over-', 'over'), f('worker', '-er', 'person'), f('rework', 're-', 're')] },
  { root: 'charge', forms: [f('overcharge', 'over-', 'over'), f('recharge', 're-', 're')] },
  { root: 'friend', forms: [f('friendless', '-less', 'less')] },
  { root: 'dirty', forms: [f('dirtiness', '-ness', 'state')] },
  { root: 'calm', forms: [f('calmness', '-ness', 'state'), f('calmly', '-ly', 'ly')] },
  { root: 'polite', forms: [f('impolite', 'im-', 'not'), f('politeness', '-ness', 'state'), f('politely', '-ly', 'ly')] },
  { root: 'patient', forms: [f('impatient', 'im-', 'not'), f('patiently', '-ly', 'ly')] },
  { root: 'comfort', forms: [f('comfortable', '-able', 'able')] },
  { root: 'employ', forms: [f('employer', '-er', 'person'), f('employment', '-ment', 'act')] },
]

/** One piece of each kind, to offer as a wrong choice. */
const SAMPLE: Record<AffixKind, string[]> = {
  ful: ['-ful', '-ous'],
  less: ['-less'],
  state: ['-ness', '-ity'],
  person: ['-er', '-or', '-ist'],
  act: ['-ment', '-ion'],
  able: ['-able'],
  ly: ['-ly'],
  not: ['un-', 'dis-', 'im-'],
  re: ['re-'],
  mis: ['mis-'],
  make: ['-en', '-ize', '-ify'],
  pre: ['pre-'],
  over: ['over-'],
}

export type FamilyQuestion = { root: string; form: FamilyForm; options: string[] }

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const list = [...items]
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[list[i], list[j]] = [list[j]!, list[i]!]
  }
  return list
}

/**
 * A round: the root, the word to make, and four pieces to choose from — the right one and three of
 * other kinds (so only one fits the meaning), the family's own other pieces first, as they make
 * real words too.
 */
export function familyQuestion(family: Family, form: FamilyForm, random: () => number): FamilyQuestion {
  const kinds = new Set<AffixKind>([form.kind])
  const wrong: string[] = []
  // The right piece is a prefix or a suffix: the others match it, so the place doesn't give it away.
  const prefix = form.affix.endsWith('-')
  for (const other of shuffled(family.forms, random)) {
    if (wrong.length === 3 || kinds.has(other.kind) || other.affix.endsWith('-') !== prefix) continue
    kinds.add(other.kind)
    wrong.push(other.affix)
  }
  for (const kind of shuffled(Object.keys(SAMPLE) as AffixKind[], random)) {
    if (wrong.length === 3) break
    if (kinds.has(kind)) continue
    const fits = SAMPLE[kind].filter((a) => a.endsWith('-') === prefix && a !== form.affix)
    if (!fits.length) continue
    kinds.add(kind)
    wrong.push(fits[Math.floor(random() * fits.length)]!)
  }
  return { root: family.root, form, options: shuffled([form.affix, ...wrong], random) }
}

/**
 * The rounds of a game, endless in a shuffled order; families with a word the player keeps come
 * first (their own words, seen in a new shape).
 */
export function familyRounds(known: ReadonlySet<string>, random: () => number): Array<{ family: Family; form: FamilyForm }> {
  const all = FAMILIES.flatMap((family) => family.forms.map((form) => ({ family, form })))
  const mine = (r: (typeof all)[number]) => known.has(r.family.root) || r.family.forms.some((x) => known.has(x.word))
  const list = shuffled(all, random)
  return [...list.filter(mine), ...list.filter((r) => !mine(r))]
}

/** The new word with the piece added picked out: "help" + "-less" → ["help", "less"]. */
export function splitForm(form: FamilyForm): { before: string; piece: string; after: string } {
  const bare = form.affix.replace(/-/g, '')
  if (form.affix.endsWith('-') && form.word.startsWith(bare)) return { before: '', piece: bare, after: form.word.slice(bare.length) }
  if (form.affix.startsWith('-') && form.word.endsWith(bare)) return { before: form.word.slice(0, -bare.length), piece: bare, after: '' }
  return { before: form.word, piece: '', after: '' }
}
