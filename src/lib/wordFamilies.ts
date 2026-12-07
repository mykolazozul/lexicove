// Word families (the "Word family" game): a root and the words made from it with a prefix or a
// suffix — help → helpful, helpless, helper. A round shows the root and what the new word should
// mean ("without it"); the player picks the piece that makes that meaning. The words are listed by
// hand, so spelling changes (happy → happiness, strong → strengthen) are always right.

/** What a prefix or suffix adds to the root. Pieces of one kind are never offered side by side. */
export type AffixKind = 'ful' | 'less' | 'state' | 'person' | 'act' | 'able' | 'ly' | 'not' | 're' | 'mis' | 'make' | 'pre' | 'over'

export type FamilyForm = { word: string; affix: string; kind: AffixKind }
export type Family = { root: string; forms: FamilyForm[] }

const f = (word: string, affix: string, kind: AffixKind): FamilyForm => ({ word, affix, kind })

const LISTED: Family[] = [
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
  // More families, from everyday words to B2.
  { root: 'thank', forms: [f('thankful', '-ful', 'ful'), f('thankless', '-less', 'less')] },
  { root: 'mind', forms: [f('mindful', '-ful', 'ful'), f('mindless', '-less', 'less')] },
  { root: 'harm', forms: [f('harmful', '-ful', 'ful'), f('harmless', '-less', 'less')] },
  { root: 'point', forms: [f('pointless', '-less', 'less')] },
  { root: 'help', forms: [f('unhelpful', 'un-', 'not')] },
  { root: 'rest', forms: [f('restful', '-ful', 'ful'), f('restless', '-less', 'less')] },
  { root: 'peace', forms: [f('peaceful', '-ful', 'ful')] },
  { root: 'cheer', forms: [f('cheerful', '-ful', 'ful')] },
  { root: 'stress', forms: [f('stressful', '-ful', 'ful')] },
  { root: 'skill', forms: [f('skillful', '-ful', 'ful')] },
  { root: 'meaning', forms: [f('meaningful', '-ful', 'ful'), f('meaningless', '-less', 'less')] },
  { root: 'price', forms: [f('priceless', '-less', 'less')] },
  { root: 'speech', forms: [f('speechless', '-less', 'less')] },
  { root: 'word', forms: [f('wordless', '-less', 'less')] },
  { root: 'job', forms: [f('jobless', '-less', 'less')] },
  { root: 'wire', forms: [f('wireless', '-less', 'less')] },
  { root: 'adventure', forms: [f('adventurous', '-ous', 'ful')] },
  { root: 'humor', forms: [f('humorous', '-ous', 'ful')] },
  { root: 'mystery', forms: [f('mysterious', '-ous', 'ful')] },
  { root: 'poison', forms: [f('poisonous', '-ous', 'ful')] },
  { root: 'nerve', forms: [f('nervous', '-ous', 'ful'), f('nervousness', '-ness', 'state')] },
  { root: 'good', forms: [f('goodness', '-ness', 'state')] },
  { root: 'lonely', forms: [f('loneliness', '-ness', 'state')] },
  { root: 'lazy', forms: [f('laziness', '-ness', 'state'), f('lazily', '-ly', 'ly')] },
  { root: 'busy', forms: [f('busily', '-ly', 'ly')] },
  { root: 'fit', forms: [f('fitness', '-ness', 'state'), f('unfit', 'un-', 'not')] },
  { root: 'aware', forms: [f('awareness', '-ness', 'state'), f('unaware', 'un-', 'not')] },
  { root: 'ill', forms: [f('illness', '-ness', 'state')] },
  { root: 'mad', forms: [f('madness', '-ness', 'state'), f('madden', '-en', 'make'), f('madly', '-ly', 'ly')] },
  { root: 'sharp', forms: [f('sharpen', '-en', 'make'), f('sharpness', '-ness', 'state'), f('sharply', '-ly', 'ly')] },
  { root: 'wide', forms: [f('widen', '-en', 'make'), f('widely', '-ly', 'ly')] },
  { root: 'short', forms: [f('shorten', '-en', 'make'), f('shortly', '-ly', 'ly')] },
  { root: 'soft', forms: [f('soften', '-en', 'make'), f('softness', '-ness', 'state'), f('softly', '-ly', 'ly')] },
  { root: 'bright', forms: [f('brighten', '-en', 'make'), f('brightness', '-ness', 'state'), f('brightly', '-ly', 'ly')] },
  { root: 'deep', forms: [f('deepen', '-en', 'make'), f('deeply', '-ly', 'ly')] },
  { root: 'light', forms: [f('lighten', '-en', 'make'), f('lightness', '-ness', 'state'), f('lightly', '-ly', 'ly')] },
  { root: 'loose', forms: [f('loosen', '-en', 'make'), f('loosely', '-ly', 'ly')] },
  { root: 'apology', forms: [f('apologize', '-ize', 'make')] },
  { root: 'memory', forms: [f('memorize', '-ize', 'make')] },
  { root: 'summary', forms: [f('summarize', '-ize', 'make')] },
  { root: 'critic', forms: [f('criticize', '-ize', 'make')] },
  { root: 'final', forms: [f('finalize', '-ize', 'make'), f('finally', '-ly', 'ly'), f('finalist', '-ist', 'person')] },
  { root: 'class', forms: [f('classify', '-ify', 'make')] },
  { root: 'just', forms: [f('justify', '-ify', 'make'), f('unjust', 'un-', 'not'), f('justly', '-ly', 'ly')] },
  { root: 'note', forms: [f('notify', '-ify', 'make')] },
  { root: 'active', forms: [f('activity', '-ity', 'state'), f('inactive', 'in-', 'not'), f('actively', '-ly', 'ly')] },
  { root: 'popular', forms: [f('popularity', '-ity', 'state'), f('unpopular', 'un-', 'not')] },
  { root: 'equal', forms: [f('equality', '-ity', 'state'), f('unequal', 'un-', 'not'), f('equally', '-ly', 'ly'), f('equalize', '-ize', 'make')] },
  { root: 'secure', forms: [f('security', '-ity', 'state'), f('insecure', 'in-', 'not'), f('securely', '-ly', 'ly')] },
  { root: 'formal', forms: [f('formality', '-ity', 'state'), f('informal', 'in-', 'not'), f('formally', '-ly', 'ly')] },
  { root: 'complete', forms: [f('incomplete', 'in-', 'not'), f('completion', '-ion', 'act'), f('completely', '-ly', 'ly')] },
  { root: 'direct', forms: [f('indirect', 'in-', 'not'), f('direction', '-ion', 'act'), f('director', '-or', 'person'), f('directly', '-ly', 'ly')] },
  { root: 'act', forms: [f('action', '-ion', 'act'), f('actor', '-or', 'person'), f('react', 're-', 're')] },
  { root: 'protect', forms: [f('protection', '-ion', 'act'), f('protector', '-or', 'person')] },
  { root: 'collect', forms: [f('collection', '-ion', 'act'), f('collector', '-or', 'person')] },
  { root: 'translate', forms: [f('translation', '-ion', 'act'), f('translator', '-or', 'person')] },
  { root: 'pollute', forms: [f('pollution', '-ion', 'act')] },
  { root: 'protest', forms: [f('protester', '-er', 'person')] },
  { root: 'manage', forms: [f('management', '-ment', 'act'), f('manager', '-er', 'person'), f('manageable', '-able', 'able'), f('mismanage', 'mis-', 'mis')] },
  { root: 'improve', forms: [f('improvement', '-ment', 'act')] },
  { root: 'treat', forms: [f('treatment', '-ment', 'act'), f('mistreat', 'mis-', 'mis')] },
  { root: 'arrange', forms: [f('arrangement', '-ment', 'act'), f('rearrange', 're-', 're')] },
  { root: 'excite', forms: [f('excitement', '-ment', 'act')] },
  { root: 'agree', forms: [f('agreeable', '-able', 'able')] },
  { root: 'rely', forms: [f('reliable', '-able', 'able')] },
  { root: 'wash', forms: [f('washable', '-able', 'able')] },
  { root: 'drink', forms: [f('drinkable', '-able', 'able'), f('drinker', '-er', 'person')] },
  { root: 'predict', forms: [f('predictable', '-able', 'able'), f('prediction', '-ion', 'act')] },
  { root: 'avoid', forms: [f('avoidable', '-able', 'able')] },
  { root: 'comfort', forms: [f('uncomfortable', 'un-', 'not')] },
  { root: 'lucky', forms: [f('unlucky', 'un-', 'not'), f('luckily', '-ly', 'ly')] },
  { root: 'safe', forms: [f('unsafe', 'un-', 'not'), f('safely', '-ly', 'ly'), f('safety', '-ty', 'state')] },
  { root: 'usual', forms: [f('unusual', 'un-', 'not'), f('usually', '-ly', 'ly')] },
  { root: 'fair', forms: [f('unfair', 'un-', 'not'), f('fairness', '-ness', 'state'), f('fairly', '-ly', 'ly')] },
  { root: 'like', forms: [f('dislike', 'dis-', 'not'), f('unlike', 'un-', 'not')] },
  { root: 'appear', forms: [f('reappear', 're-', 're')] },
  { root: 'agree', forms: [f('disagreement', 'dis-', 'not')] },
  { root: 'connect', forms: [f('disconnect', 'dis-', 'not'), f('reconnect', 're-', 're')] },
  { root: 'obey', forms: [f('disobey', 'dis-', 'not')] },
  { root: 'patient', forms: [f('impatience', 'im-', 'not')] },
  { root: 'polite', forms: [f('impolite', 'im-', 'not')] },
  { root: 'perfect', forms: [f('imperfect', 'im-', 'not'), f('perfection', '-ion', 'act'), f('perfectly', '-ly', 'ly')] },
  { root: 'mature', forms: [f('immature', 'im-', 'not'), f('maturity', '-ity', 'state')] },
  { root: 'cycle', forms: [f('recycle', 're-', 're'), f('cyclist', '-ist', 'person')] },
  { root: 'fill', forms: [f('refill', 're-', 're')] },
  { root: 'start', forms: [f('restart', 're-', 're')] },
  { root: 'charge', forms: [f('recharge', 're-', 're')] },
  { root: 'heat', forms: [f('reheat', 're-', 're'), f('preheat', 'pre-', 'pre'), f('overheat', 'over-', 'over')] },
  { root: 'name', forms: [f('rename', 're-', 're'), f('nameless', '-less', 'less')] },
  { root: 'lead', forms: [f('mislead', 'mis-', 'mis'), f('leader', '-er', 'person')] },
  { root: 'place', forms: [f('misplace', 'mis-', 'mis'), f('replace', 're-', 're')] },
  { root: 'hear', forms: [f('mishear', 'mis-', 'mis'), f('overhear', 'over-', 'over')] },
  { root: 'judge', forms: [f('misjudge', 'mis-', 'mis'), f('prejudge', 'pre-', 'pre')] },
  { root: 'calculate', forms: [f('miscalculate', 'mis-', 'mis'), f('calculation', '-ion', 'act'), f('calculator', '-or', 'person')] },
  { root: 'view', forms: [f('preview', 'pre-', 'pre'), f('review', 're-', 're'), f('viewer', '-er', 'person'), f('overview', 'over-', 'over')] },
  { root: 'pay', forms: [f('prepay', 'pre-', 'pre'), f('overpay', 'over-', 'over'), f('repay', 're-', 're')] },
  { root: 'school', forms: [f('preschool', 'pre-', 'pre')] },
  { root: 'war', forms: [f('prewar', 'pre-', 'pre')] },
  { root: 'cook', forms: [f('precook', 'pre-', 'pre')] },
  { root: 'weight', forms: [f('overweight', 'over-', 'over')] },
  { root: 'react', forms: [f('overreact', 'over-', 'over')] },
  { root: 'estimate', forms: [f('overestimate', 'over-', 'over')] },
  { root: 'crowd', forms: [f('overcrowded', 'over-', 'over')] },
  { root: 'piano', forms: [f('pianist', '-ist', 'person')] },
  { root: 'tour', forms: [f('tourist', '-ist', 'person')] },
  { root: 'journal', forms: [f('journalist', '-ist', 'person')] },
  { root: 'novel', forms: [f('novelist', '-ist', 'person')] },
  { root: 'invest', forms: [f('investor', '-or', 'person'), f('investment', '-ment', 'act')] },
  { root: 'sail', forms: [f('sailor', '-or', 'person')] },
  { root: 'farm', forms: [f('farmer', '-er', 'person')] },
  { root: 'garden', forms: [f('gardener', '-er', 'person')] },
  { root: 'listen', forms: [f('listener', '-er', 'person')] },
  { root: 'own', forms: [f('owner', '-er', 'person')] },
]

/** The families, one per root (a root listed twice has its forms put together; one word of each kind, so a round has one right answer). */
export const FAMILIES: Family[] = [...LISTED.reduce((map, family) => {
  const known = map.get(family.root)
  if (!known) map.set(family.root, { root: family.root, forms: [...family.forms] })
  else for (const form of family.forms) if (!known.forms.some((x) => x.word === form.word || x.kind === form.kind)) known.forms.push(form)
  return map
}, new Map<string, Family>()).values()]

/** One piece of each kind, to offer as a wrong choice. */
const SAMPLE: Record<AffixKind, string[]> = {
  ful: ['-ful', '-ous'],
  less: ['-less'],
  state: ['-ness', '-ity', '-ty'],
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
