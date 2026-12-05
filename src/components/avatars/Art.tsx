import { useId, type ReactNode } from 'react'

// Drawn avatars for the shop: one set of characters in one style (a soft light from the top
// left, two tones per surface, eyes with a highlight, a round backdrop of their own colour).
// Pure SVG, so they stay sharp at every size and weigh almost nothing.

type Palette = { bg: [string, string] }

function Frame({ bg, children, label }: Palette & { children: ReactNode; label: string }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg viewBox="0 0 100 100" role="img" aria-label={label} className="block size-full">
      <defs>
        <radialGradient id={`bg${id}`} cx="35%" cy="28%" r="85%">
          <stop offset="0" stopColor={bg[0]} />
          <stop offset="1" stopColor={bg[1]} />
        </radialGradient>
        <radialGradient id={`gl${id}`} cx="30%" cy="20%" r="60%">
          <stop offset="0" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <clipPath id={`cl${id}`}>
          <circle cx="50" cy="50" r="50" />
        </clipPath>
      </defs>
      <g clipPath={`url(#cl${id})`}>
        <rect width="100" height="100" fill={`url(#bg${id})`} />
        <ellipse cx="50" cy="96" rx="36" ry="8" fill="#000" opacity="0.18" />
        {children}
        <rect width="100" height="100" fill={`url(#gl${id})`} />
      </g>
    </svg>
  )
}

/** Two eyes with a highlight each, at the given centres. */
function Eyes({ y, dx = 11, r = 4.2, x = 50, color = '#1f1630' }: { y: number; dx?: number; r?: number; x?: number; color?: string }) {
  return (
    <g>
      {[x - dx, x + dx].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy={y} r={r} fill={color} />
          <circle cx={cx - r * 0.32} cy={y - r * 0.38} r={r * 0.36} fill="#fff" />
          <circle cx={cx + r * 0.3} cy={y + r * 0.3} r={r * 0.14} fill="#fff" opacity="0.8" />
        </g>
      ))}
    </g>
  )
}

function Cheeks({ y, dx = 18, x = 50, color = '#ff7a90' }: { y: number; dx?: number; x?: number; color?: string }) {
  return (
    <g opacity="0.55">
      <ellipse cx={x - dx} cy={y} rx="4.5" ry="2.8" fill={color} />
      <ellipse cx={x + dx} cy={y} rx="4.5" ry="2.8" fill={color} />
    </g>
  )
}

const Fox = () => (
  <Frame bg={['#ffd7a8', '#f0713c']} label="Fox">
    <path d="M26 30 L33 8 L44 26 Z" fill="#e8622a" />
    <path d="M74 30 L67 8 L56 26 Z" fill="#e8622a" />
    <path d="M30 27 L34 14 L40 25 Z" fill="#3b2320" />
    <path d="M70 27 L66 14 L60 25 Z" fill="#3b2320" />
    <path d="M20 46 C20 28 34 20 50 20 C66 20 80 28 80 46 C80 62 66 76 50 82 C34 76 20 62 20 46 Z" fill="#f07a36" />
    <path d="M50 82 C40 78 30 70 26 58 C34 62 42 60 50 66 C58 60 66 62 74 58 C70 70 60 78 50 82 Z" fill="#fff6ec" />
    <path d="M24 44 C30 36 40 34 46 40 C40 44 32 46 24 44 Z" fill="#ff9450" opacity="0.6" />
    <Eyes y={47} dx={12} />
    <ellipse cx="50" cy="63" rx="4" ry="3" fill="#2a1a1a" />
    <path d="M46 68 Q50 71 54 68" stroke="#2a1a1a" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    <path d="M18 100 C22 86 34 82 50 82 C66 82 78 86 82 100 Z" fill="#e8622a" />
    <path d="M40 100 C42 90 46 86 50 86 C54 86 58 90 60 100 Z" fill="#fff6ec" />
  </Frame>
)

const Cat = () => (
  <Frame bg={['#d9d4ff', '#7b6cf6']} label="Cat">
    <path d="M24 38 L26 12 L44 28 Z" fill="#545a74" />
    <path d="M76 38 L74 12 L56 28 Z" fill="#545a74" />
    <path d="M28 32 L29 18 L39 28 Z" fill="#ffb3c0" />
    <path d="M72 32 L71 18 L61 28 Z" fill="#ffb3c0" />
    <ellipse cx="50" cy="52" rx="31" ry="28" fill="#646b88" />
    <path d="M38 26 L40 36 M50 24 L50 35 M62 26 L60 36" stroke="#4a4f66" strokeWidth="3" strokeLinecap="round" />
    <ellipse cx="50" cy="64" rx="15" ry="11" fill="#eef0f8" />
    <Eyes y={50} dx={12} r={4.8} color="#13301c" />
    <path d="M47 59 L53 59 L50 62.5 Z" fill="#ff8fa3" />
    <path d="M50 62.5 Q47 67 43 65 M50 62.5 Q53 67 57 65" stroke="#3a3f55" strokeWidth="1.5" fill="none" strokeLinecap="round" />
    <path d="M30 60 L16 57 M30 64 L17 66 M70 60 L84 57 M70 64 L83 66" stroke="#eef0f8" strokeWidth="1.2" strokeLinecap="round" opacity="0.85" />
    <Cheeks y={60} dx={19} />
    <path d="M20 100 C24 86 36 80 50 80 C64 80 76 86 80 100 Z" fill="#545a74" />
  </Frame>
)

const Panda = () => (
  <Frame bg={['#dff7d6', '#4fbf73']} label="Panda">
    <circle cx="25" cy="27" r="11" fill="#20222b" />
    <circle cx="75" cy="27" r="11" fill="#20222b" />
    <ellipse cx="50" cy="52" rx="32" ry="29" fill="#fbfbfd" />
    <ellipse cx="38" cy="49" rx="9" ry="11" transform="rotate(-25 38 49)" fill="#20222b" />
    <ellipse cx="62" cy="49" rx="9" ry="11" transform="rotate(25 62 49)" fill="#20222b" />
    <Eyes y={49} dx={12} r={3.6} color="#0d0d12" />
    <ellipse cx="50" cy="61" rx="4.5" ry="3.2" fill="#20222b" />
    <path d="M45 66 Q50 70 55 66" stroke="#20222b" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    <Cheeks y={62} dx={20} color="#ff9fb0" />
    <path d="M18 100 C22 86 34 80 50 80 C66 80 78 86 82 100 Z" fill="#20222b" />
    <path d="M36 100 C38 90 44 84 50 84 C56 84 62 90 64 100 Z" fill="#fbfbfd" />
  </Frame>
)

const Penguin = () => (
  <Frame bg={['#c9ecff', '#3b82f6']} label="Penguin">
    <path d="M22 58 C22 34 34 20 50 20 C66 20 78 34 78 58 C78 80 66 92 50 92 C34 92 22 80 22 58 Z" fill="#1e2a44" />
    <path d="M30 58 C30 42 38 32 50 34 C62 32 70 42 70 58 C70 76 62 88 50 88 C38 88 30 76 30 58 Z" fill="#fbfdff" />
    <path d="M34 40 C38 34 44 32 50 36 C56 32 62 34 66 40 C60 42 56 40 50 44 C44 40 40 42 34 40 Z" fill="#1e2a44" />
    <Eyes y={47} dx={9} r={3.8} />
    <path d="M44 55 L56 55 L50 62 Z" fill="#ffb02e" />
    <path d="M44 55 L56 55 L50 58 Z" fill="#ffc861" />
    <Cheeks y={58} dx={15} />
    <path d="M14 100 C18 88 30 84 40 86 L60 86 C70 84 82 88 86 100 Z" fill="#1e2a44" />
  </Frame>
)

const Bunny = () => (
  <Frame bg={['#ffe1ee', '#f472b6']} label="Bunny">
    <ellipse cx="38" cy="20" rx="7" ry="20" transform="rotate(-10 38 20)" fill="#f7f2f6" />
    <ellipse cx="62" cy="20" rx="7" ry="20" transform="rotate(10 62 20)" fill="#f7f2f6" />
    <ellipse cx="38" cy="21" rx="3.4" ry="14" transform="rotate(-10 38 21)" fill="#ffb3cb" />
    <ellipse cx="62" cy="21" rx="3.4" ry="14" transform="rotate(10 62 21)" fill="#ffb3cb" />
    <ellipse cx="50" cy="57" rx="28" ry="25" fill="#f7f2f6" />
    <Eyes y={54} dx={11} r={4.4} color="#2b1830" />
    <ellipse cx="50" cy="63" rx="3.4" ry="2.6" fill="#ff8fb2" />
    <path d="M50 65.5 L50 68 M50 68 Q46 71 43 69 M50 68 Q54 71 57 69" stroke="#6b4b5e" strokeWidth="1.4" fill="none" strokeLinecap="round" />
    <rect x="46.5" y="69" width="7" height="5" rx="1.5" fill="#fff" stroke="#e6d9e2" strokeWidth="0.8" />
    <Cheeks y={64} dx={18} />
    <path d="M22 100 C26 88 38 82 50 82 C62 82 74 88 78 100 Z" fill="#efe4ec" />
  </Frame>
)

const Frog = () => (
  <Frame bg={['#f3ffd1', '#86c440']} label="Frog">
    <ellipse cx="50" cy="60" rx="34" ry="24" fill="#5dbb46" />
    <circle cx="34" cy="38" r="12" fill="#5dbb46" />
    <circle cx="66" cy="38" r="12" fill="#5dbb46" />
    <circle cx="34" cy="38" r="8" fill="#fff" />
    <circle cx="66" cy="38" r="8" fill="#fff" />
    <Eyes y={39} dx={16} r={4.4} color="#14261a" />
    <ellipse cx="50" cy="66" rx="24" ry="13" fill="#8fd46c" opacity="0.55" />
    <path d="M30 60 Q50 74 70 60" stroke="#21451c" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    <Cheeks y={60} dx={25} />
    <circle cx="44" cy="52" r="1.2" fill="#21451c" />
    <circle cx="56" cy="52" r="1.2" fill="#21451c" />
    <path d="M16 100 C20 88 32 82 50 82 C68 82 80 88 84 100 Z" fill="#4aa23a" />
  </Frame>
)

const Owl = () => (
  <Frame bg={['#e7d8ff', '#6d28d9']} label="Owl">
    <path d="M24 30 L30 14 L40 26 Z M76 30 L70 14 L60 26 Z" fill="#7b4a2a" />
    <path d="M20 60 C20 36 32 22 50 22 C68 22 80 36 80 60 C80 82 66 94 50 94 C34 94 20 82 20 60 Z" fill="#9b6236" />
    <path d="M36 70 C40 64 46 64 50 70 C54 64 60 64 64 70 C60 76 54 76 50 82 C46 76 40 76 36 70 Z" fill="#e8c9a0" />
    <path d="M38 76 Q44 74 46 78 M54 78 Q56 74 62 76" stroke="#b98b5c" strokeWidth="1.2" fill="none" />
    <circle cx="37" cy="47" r="12.5" fill="#f6e3c4" />
    <circle cx="63" cy="47" r="12.5" fill="#f6e3c4" />
    <circle cx="37" cy="47" r="7.5" fill="#ffb12e" />
    <circle cx="63" cy="47" r="7.5" fill="#ffb12e" />
    <Eyes y={47} dx={13} r={4.4} color="#1a1020" />
    <path d="M46 56 L54 56 L50 63 Z" fill="#f08a24" />
    <path d="M25 34 Q37 28 47 36 M75 34 Q63 28 53 36" stroke="#5b3518" strokeWidth="3" fill="none" strokeLinecap="round" />
  </Frame>
)

const Bear = () => (
  <Frame bg={['#ffe7c2', '#c2773a']} label="Bear">
    <circle cx="26" cy="28" r="11" fill="#8a5a36" />
    <circle cx="74" cy="28" r="11" fill="#8a5a36" />
    <circle cx="26" cy="28" r="6" fill="#d8a77a" />
    <circle cx="74" cy="28" r="6" fill="#d8a77a" />
    <ellipse cx="50" cy="54" rx="32" ry="29" fill="#9a6640" />
    <ellipse cx="50" cy="64" rx="15" ry="12" fill="#e3bb91" />
    <Eyes y={50} dx={12} r={4.2} />
    <ellipse cx="50" cy="60" rx="5.5" ry="4" fill="#2a1810" />
    <path d="M50 64 L50 67 M44 67 Q50 72 56 67" stroke="#2a1810" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    <Cheeks y={61} dx={21} />
    <path d="M18 100 C22 86 34 80 50 80 C66 80 78 86 82 100 Z" fill="#8a5a36" />
  </Frame>
)

const Robot = () => (
  <Frame bg={['#cff7ff', '#0891b2']} label="Robot">
    <line x1="50" y1="12" x2="50" y2="24" stroke="#9aa6b8" strokeWidth="2.5" />
    <circle cx="50" cy="11" r="4.5" fill="#ff5a7a" />
    <circle cx="48.6" cy="9.6" r="1.4" fill="#fff" opacity="0.8" />
    <rect x="20" y="24" width="60" height="50" rx="14" fill="#dfe6f0" />
    <rect x="20" y="24" width="60" height="12" rx="6" fill="#fff" opacity="0.5" />
    <rect x="14" y="42" width="8" height="16" rx="3" fill="#9aa6b8" />
    <rect x="78" y="42" width="8" height="16" rx="3" fill="#9aa6b8" />
    <rect x="28" y="38" width="44" height="26" rx="10" fill="#1b2335" />
    <circle cx="40" cy="50" r="5.5" fill="#43e6ff" />
    <circle cx="60" cy="50" r="5.5" fill="#43e6ff" />
    <circle cx="38.5" cy="48.5" r="1.8" fill="#fff" />
    <circle cx="58.5" cy="48.5" r="1.8" fill="#fff" />
    <path d="M42 59 Q50 63 58 59" stroke="#43e6ff" strokeWidth="2" fill="none" strokeLinecap="round" />
    <rect x="22" y="80" width="56" height="30" rx="10" fill="#c7d1df" />
    <rect x="42" y="86" width="16" height="7" rx="2" fill="#1b2335" />
    <circle cx="46" cy="89.5" r="1.4" fill="#ff5a7a" />
    <circle cx="51" cy="89.5" r="1.4" fill="#ffd23f" />
    <circle cx="56" cy="89.5" r="1.4" fill="#43e6ff" />
  </Frame>
)

const Astronaut = () => (
  <Frame bg={['#5b4bd6', '#0b1030']} label="Astronaut">
    {[[18, 20], [82, 16], [12, 62], [88, 70], [70, 8]].map(([x, y]) => (
      <circle key={`${x}-${y}`} cx={x} cy={y} r="1.2" fill="#fff" opacity="0.8" />
    ))}
    <circle cx="80" cy="30" r="7" fill="#ffb86b" />
    <path d="M73 30 Q80 26 87 30" stroke="#e0915a" strokeWidth="1.2" fill="none" />
    <circle cx="50" cy="50" r="30" fill="#f4f6fb" />
    <circle cx="50" cy="50" r="30" fill="none" stroke="#c9d1e3" strokeWidth="2" />
    <rect x="28" y="36" width="44" height="30" rx="15" fill="#20264a" />
    <rect x="28" y="36" width="44" height="30" rx="15" fill="url(#visor)" opacity="0" />
    <path d="M33 44 Q40 38 50 39" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.5" />
    <Eyes y={52} dx={9} r={3.6} color="#ffffff" />
    <path d="M45 59 Q50 62 55 59" stroke="#ffffff" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    <rect x="18" y="44" width="6" height="12" rx="2" fill="#c9d1e3" />
    <rect x="76" y="44" width="6" height="12" rx="2" fill="#c9d1e3" />
    <path d="M18 100 C22 86 34 80 50 80 C66 80 78 86 82 100 Z" fill="#e9edf6" />
    <rect x="40" y="86" width="20" height="9" rx="3" fill="#ff7a59" />
    <circle cx="45" cy="90.5" r="1.6" fill="#fff" />
  </Frame>
)

const Octopus = () => (
  <Frame bg={['#ffd6f5', '#a21caf']} label="Octopus">
    {[18, 30, 42, 58, 70, 82].map((x, i) => (
      <path key={x} d={`M${x} 66 C${x - 6} 80 ${x + 6} 88 ${x + (i % 2 ? 6 : -6)} 98`} stroke="#c13fb0" strokeWidth="8" fill="none" strokeLinecap="round" />
    ))}
    <path d="M18 56 C18 30 32 16 50 16 C68 16 82 30 82 56 C82 66 72 72 50 72 C28 72 18 66 18 56 Z" fill="#d94cc6" />
    <path d="M28 30 C34 22 42 20 48 22" stroke="#f08ae2" strokeWidth="4" fill="none" strokeLinecap="round" />
    <circle cx="36" cy="44" r="2.6" fill="#f08ae2" opacity="0.7" />
    <circle cx="66" cy="38" r="2" fill="#f08ae2" opacity="0.7" />
    <circle cx="38" cy="50" r="7.5" fill="#fff" />
    <circle cx="62" cy="50" r="7.5" fill="#fff" />
    <Eyes y={51} dx={12} r={4.4} color="#2a0f2a" />
    <path d="M44 62 Q50 66 56 62" stroke="#5a1650" strokeWidth="1.8" fill="none" strokeLinecap="round" />
    <Cheeks y={60} dx={21} color="#ff8fc5" />
  </Frame>
)

const Dragon = () => (
  <Frame bg={['#ffd38a', '#b91c1c']} label="Dragon">
    <path d="M14 46 C6 30 12 16 24 14 C22 24 26 32 32 36 Z" fill="#7c2d12" />
    <path d="M86 46 C94 30 88 16 76 14 C78 24 74 32 68 36 Z" fill="#7c2d12" />
    <path d="M34 26 L30 6 L42 22 Z M66 26 L70 6 L58 22 Z" fill="#fde68a" />
    <path d="M22 54 C22 34 34 22 50 22 C66 22 78 34 78 54 C78 70 68 80 50 80 C32 80 22 70 22 54 Z" fill="#16a34a" />
    <path d="M40 22 L44 14 L48 22 M52 22 L56 14 L60 22" fill="#fde68a" />
    <path d="M30 64 C34 76 42 82 50 82 C58 82 66 76 70 64 C64 70 56 72 50 72 C44 72 36 70 30 64 Z" fill="#bbf7d0" />
    <ellipse cx="38" cy="48" rx="8" ry="7.5" fill="#fef08a" />
    <ellipse cx="62" cy="48" rx="8" ry="7.5" fill="#fef08a" />
    <ellipse cx="38" cy="48.5" rx="2.4" ry="5.6" fill="#1a1a1a" />
    <ellipse cx="62" cy="48.5" rx="2.4" ry="5.6" fill="#1a1a1a" />
    <circle cx="36.5" cy="45.5" r="1.4" fill="#fff" />
    <circle cx="60.5" cy="45.5" r="1.4" fill="#fff" />
    <ellipse cx="45" cy="64" rx="2" ry="1.4" fill="#14532d" />
    <ellipse cx="55" cy="64" rx="2" ry="1.4" fill="#14532d" />
    <path d="M40 70 Q50 76 60 70" stroke="#14532d" strokeWidth="1.8" fill="none" strokeLinecap="round" />
    <path d="M44 71 L46 75 L48 71.8 M56 71 L54 75 L52 71.8" fill="#fff" />
    <path d="M30 36 Q38 32 46 38" stroke="#15803d" strokeWidth="3" fill="none" strokeLinecap="round" />
    <path d="M70 36 Q62 32 54 38" stroke="#15803d" strokeWidth="3" fill="none" strokeLinecap="round" />
    <path d="M18 100 C22 88 34 82 50 82 C66 82 78 88 82 100 Z" fill="#15803d" />
  </Frame>
)

/** Every drawn avatar by the name its shop item keeps in data.art. */
export const AVATAR_ART: Record<string, () => ReactNode> = {
  fox: Fox,
  cat: Cat,
  panda: Panda,
  penguin: Penguin,
  bunny: Bunny,
  frog: Frog,
  owl: Owl,
  bear: Bear,
  robot: Robot,
  astronaut: Astronaut,
  octopus: Octopus,
  dragon: Dragon,
}
