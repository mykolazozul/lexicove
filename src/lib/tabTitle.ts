// The browser tab says which page is open ("Words · Lexicove"), not just "Lexicove" everywhere.
import i18n from './i18n'

const SECTIONS: Array<[string, string]> = [
  ['/learn', 'nav.learn'],
  ['/quest', 'nav.reader'],
  ['/listen', 'nav.reader'],
  ['/vocab', 'vocab.title'],
  ['/words', 'nav.words'],
  ['/reader', 'nav.reader'],
  ['/focus', 'nav.focus'],
  ['/games', 'nav.games'],
  ['/board', 'nav.games'],
  ['/play', 'nav.games'],
  ['/duel', 'nav.games'],
  ['/stats', 'nav.stats'],
  ['/shop', 'nav.shop'],
  ['/community', 'nav.community'],
  ['/decks', 'nav.community'],
  ['/people', 'nav.community'],
  ['/chats', 'nav.chats'],
  ['/profile', 'nav.profile'],
  ['/settings', 'nav.settings'],
  ['/welcome', 'welcome.cardTitle'],
  ['/about', 'about.title'],
  ['/privacy', 'legal.privacy.title'],
  ['/terms', 'legal.terms.title'],
  ['/rules', 'legal.rules.title'],
]

export function tabTitle(pathname: string): string {
  if (pathname === '/') return 'Lexicove'
  const found = SECTIONS.find(([path]) => pathname === path || pathname.startsWith(`${path}/`))
  if (!found) return `${i18n.t('notFound.title')} · Lexicove`
  if (found[0] === '/about') return i18n.t('about.title')
  const name = i18n.t(found[1], { defaultValue: '' })
  return name ? `${name} · Lexicove` : 'Lexicove'
}

/** Routes a guest may be sent to sign in for; any other path is a real "not found". */
export function knownPath(pathname: string): boolean {
  return pathname === '/' || SECTIONS.some(([path]) => pathname === path || pathname.startsWith(`${path}/`)) || pathname.startsWith('/notion/') || pathname.startsWith('/admin')
}
