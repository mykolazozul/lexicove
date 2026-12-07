import type { TargetLang } from '../lib/target'

/**
 * A small flag for a learning language. Drawn here because Windows shows flag emoji as two
 * letters ("GB", "DE") instead of a flag.
 */
export function LangFlag({ lang, className = 'h-5 w-7' }: { lang: TargetLang; className?: string }) {
  return (
    <svg viewBox="0 0 30 20" className={`${className} shrink-0 overflow-hidden rounded-[3px] ring-1 ring-black/10`} aria-hidden="true">
      {lang === 'es' && (
        <>
          <rect width="30" height="20" fill="#AA151B" />
          <rect y="5" width="30" height="10" fill="#F1BF00" />
        </>
      )}
      {lang === 'de' && (
        <>
          <rect width="30" height="20" fill="#000" />
          <rect y="6.67" width="30" height="6.67" fill="#DD0000" />
          <rect y="13.33" width="30" height="6.67" fill="#FFCE00" />
        </>
      )}
      {/* English: American English first, so the American flag. */}
      {lang === 'en' && (
        <>
          <rect width="30" height="20" fill="#fff" />
          <rect y="0.000" width="30" height="1.538" fill="#B22234" />
          <rect y="3.077" width="30" height="1.538" fill="#B22234" />
          <rect y="6.154" width="30" height="1.538" fill="#B22234" />
          <rect y="9.231" width="30" height="1.538" fill="#B22234" />
          <rect y="12.308" width="30" height="1.538" fill="#B22234" />
          <rect y="15.385" width="30" height="1.538" fill="#B22234" />
          <rect y="18.462" width="30" height="1.538" fill="#B22234" />
          <rect width="13" height="10.769" fill="#3C3B6E" />
          <g fill="#fff"><circle cx="1.10" cy="1.10" r="0.42" /><circle cx="3.20" cy="1.10" r="0.42" /><circle cx="5.30" cy="1.10" r="0.42" /><circle cx="7.40" cy="1.10" r="0.42" /><circle cx="9.50" cy="1.10" r="0.42" /><circle cx="11.60" cy="1.10" r="0.42" /><circle cx="2.15" cy="3.05" r="0.42" /><circle cx="4.25" cy="3.05" r="0.42" /><circle cx="6.35" cy="3.05" r="0.42" /><circle cx="8.45" cy="3.05" r="0.42" /><circle cx="10.55" cy="3.05" r="0.42" /><circle cx="1.10" cy="5.00" r="0.42" /><circle cx="3.20" cy="5.00" r="0.42" /><circle cx="5.30" cy="5.00" r="0.42" /><circle cx="7.40" cy="5.00" r="0.42" /><circle cx="9.50" cy="5.00" r="0.42" /><circle cx="11.60" cy="5.00" r="0.42" /><circle cx="2.15" cy="6.95" r="0.42" /><circle cx="4.25" cy="6.95" r="0.42" /><circle cx="6.35" cy="6.95" r="0.42" /><circle cx="8.45" cy="6.95" r="0.42" /><circle cx="10.55" cy="6.95" r="0.42" /><circle cx="1.10" cy="8.90" r="0.42" /><circle cx="3.20" cy="8.90" r="0.42" /><circle cx="5.30" cy="8.90" r="0.42" /><circle cx="7.40" cy="8.90" r="0.42" /><circle cx="9.50" cy="8.90" r="0.42" /><circle cx="11.60" cy="8.90" r="0.42" /></g>
        </>
      )}
    </svg>
  )
}
