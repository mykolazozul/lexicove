// English irregular verbs for the Irregular verbs game (src/components/games/VerbsGame.tsx).
// Each row: base, past simple, past participle (a "/" gives forms that are both right), Ukrainian,
// Spanish. Rows are ordered by how common the verb is: the easy level plays the first 40, the
// usual one the first 90, the hard one 150, and "all" every one of them, the rare ones too.

export type Verb = { base: string; past: string[]; participle: string[]; uk: string; es: string }

const ROWS: Array<[string, string, string, string, string]> = [
  ['be', 'was/were', 'been', 'бути', 'ser, estar'],
  ['have', 'had', 'had', 'мати', 'tener'],
  ['do', 'did', 'done', 'робити', 'hacer'],
  ['say', 'said', 'said', 'казати', 'decir'],
  ['go', 'went', 'gone', 'йти', 'ir'],
  ['get', 'got', 'got/gotten', 'отримувати', 'conseguir'],
  ['make', 'made', 'made', 'робити, створювати', 'hacer, fabricar'],
  ['know', 'knew', 'known', 'знати', 'saber, conocer'],
  ['think', 'thought', 'thought', 'думати', 'pensar'],
  ['take', 'took', 'taken', 'брати', 'tomar'],
  ['see', 'saw', 'seen', 'бачити', 'ver'],
  ['come', 'came', 'come', 'приходити', 'venir'],
  ['give', 'gave', 'given', 'давати', 'dar'],
  ['find', 'found', 'found', 'знаходити', 'encontrar'],
  ['tell', 'told', 'told', 'розповідати', 'contar, decir'],
  ['become', 'became', 'become', 'ставати', 'llegar a ser'],
  ['leave', 'left', 'left', 'залишати', 'dejar, irse'],
  ['feel', 'felt', 'felt', 'відчувати', 'sentir'],
  ['bring', 'brought', 'brought', 'приносити', 'traer'],
  ['begin', 'began', 'begun', 'починати', 'empezar'],
  ['keep', 'kept', 'kept', 'тримати', 'guardar, mantener'],
  ['write', 'wrote', 'written', 'писати', 'escribir'],
  ['stand', 'stood', 'stood', 'стояти', 'estar de pie'],
  ['hear', 'heard', 'heard', 'чути', 'oír'],
  ['let', 'let', 'let', 'дозволяти', 'dejar, permitir'],
  ['mean', 'meant', 'meant', 'означати', 'significar'],
  ['set', 'set', 'set', 'ставити, встановлювати', 'poner, fijar'],
  ['meet', 'met', 'met', 'зустрічати', 'conocer, encontrarse'],
  ['run', 'ran', 'run', 'бігти', 'correr'],
  ['pay', 'paid', 'paid', 'платити', 'pagar'],
  ['sit', 'sat', 'sat', 'сидіти', 'sentarse'],
  ['speak', 'spoke', 'spoken', 'говорити', 'hablar'],
  ['read', 'read', 'read', 'читати', 'leer'],
  ['buy', 'bought', 'bought', 'купувати', 'comprar'],
  ['eat', 'ate', 'eaten', 'їсти', 'comer'],
  ['drink', 'drank', 'drunk', 'пити', 'beber'],
  ['sleep', 'slept', 'slept', 'спати', 'dormir'],
  ['swim', 'swam', 'swum', 'плавати', 'nadar'],
  ['sing', 'sang', 'sung', 'співати', 'cantar'],
  ['fly', 'flew', 'flown', 'літати', 'volar'],
  ['lose', 'lost', 'lost', 'губити, програвати', 'perder'],
  ['understand', 'understood', 'understood', 'розуміти', 'entender'],
  ['send', 'sent', 'sent', 'надсилати', 'enviar'],
  ['build', 'built', 'built', 'будувати', 'construir'],
  ['spend', 'spent', 'spent', 'витрачати', 'gastar, pasar'],
  ['grow', 'grew', 'grown', 'рости', 'crecer'],
  ['win', 'won', 'won', 'перемагати', 'ganar'],
  ['teach', 'taught', 'taught', 'навчати', 'enseñar'],
  ['catch', 'caught', 'caught', 'ловити', 'atrapar'],
  ['fall', 'fell', 'fallen', 'падати', 'caer'],
  ['cut', 'cut', 'cut', 'різати', 'cortar'],
  ['sell', 'sold', 'sold', 'продавати', 'vender'],
  ['break', 'broke', 'broken', 'ламати', 'romper'],
  ['drive', 'drove', 'driven', 'керувати авто', 'conducir'],
  ['wear', 'wore', 'worn', 'носити (одяг)', 'llevar puesto'],
  ['choose', 'chose', 'chosen', 'обирати', 'elegir'],
  ['forget', 'forgot', 'forgotten', 'забувати', 'olvidar'],
  ['draw', 'drew', 'drawn', 'малювати', 'dibujar'],
  ['put', 'put', 'put', 'класти', 'poner'],
  ['hold', 'held', 'held', 'тримати', 'sostener'],
  ['lead', 'led', 'led', 'вести', 'guiar, dirigir'],
  ['show', 'showed', 'shown', 'показувати', 'mostrar'],
  ['hit', 'hit', 'hit', 'вдаряти', 'golpear'],
  ['rise', 'rose', 'risen', 'підніматися', 'subir, levantarse'],
  ['throw', 'threw', 'thrown', 'кидати', 'lanzar'],
  ['ride', 'rode', 'ridden', 'їхати верхи', 'montar'],
  ['shut', 'shut', 'shut', 'зачиняти', 'cerrar'],
  ['steal', 'stole', 'stolen', 'красти', 'robar'],
  ['wake', 'woke', 'woken', 'прокидатися', 'despertar'],
  ['hide', 'hid', 'hidden', 'ховати', 'esconder'],
  ['feed', 'fed', 'fed', 'годувати', 'alimentar'],
  ['fight', 'fought', 'fought', 'битися', 'pelear'],
  ['hang', 'hung', 'hung', 'вішати', 'colgar'],
  ['shoot', 'shot', 'shot', 'стріляти', 'disparar'],
  ['ring', 'rang', 'rung', 'дзвонити', 'sonar, llamar'],
  ['blow', 'blew', 'blown', 'дути', 'soplar'],
  ['bite', 'bit', 'bitten', 'кусати', 'morder'],
  ['dig', 'dug', 'dug', 'копати', 'cavar'],
  ['shake', 'shook', 'shaken', 'трусити', 'sacudir'],
  ['forgive', 'forgave', 'forgiven', 'прощати', 'perdonar'],
  ['freeze', 'froze', 'frozen', 'замерзати', 'congelar'],
  ['lend', 'lent', 'lent', 'позичати (комусь)', 'prestar'],
  ['light', 'lit', 'lit', 'запалювати', 'encender'],
  ['lie', 'lay', 'lain', 'лежати', 'yacer, tumbarse'],
  ['lay', 'laid', 'laid', 'класти', 'colocar'],
  ['learn', 'learnt/learned', 'learnt/learned', 'вчити', 'aprender'],
  ['burn', 'burnt/burned', 'burnt/burned', 'горіти, палити', 'quemar'],
  ['dream', 'dreamt/dreamed', 'dreamt/dreamed', 'мріяти, бачити сни', 'soñar'],
  ['smell', 'smelt/smelled', 'smelt/smelled', 'пахнути, нюхати', 'oler'],
  ['spell', 'spelt/spelled', 'spelt/spelled', 'писати по літерах', 'deletrear'],
  ['beat', 'beat', 'beaten', 'бити, перемагати', 'vencer, golpear'],
  ['bend', 'bent', 'bent', 'гнути', 'doblar'],
  ['bet', 'bet', 'bet', 'робити ставку', 'apostar'],
  ['bind', 'bound', 'bound', 'зв’язувати', 'atar'],
  ['bleed', 'bled', 'bled', 'кровоточити', 'sangrar'],
  ['breed', 'bred', 'bred', 'розводити', 'criar'],
  ['broadcast', 'broadcast', 'broadcast', 'транслювати', 'transmitir'],
  ['burst', 'burst', 'burst', 'лопатися', 'reventar'],
  ['cast', 'cast', 'cast', 'кидати, відливати', 'echar, lanzar'],
  ['cling', 'clung', 'clung', 'чіплятися', 'aferrarse'],
  ['cost', 'cost', 'cost', 'коштувати', 'costar'],
  ['creep', 'crept', 'crept', 'повзти', 'arrastrarse'],
  ['deal', 'dealt', 'dealt', 'мати справу', 'tratar'],
  ['dive', 'dove/dived', 'dived', 'пірнати', 'bucear, zambullirse'],
  ['flee', 'fled', 'fled', 'тікати', 'huir'],
  ['fling', 'flung', 'flung', 'жбурляти', 'arrojar'],
  ['forbid', 'forbade', 'forbidden', 'забороняти', 'prohibir'],
  ['foresee', 'foresaw', 'foreseen', 'передбачати', 'prever'],
  ['grind', 'ground', 'ground', 'молоти', 'moler'],
  ['hurt', 'hurt', 'hurt', 'ранити, боліти', 'herir, doler'],
  ['kneel', 'knelt/kneeled', 'knelt/kneeled', 'ставати на коліна', 'arrodillarse'],
  ['leap', 'leapt/leaped', 'leapt/leaped', 'стрибати', 'saltar'],
  ['mislead', 'misled', 'misled', 'вводити в оману', 'engañar'],
  ['overcome', 'overcame', 'overcome', 'долати', 'superar'],
  ['quit', 'quit', 'quit', 'кидати (справу)', 'dejar, abandonar'],
  ['seek', 'sought', 'sought', 'шукати', 'buscar'],
  ['shine', 'shone', 'shone', 'сяяти', 'brillar'],
  ['shrink', 'shrank', 'shrunk', 'зменшуватися', 'encoger'],
  ['sink', 'sank', 'sunk', 'тонути', 'hundirse'],
  ['slide', 'slid', 'slid', 'ковзати', 'deslizarse'],
  ['sow', 'sowed', 'sown/sowed', 'сіяти', 'sembrar'],
  ['spin', 'spun', 'spun', 'крутити', 'girar'],
  ['spit', 'spat/spit', 'spat/spit', 'плювати', 'escupir'],
  ['split', 'split', 'split', 'розколювати', 'dividir'],
  ['spread', 'spread', 'spread', 'поширювати', 'extender'],
  ['spring', 'sprang', 'sprung', 'стрибати', 'brotar, saltar'],
  ['sting', 'stung', 'stung', 'жалити', 'picar'],
  ['stink', 'stank', 'stunk', 'смердіти', 'apestar'],
  ['strike', 'struck', 'struck', 'вдаряти', 'golpear'],
  ['strive', 'strove', 'striven', 'прагнути', 'esforzarse'],
  ['swear', 'swore', 'sworn', 'клястися', 'jurar'],
  ['sweep', 'swept', 'swept', 'підмітати', 'barrer'],
  ['swing', 'swung', 'swung', 'гойдати', 'columpiar'],
  ['tear', 'tore', 'torn', 'рвати', 'rasgar'],
  ['thrust', 'thrust', 'thrust', 'штовхати', 'empujar'],
  ['tread', 'trod', 'trodden', 'ступати', 'pisar'],
  ['undergo', 'underwent', 'undergone', 'зазнавати', 'someterse a'],
  ['undertake', 'undertook', 'undertaken', 'братися за', 'emprender'],
  ['upset', 'upset', 'upset', 'засмучувати', 'molestar'],
  ['weave', 'wove', 'woven', 'ткати', 'tejer'],
  ['weep', 'wept', 'wept', 'плакати', 'llorar'],
  ['wind', 'wound', 'wound', 'намотувати, заводити', 'enrollar'],
  ['withdraw', 'withdrew', 'withdrawn', 'знімати, відкликати', 'retirar'],
  ['wring', 'wrung', 'wrung', 'викручувати', 'escurrir'],
  ['arise', 'arose', 'arisen', 'виникати', 'surgir'],
  ['awake', 'awoke', 'awoken', 'прокидатися', 'despertarse'],
  ['bear', 'bore', 'born/borne', 'нести, народжувати', 'soportar'],
  ['bid', 'bid', 'bid', 'пропонувати ціну', 'pujar'],
  ['forecast', 'forecast', 'forecast', 'прогнозувати', 'pronosticar'],
  ['stick', 'stuck', 'stuck', 'приклеювати', 'pegar'],
  // Rarer and compound verbs: only the "all" level plays these.
  ['mistake', 'mistook', 'mistaken', 'помилятися, плутати', 'confundir'],
  ['overtake', 'overtook', 'overtaken', 'обганяти', 'adelantar'],
  ['rewrite', 'rewrote', 'rewritten', 'переписувати', 'reescribir'],
  ['misunderstand', 'misunderstood', 'misunderstood', 'неправильно зрозуміти', 'malinterpretar'],
  ['withhold', 'withheld', 'withheld', 'утримувати, приховувати', 'retener'],
  ['withstand', 'withstood', 'withstood', 'витримувати', 'resistir'],
  ['uphold', 'upheld', 'upheld', 'підтримувати, відстоювати', 'mantener, defender'],
  ['undo', 'undid', 'undone', 'скасовувати, розв’язувати', 'deshacer'],
  ['overdo', 'overdid', 'overdone', 'перестаратися', 'exagerar'],
  ['oversleep', 'overslept', 'overslept', 'проспати', 'quedarse dormido'],
  ['overhear', 'overheard', 'overheard', 'підслухати', 'oír por casualidad'],
  ['outdo', 'outdid', 'outdone', 'перевершити', 'superar'],
  ['outgrow', 'outgrew', 'outgrown', 'вирости з', 'quedarse pequeño'],
  ['outrun', 'outran', 'outrun', 'обігнати', 'dejar atrás'],
  ['foretell', 'foretold', 'foretold', 'передрікати', 'predecir'],
  ['spill', 'spilt/spilled', 'spilt/spilled', 'розливати', 'derramar'],
  ['spoil', 'spoilt/spoiled', 'spoilt/spoiled', 'псувати', 'estropear'],
  ['shed', 'shed', 'shed', 'скидати, проливати', 'derramar, mudar'],
  ['fit', 'fit/fitted', 'fit/fitted', 'пасувати, підходити', 'encajar'],
  ['prove', 'proved', 'proven/proved', 'доводити', 'demostrar'],
  ['sew', 'sewed', 'sewn/sewed', 'шити', 'coser'],
  ['mow', 'mowed', 'mown/mowed', 'косити', 'cortar el césped'],
  ['speed', 'sped/speeded', 'sped/speeded', 'мчати', 'acelerar'],
  ['rid', 'rid', 'rid', 'позбавляти', 'librar'],
  ['wet', 'wet/wetted', 'wet/wetted', 'мочити', 'mojar'],
  ['lean', 'leant/leaned', 'leant/leaned', 'спиратися, нахилятися', 'apoyarse'],
  ['dwell', 'dwelt/dwelled', 'dwelt/dwelled', 'мешкати, зосереджуватися', 'morar'],
  ['knit', 'knit/knitted', 'knit/knitted', 'в’язати', 'tejer'],
  ['string', 'strung', 'strung', 'нанизувати', 'ensartar'],
  ['stride', 'strode', 'stridden', 'крокувати', 'dar zancadas'],
  ['swell', 'swelled', 'swollen/swelled', 'набрякати', 'hincharse'],
  ['thrive', 'thrived/throve', 'thrived/thriven', 'процвітати', 'prosperar'],
  ['forsake', 'forsook', 'forsaken', 'покидати', 'abandonar'],
  ['behold', 'beheld', 'beheld', 'узріти', 'contemplar'],
  ['abide', 'abode/abided', 'abode/abided', 'дотримуватися, терпіти', 'acatar'],
  ['wed', 'wed/wedded', 'wed/wedded', 'одружуватися', 'casarse'],
  ['slay', 'slew', 'slain', 'убивати', 'matar'],
  ['smite', 'smote', 'smitten', 'вражати', 'golpear'],
  ['cleave', 'cleft/clove', 'cleft/cloven', 'розколювати', 'hender'],
  ['hew', 'hewed', 'hewn/hewed', 'рубати', 'talar'],
  ['rend', 'rent', 'rent', 'роздирати', 'desgarrar'],
  ['beget', 'begot', 'begotten', 'породжувати', 'engendrar'],
  ['beseech', 'besought/beseeched', 'besought/beseeched', 'благати', 'suplicar'],
  ['befall', 'befell', 'befallen', 'спіткати', 'acontecer'],
  ['shear', 'sheared', 'shorn/sheared', 'стригти', 'esquilar'],
  ['sling', 'slung', 'slung', 'жбурляти, вішати через плече', 'lanzar'],
  ['slink', 'slunk', 'slunk', 'крастися', 'escabullirse'],
  ['slit', 'slit', 'slit', 'розрізати', 'rajar'],
  ['strew', 'strewed', 'strewn/strewed', 'розкидати', 'esparcir'],
  ['plead', 'pled/pleaded', 'pled/pleaded', 'благати, заявляти в суді', 'alegar'],
  ['partake', 'partook', 'partaken', 'брати участь', 'participar'],
  ['babysit', 'babysat', 'babysat', 'доглядати дитину', 'cuidar niños'],
  ['proofread', 'proofread', 'proofread', 'вичитувати', 'corregir pruebas'],
  ['input', 'input/inputted', 'input/inputted', 'вводити (дані)', 'introducir'],
  ['override', 'overrode', 'overridden', 'скасовувати, переважати', 'anular'],
  ['mislay', 'mislaid', 'mislaid', 'загубити, поклавши не туди', 'extraviar'],
  ['unwind', 'unwound', 'unwound', 'розмотувати, відпочивати', 'relajarse'],
  ['overthrow', 'overthrew', 'overthrown', 'скидати (владу)', 'derrocar'],
  ['sunburn', 'sunburnt/sunburned', 'sunburnt/sunburned', 'обгоріти на сонці', 'quemarse al sol'],
  ['overcast', 'overcast', 'overcast', 'затьмарювати', 'nublar'],
  ['forgo', 'forwent', 'forgone', 'відмовлятися від', 'renunciar'],
  ['inlay', 'inlaid', 'inlaid', 'інкрустувати', 'incrustar'],
  ['retell', 'retold', 'retold', 'переказувати', 'volver a contar'],
  ['rebuild', 'rebuilt', 'rebuilt', 'відбудовувати', 'reconstruir'],
  ['redo', 'redid', 'redone', 'переробляти', 'rehacer'],
  ['remake', 'remade', 'remade', 'переробляти, знімати рімейк', 'rehacer'],
  ['resell', 'resold', 'resold', 'перепродувати', 'revender'],
  ['repay', 'repaid', 'repaid', 'повертати борг', 'devolver'],
  ['outbid', 'outbid', 'outbid', 'перебити ціну', 'pujar más'],
  ['misspell', 'misspelt/misspelled', 'misspelt/misspelled', 'писати з помилкою', 'escribir mal'],
  ['handwrite', 'handwrote', 'handwritten', 'писати від руки', 'escribir a mano'],
]

const split = (forms: string) => forms.split('/')

export const VERBS: Verb[] = ROWS.filter((row, index) => ROWS.findIndex((other) => other[0] === row[0]) === index).map(([base, past, participle, uk, es]) => ({ base, past: split(past), participle: split(participle), uk, es }))

/** How many of the verbs each level plays: easy, usual, hard, and all of them with the rare ones. */
export const VERB_COUNTS = { easy: 40, normal: 90, hard: 150, all: VERBS.length } as const

export type VerbForm = 'past' | 'participle'
export type VerbMode = 'choice' | 'type' | 'truefalse' | 'sentence' | 'listen'
export const VERB_MODES: VerbMode[] = ['choice', 'type', 'truefalse', 'sentence', 'listen']

/** The verbs of a level, shuffled. */
export function verbsFor(count: number, random: () => number): Verb[] {
  return shuffle(VERBS.slice(0, count), random)
}

export function shuffle<T>(list: T[], random: () => number): T[] {
  const copy = [...list]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j]!, copy[i]!]
  }
  return copy
}

/** The regular-looking form a learner might guess: go → goed, stop → stopped, try → tried. */
export function regularized(base: string): string {
  if (base.endsWith('e')) return `${base}d`
  if (/[^aeiou]y$/.test(base)) return `${base.slice(0, -1)}ied`
  if (/^[^aeiou]*[aeiou][^aeiouwxy]$/.test(base)) return `${base}${base.at(-1)}ed`
  return `${base}ed`
}

/** Normalises an answer: lower case, single spaces, straight apostrophes. */
export function clean(text: string): string {
  return text.trim().toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, ' ')
}

export function accepts(forms: string[], answer: string): boolean {
  return forms.includes(clean(answer))
}

/**
 * Four choices for a form of a verb: the right one, the other form or the base when they differ,
 * the regular-looking guess, and forms of other verbs that look alike.
 */
export function choicesFor(verb: Verb, form: VerbForm, random: () => number): string[] {
  const right = verb[form][0]!
  const wrong = new Set<string>()
  const other = form === 'past' ? verb.participle : verb.past
  for (const candidate of [...other, verb.base, regularized(verb.base), `${verb.past[0]}ed`]) {
    if (!verb[form].includes(candidate)) wrong.add(candidate)
  }
  // Forms of verbs with the same first letter, then any.
  const alike = shuffle(VERBS.filter((v) => v !== verb && v.base[0] === verb.base[0]), random)
  for (const v of [...alike, ...shuffle(VERBS, random)]) {
    if (wrong.size >= 6) break
    const candidate = v[form][0]!
    if (!verb[form].includes(candidate)) wrong.add(candidate)
  }
  const picked = shuffle([...wrong], random).slice(0, 3)
  return shuffle([right, ...picked], random)
}

/** A statement for True or false: the three forms, right or with one form swapped for a wrong one. */
export function statementFor(verb: Verb, random: () => number): { past: string; participle: string; true: boolean } {
  if (random() < 0.5) return { past: verb.past[0]!, participle: verb.participle[0]!, true: true }
  const form: VerbForm = random() < 0.5 ? 'past' : 'participle'
  const choices = choicesFor(verb, form, random).filter((c) => !verb[form].includes(c))
  const wrong = choices[0] ?? regularized(verb.base)
  return form === 'past'
    ? { past: wrong, participle: verb.participle[0]!, true: false }
    : { past: verb.past[0]!, participle: wrong, true: false }
}

/** Sentence frames: the gap takes the past simple or the past participle. */
const PAST_FRAMES = ['Yesterday I ___ ({base}).', 'Last week she ___ ({base}).', 'Two days ago we ___ ({base}).', 'When he was young, he ___ ({base}) a lot.', 'They ___ ({base}) last night.']
const PARTICIPLE_FRAMES = ['I have just ___ ({base}).', 'She has never ___ ({base}) before.', 'Have you ever ___ ({base})?', 'We had already ___ ({base}) when they called.', 'It has been ___ ({base}) many times.']

/** A sentence with a gap for one of the verb's forms. "be" and its two pasts get a frame that fits. */
export function sentenceFor(verb: Verb, random: () => number): { text: string; form: VerbForm; answers: string[] } {
  const form: VerbForm = random() < 0.5 ? 'past' : 'participle'
  if (verb.base === 'be') {
    return form === 'past'
      ? { text: 'Yesterday I ___ (be) at home.', form, answers: ['was'] }
      : { text: 'I have ___ (be) here before.', form, answers: ['been'] }
  }
  const frames = form === 'past' ? PAST_FRAMES : PARTICIPLE_FRAMES
  const frame = frames[Math.floor(random() * frames.length)]!
  return { text: frame.replace('{base}', verb.base), form, answers: verb[form] }
}

/** Marks the words of a duel room as irregular verbs (see verbsForRoom / verbsFromRoom). */
const ROOM_MARK = 'irregular-verb'

/**
 * The verbs of a duel with friends, as room words: everyone in the room plays the same verbs in
 * the same order. A room holds 80 words at most, so it takes 60 of the level's verbs.
 */
export function verbsForRoom(count: number, random: () => number): Array<{ id: string; word: string; translation: string; pronunciation: string; examples: string; explanation: string; category: string }> {
  return verbsFor(count, random)
    .slice(0, 60)
    .map((verb) => ({ id: verb.base, word: verb.base, translation: `${verb.past.join('/')} · ${verb.participle.join('/')}`, pronunciation: '', examples: '', explanation: '', category: ROOM_MARK }))
}

/** The verbs of a duel room, in its order; null when the words aren't a duel's verbs. */
export function verbsFromRoom(words: ReadonlyArray<{ word: string; category?: string }>): Verb[] | null {
  if (!words.length || words.some((w) => w.category !== ROOM_MARK)) return null
  const byBase = new Map(VERBS.map((verb) => [verb.base, verb]))
  const list = words.map((w) => byBase.get(w.word)).filter((verb): verb is Verb => Boolean(verb))
  return list.length ? list : null
}
