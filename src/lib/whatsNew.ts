/**
 * "What's new": after each update with new features or improvements, a short list everyone sees
 * once on their next visit (bug fixes are not listed). Add the newest release at the top; its id
 * only has to be new. Someone opening Lexicove for the first time sees none of the old ones.
 */
export type Release = { id: string; items: Record<'uk' | 'en' | 'es', string[]> }

export const RELEASES: Release[] = [
  {
    id: '2026-12-19-feedback',
    items: {
      uk: ['Нова кнопка «Повідомити про проблему» в бічному меню та в «Ще». Опишіть помилку чи ідею, і скріншот екрана додасться сам, якщо захочете.'],
      en: ['New “Report a problem” button in the sidebar and under More: describe a bug or an idea, and a screenshot of the screen is attached if you want.'],
      es: ['Nuevo botón «Informar de un problema» en el menú lateral y en «Más»: describe un error o una idea y, si quieres, se adjunta una captura de la pantalla.'],
    },
  },
  {
    id: '2026-12-19-stats',
    items: {
      uk: [
        'Нова статистика: скляні картки з тим, як змінився кожен показник, плавний графік днів і кільце твого словника.',
        'М’які кольорові відсвіти на фоні всіх сторінок.',
        'У «Збери пари» штраф +3 с за помилку видно одразу на таймері.',
        'З пробного уроку можна вийти на будь-якому кроці.',
      ],
      en: [
        'New statistics: glass cards that show how each figure moved, a smooth line of your days and a ring of your vocabulary.',
        'Soft coloured glows behind every page.',
        'In Match the pairs the +3 s penalty for a mistake shows on the timer right away.',
        'You can leave the trial lesson at any step.',
      ],
      es: [
        'Nuevas estadísticas: tarjetas de cristal con cómo cambió cada cifra, una línea suave de tus días y un anillo de tu vocabulario.',
        'Suaves destellos de color detrás de todas las páginas.',
        'En Empareja, la penalización de +3 s por error se ve en el temporizador al instante.',
        'Puedes salir de la lección de prueba en cualquier paso.',
      ],
    },
  },
  {
    id: '2026-12-19',
    items: {
      uk: [
        'Кожне слово має рівень A1–C2: його ставить Gemini, а в Notion він з’являється в колонці Level.',
        'Свої групи слів: у «Вибрати слова» збережи слова як групу й грай чи вчи тільки її.',
        'Урок дня можна зосередити на одному рівні чи групі, а питати слово → переклад, навпаки або навпереміну.',
        'Турнірні таблиці в настільних іграх: порівнюй перемоги над ботами й друзями.',
        'Озвучка слів починається помітно швидше.',
      ],
      en: [
        'Every word has a level, A1–C2: Gemini sets it, and in Notion it shows in a Level column.',
        'Your own word groups: in “Pick words” save words as a group, then play or learn just that group.',
        'The lesson of the day can keep to one level or group, and ask word → translation, the other way, or both by turns.',
        'Standings in the board games: compare your wins over bots and friends.',
        'Words are read aloud noticeably sooner.',
      ],
      es: [
        'Cada palabra tiene un nivel, A1–C2: lo pone Gemini, y en Notion aparece en una columna Level.',
        'Tus propios grupos de palabras: en «Elegir palabras» guarda palabras como grupo y juega o aprende solo ese grupo.',
        'La lección del día puede centrarse en un nivel o grupo, y preguntar palabra → traducción, al revés o alternando.',
        'Clasificaciones en los juegos de mesa: compara tus victorias contra bots y amigos.',
        'Las palabras se leen en voz alta bastante antes.',
      ],
    },
  },
]

const SEEN = 'lexicove-news-seen'

/** The releases this person hasn't seen yet, newest first (none on a first visit). */
export function unseenReleases(returning: boolean, storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage): Release[] {
  const seen = storage.getItem(SEEN)
  // Someone who has been here before but never saw a notice gets the newest one.
  if (!seen && returning) return RELEASES.slice(0, 1)
  if (!seen) {
    // A first visit: everything so far is simply how Lexicove is.
    storage.setItem(SEEN, RELEASES[0]?.id ?? '')
    return []
  }
  const index = RELEASES.findIndex((r) => r.id === seen)
  return (index < 0 ? RELEASES : RELEASES.slice(0, index)).slice(0, 3)
}

export function markNewsSeen(storage: Pick<Storage, 'setItem'> = localStorage) {
  storage.setItem(SEEN, RELEASES[0]?.id ?? '')
}
