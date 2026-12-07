import type { ComponentType, ReactNode } from 'react'
import type { IconProps } from '@phosphor-icons/react'
import { AlienIcon } from '@phosphor-icons/react/dist/csr/Alien'
import { ArrowsClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowsClockwise'
import { BalloonIcon } from '@phosphor-icons/react/dist/csr/Balloon'
import { BarbellIcon } from '@phosphor-icons/react/dist/csr/Barbell'
import { BellIcon } from '@phosphor-icons/react/dist/csr/Bell'
import { BellSlashIcon } from '@phosphor-icons/react/dist/csr/BellSlash'
import { BookIcon } from '@phosphor-icons/react/dist/csr/Book'
import { BookOpenIcon } from '@phosphor-icons/react/dist/csr/BookOpen'
import { BooksIcon } from '@phosphor-icons/react/dist/csr/Books'
import { BrainIcon } from '@phosphor-icons/react/dist/csr/Brain'
import { BriefcaseIcon } from '@phosphor-icons/react/dist/csr/Briefcase'
import { CalendarIcon } from '@phosphor-icons/react/dist/csr/Calendar'
import { CameraIcon } from '@phosphor-icons/react/dist/csr/Camera'
import { CardsIcon } from '@phosphor-icons/react/dist/csr/Cards'
import { ChartLineUpIcon } from '@phosphor-icons/react/dist/csr/ChartLineUp'
import { ChatsCircleIcon } from '@phosphor-icons/react/dist/csr/ChatsCircle'
import { CheckCircleIcon } from '@phosphor-icons/react/dist/csr/CheckCircle'
import { CircleIcon } from '@phosphor-icons/react/dist/csr/Circle'
import { ClockIcon } from '@phosphor-icons/react/dist/csr/Clock'
import { CloudRainIcon } from '@phosphor-icons/react/dist/csr/CloudRain'
import { CloudSunIcon } from '@phosphor-icons/react/dist/csr/CloudSun'
import { CoinsIcon } from '@phosphor-icons/react/dist/csr/Coins'
import { CompassIcon } from '@phosphor-icons/react/dist/csr/Compass'
import { ConfettiIcon } from '@phosphor-icons/react/dist/csr/Confetti'
import { CrownIcon } from '@phosphor-icons/react/dist/csr/Crown'
import { DetectiveIcon } from '@phosphor-icons/react/dist/csr/Detective'
import { DeviceMobileIcon } from '@phosphor-icons/react/dist/csr/DeviceMobile'
import { DiamondIcon } from '@phosphor-icons/react/dist/csr/Diamond'
import { DownloadSimpleIcon } from '@phosphor-icons/react/dist/csr/DownloadSimple'
import { EarIcon } from '@phosphor-icons/react/dist/csr/Ear'
import { EyesIcon } from '@phosphor-icons/react/dist/csr/Eyes'
import { FileTextIcon } from '@phosphor-icons/react/dist/csr/FileText'
import { FilmSlateIcon } from '@phosphor-icons/react/dist/csr/FilmSlate'
import { FireIcon } from '@phosphor-icons/react/dist/csr/Fire'
import { FoldersIcon } from '@phosphor-icons/react/dist/csr/Folders'
import { ForkKnifeIcon } from '@phosphor-icons/react/dist/csr/ForkKnife'
import { GameControllerIcon } from '@phosphor-icons/react/dist/csr/GameController'
import { GlobeIcon } from '@phosphor-icons/react/dist/csr/Globe'
import { GraduationCapIcon } from '@phosphor-icons/react/dist/csr/GraduationCap'
import { HandHeartIcon } from '@phosphor-icons/react/dist/csr/HandHeart'
import { HandWavingIcon } from '@phosphor-icons/react/dist/csr/HandWaving'
import { HandsClappingIcon } from '@phosphor-icons/react/dist/csr/HandsClapping'
import { HandsPrayingIcon } from '@phosphor-icons/react/dist/csr/HandsPraying'
import { HandshakeIcon } from '@phosphor-icons/react/dist/csr/Handshake'
import { HeadphonesIcon } from '@phosphor-icons/react/dist/csr/Headphones'
import { HeartIcon } from '@phosphor-icons/react/dist/csr/Heart'
import { HourglassIcon } from '@phosphor-icons/react/dist/csr/Hourglass'
import { HouseIcon } from '@phosphor-icons/react/dist/csr/House'
import { KeyboardIcon } from '@phosphor-icons/react/dist/csr/Keyboard'
import { LaptopIcon } from '@phosphor-icons/react/dist/csr/Laptop'
import { LeafIcon } from '@phosphor-icons/react/dist/csr/Leaf'
import { LightbulbIcon } from '@phosphor-icons/react/dist/csr/Lightbulb'
import { LightningIcon } from '@phosphor-icons/react/dist/csr/Lightning'
import { LinkIcon } from '@phosphor-icons/react/dist/csr/Link'
import { LockIcon } from '@phosphor-icons/react/dist/csr/Lock'
import { MagnifyingGlassIcon } from '@phosphor-icons/react/dist/csr/MagnifyingGlass'
import { MapTrifoldIcon } from '@phosphor-icons/react/dist/csr/MapTrifold'
import { MedalIcon } from '@phosphor-icons/react/dist/csr/Medal'
import { MedalMilitaryIcon } from '@phosphor-icons/react/dist/csr/MedalMilitary'
import { MountainsIcon } from '@phosphor-icons/react/dist/csr/Mountains'
import { MouseIcon } from '@phosphor-icons/react/dist/csr/Mouse'
import { NoteIcon } from '@phosphor-icons/react/dist/csr/Note'
import { PaletteIcon } from '@phosphor-icons/react/dist/csr/Palette'
import { PaperclipIcon } from '@phosphor-icons/react/dist/csr/Paperclip'
import { PathIcon } from '@phosphor-icons/react/dist/csr/Path'
import { PawPrintIcon } from '@phosphor-icons/react/dist/csr/PawPrint'
import { PencilSimpleIcon } from '@phosphor-icons/react/dist/csr/PencilSimple'
import { PersonSimpleRunIcon } from '@phosphor-icons/react/dist/csr/PersonSimpleRun'
import { PlantIcon } from '@phosphor-icons/react/dist/csr/Plant'
import { PlayIcon } from '@phosphor-icons/react/dist/csr/Play'
import { PuzzlePieceIcon } from '@phosphor-icons/react/dist/csr/PuzzlePiece'
import { PushPinIcon } from '@phosphor-icons/react/dist/csr/PushPin'
import { QuestionIcon } from '@phosphor-icons/react/dist/csr/Question'
import { RainbowIcon } from '@phosphor-icons/react/dist/csr/Rainbow'
import { RobotIcon } from '@phosphor-icons/react/dist/csr/Robot'
import { RocketIcon } from '@phosphor-icons/react/dist/csr/Rocket'
import { SealCheckIcon } from '@phosphor-icons/react/dist/csr/SealCheck'
import { ShieldIcon } from '@phosphor-icons/react/dist/csr/Shield'
import { ShoppingBagIcon } from '@phosphor-icons/react/dist/csr/ShoppingBag'
import { ShuffleIcon } from '@phosphor-icons/react/dist/csr/Shuffle'
import { SnowflakeIcon } from '@phosphor-icons/react/dist/csr/Snowflake'
import { SparkleIcon } from '@phosphor-icons/react/dist/csr/Sparkle'
import { SquaresFourIcon } from '@phosphor-icons/react/dist/csr/SquaresFour'
import { StarIcon } from '@phosphor-icons/react/dist/csr/Star'
import { SwordIcon } from '@phosphor-icons/react/dist/csr/Sword'
import { TargetIcon } from '@phosphor-icons/react/dist/csr/Target'
import { TextAaIcon } from '@phosphor-icons/react/dist/csr/TextAa'
import { ThumbsUpIcon } from '@phosphor-icons/react/dist/csr/ThumbsUp'
import { TimerIcon } from '@phosphor-icons/react/dist/csr/Timer'
import { TreeIcon } from '@phosphor-icons/react/dist/csr/Tree'
import { TrendDownIcon } from '@phosphor-icons/react/dist/csr/TrendDown'
import { TrophyIcon } from '@phosphor-icons/react/dist/csr/Trophy'
import { UsersThreeIcon } from '@phosphor-icons/react/dist/csr/UsersThree'
import { WallIcon } from '@phosphor-icons/react/dist/csr/Wall'
import { WarningIcon } from '@phosphor-icons/react/dist/csr/Warning'
import { XCircleIcon } from '@phosphor-icons/react/dist/csr/XCircle'
import { cx } from '../lib/cx'

// Lexicove's own emoji: every emoji the app shows is drawn here in its own style (duotone icons in
// the app's colours, and hand-drawn faces for the chat reactions), in place of the system's emoji.
// Text it doesn't know (someone's own Notion category, say) stays as it was typed.

type Drawn = { icon: ComponentType<IconProps>; color: string; weight?: IconProps['weight'] }

const GOLD = '#fbbf24'
const VIOLET = '#a78bfa'
const CYAN = '#22d3ee'
const BLUE = '#60a5fa'
const GREEN = '#34d399'
const RED = '#f87171'
const PINK = '#f472b6'
const ORANGE = '#fb923c'
const GREY = '#94a3b8'

const D = (icon: ComponentType<IconProps>, color: string, weight: IconProps['weight'] = 'duotone'): Drawn => ({ icon, color, weight })

const ICONS: Record<string, Drawn> = {
  // Rewards, records and the shop
  '🏆': D(TrophyIcon, GOLD),
  '🥇': D(MedalIcon, GOLD),
  '🥈': D(MedalIcon, '#cbd5e1'),
  '🥉': D(MedalIcon, '#d97706'),
  '🏅': D(MedalMilitaryIcon, GOLD),
  '🎖️': D(MedalMilitaryIcon, ORANGE),
  // The same stack of coins as everywhere else in the app.
  '🪙': D(CoinsIcon, 'var(--coin)', 'regular'),
  '💎': D(DiamondIcon, CYAN),
  '🔷': D(DiamondIcon, BLUE, 'fill'),
  '♦️': D(DiamondIcon, RED, 'fill'),
  '👑': D(CrownIcon, GOLD),
  '⭐': D(StarIcon, GOLD, 'fill'),
  '🌟': D(StarIcon, GOLD),
  '✨': D(SparkleIcon, VIOLET),
  '💫': D(SparkleIcon, GOLD),
  '🌠': D(StarIcon, CYAN),
  '☄️': D(StarIcon, ORANGE),
  '🔥': D(FireIcon, ORANGE),
  '⚡': D(LightningIcon, GOLD),
  '🧊': D(SnowflakeIcon, '#67e8f9'),
  '🛍️': D(ShoppingBagIcon, PINK),
  '🎉': D(ConfettiIcon, PINK),
  '💯': D(SealCheckIcon, RED),
  '🎯': D(TargetIcon, RED),
  '🚀': D(RocketIcon, PINK),
  '💪': D(BarbellIcon, ORANGE),
  '📈': D(ChartLineUpIcon, GREEN),
  '📉': D(TrendDownIcon, RED),
  '🛡️': D(ShieldIcon, BLUE),
  '⚔️': D(SwordIcon, RED),
  '🗡️': D(SwordIcon, GREY),
  '🏹': D(TargetIcon, ORANGE),
  '🌈': D(RainbowIcon, PINK),
  '🌋': D(MountainsIcon, ORANGE),
  '🏛️': D(BooksIcon, GOLD),
  '🧭': D(CompassIcon, CYAN),
  '🔗': D(LinkIcon, BLUE),
  '🗓️': D(CalendarIcon, BLUE),
  '✍️': D(PencilSimpleIcon, VIOLET),
  '🐦': D(SparkleIcon, BLUE),
  '🦉': D(BookOpenIcon, ORANGE),
  '🕹️': D(GameControllerIcon, VIOLET),
  // Games
  '🧩': D(PuzzlePieceIcon, VIOLET),
  '🌧️': D(CloudRainIcon, CYAN),
  '🎈': D(BalloonIcon, PINK),
  '🟩': D(SquaresFourIcon, GREEN),
  '✏️': D(PencilSimpleIcon, GOLD),
  '🔎': D(MagnifyingGlassIcon, CYAN),
  '🔤': D(TextAaIcon, VIOLET),
  '✅': D(CheckCircleIcon, GREEN),
  '🃏': D(CardsIcon, PINK),
  '🎧': D(HeadphonesIcon, CYAN),
  '📝': D(NoteIcon, GOLD),
  '🧷': D(PaperclipIcon, GREY),
  '⌨️': D(KeyboardIcon, BLUE),
  '🧱': D(WallIcon, ORANGE),
  '🧐': D(DetectiveIcon, VIOLET),
  '🌳': D(TreeIcon, GREEN),
  '🔁': D(ArrowsClockwiseIcon, CYAN),
  '🎮': D(GameControllerIcon, VIOLET),
  // Reading, listening and learning
  '📖': D(BookOpenIcon, VIOLET),
  '📘': D(BookIcon, BLUE),
  '📗': D(BookIcon, GREEN),
  '📚': D(BooksIcon, VIOLET),
  '📄': D(FileTextIcon, GREY),
  '📷': D(CameraIcon, VIOLET),
  '🎬': D(FilmSlateIcon, RED),
  '▶': D(PlayIcon, VIOLET, 'fill'),
  '▶️': D(PlayIcon, VIOLET, 'fill'),
  '👂': D(EarIcon, PINK),
  '💡': D(LightbulbIcon, GOLD),
  '🧠': D(BrainIcon, PINK),
  '🌱': D(PlantIcon, GREEN),
  '🌿': D(LeafIcon, GREEN),
  '🏔️': D(MountainsIcon, BLUE),
  '🗂️': D(FoldersIcon, GOLD),
  '🗺️': D(MapTrifoldIcon, GREEN),
  '🔀': D(ShuffleIcon, CYAN),
  '🌐': D(GlobeIcon, BLUE),
  '📱': D(DeviceMobileIcon, GREY),
  '🖱️': D(MouseIcon, GREY),
  '⬇️': D(DownloadSimpleIcon, VIOLET),
  '🕓': D(ClockIcon, GREY),
  '🐢': D(HourglassIcon, GREEN),
  '⏱️': D(TimerIcon, CYAN),
  // People and chat
  '💬': D(ChatsCircleIcon, VIOLET),
  '👋': D(HandWavingIcon, GOLD),
  '🤝': D(HandshakeIcon, GREEN),
  '👍': D(ThumbsUpIcon, BLUE),
  '👏': D(HandsClappingIcon, GOLD),
  '🙏': D(HandsPrayingIcon, VIOLET),
  '👀': D(EyesIcon, CYAN),
  '❤️': D(HeartIcon, '#f43f5e', 'fill'),
  '♥': D(HeartIcon, '#f43f5e', 'fill'),
  '🫶': D(HandHeartIcon, PINK),
  '🔔': D(BellIcon, GOLD),
  '🔕': D(BellSlashIcon, GREY),
  '🔒': D(LockIcon, GREY),
  '📌': D(PushPinIcon, RED),
  '❔': D(QuestionIcon, GREY),
  '⚠': D(WarningIcon, GOLD),
  '⚠️': D(WarningIcon, GOLD),
  '❌': D(XCircleIcon, RED),
  '🟢': D(CircleIcon, '#22c55e', 'fill'),
  '🟡': D(CircleIcon, GOLD, 'fill'),
  '👾': D(AlienIcon, VIOLET),
  '🤖': D(RobotIcon, CYAN),
  // Deck topics
  '🍽️': D(ForkKnifeIcon, ORANGE),
  '🛣️': D(PathIcon, GREY),
  '💼': D(BriefcaseIcon, ORANGE),
  '🐾': D(PawPrintIcon, ORANGE),
  '🎓': D(GraduationCapIcon, VIOLET),
  '🌦️': D(CloudSunIcon, CYAN),
  '🏃': D(PersonSimpleRunIcon, GREEN),
  '👪': D(UsersThreeIcon, PINK),
  '💻': D(LaptopIcon, BLUE),
  '🏠': D(HouseIcon, GOLD),
  '🎨': D(PaletteIcon, PINK),
}

/** The chat's faces, drawn by hand: a warm round face and its expression. */
function Face({ kind }: { kind: string }) {
  const id = `face-${kind}`
  const eyes = {
    joy: <path d="M10 14.5q2-2.5 4 0M18 14.5q2-2.5 4 0" stroke="#4a2b07" strokeWidth="1.8" strokeLinecap="round" fill="none" />,
    smile: (
      <>
        <ellipse cx="12" cy="13.5" rx="1.5" ry="2" fill="#4a2b07" />
        <ellipse cx="20" cy="13.5" rx="1.5" ry="2" fill="#4a2b07" />
      </>
    ),
    wink: (
      <>
        <ellipse cx="12" cy="13.5" rx="1.5" ry="2" fill="#4a2b07" />
        <path d="M18 14q2-2 4 0" stroke="#4a2b07" strokeWidth="1.8" strokeLinecap="round" fill="none" />
      </>
    ),
    wow: (
      <>
        <circle cx="12" cy="13.5" r="1.7" fill="#4a2b07" />
        <circle cx="20" cy="13.5" r="1.7" fill="#4a2b07" />
      </>
    ),
    sad: (
      <>
        <circle cx="12" cy="14" r="1.6" fill="#4a2b07" />
        <circle cx="20" cy="14" r="1.6" fill="#4a2b07" />
        <path d="M9.5 11.5l4-1.2M22.5 11.5l-4-1.2" stroke="#4a2b07" strokeWidth="1.4" strokeLinecap="round" />
      </>
    ),
    angry: (
      <>
        <circle cx="12" cy="15" r="1.6" fill="#4a2b07" />
        <circle cx="20" cy="15" r="1.6" fill="#4a2b07" />
        <path d="M9 11l5 2M23 11l-5 2" stroke="#4a2b07" strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
    think: (
      <>
        <circle cx="12" cy="13.5" r="1.6" fill="#4a2b07" />
        <circle cx="20" cy="13" r="1.6" fill="#4a2b07" />
        <path d="M17.5 9.8l4.5-0.8" stroke="#4a2b07" strokeWidth="1.4" strokeLinecap="round" />
      </>
    ),
    love: (
      <>
        <path d="M12 16.5l-2.6-2.6a1.6 1.6 0 0 1 2.6-1.9 1.6 1.6 0 0 1 2.6 1.9z" fill="#f43f5e" />
        <path d="M20 16.5l-2.6-2.6a1.6 1.6 0 0 1 2.6-1.9 1.6 1.6 0 0 1 2.6 1.9z" fill="#f43f5e" />
      </>
    ),
  }[kind]
  const mouth = {
    joy: <path d="M10.5 19q5.5 6 11 0z" fill="#4a2b07" />,
    smile: <path d="M11 19.5q5 4.5 10 0" stroke="#4a2b07" strokeWidth="1.8" strokeLinecap="round" fill="none" />,
    wink: <path d="M11 19.5q5 4.5 10 0" stroke="#4a2b07" strokeWidth="1.8" strokeLinecap="round" fill="none" />,
    wow: <ellipse cx="16" cy="21" rx="2.4" ry="3" fill="#4a2b07" />,
    sad: <path d="M12 22.5q4-3.5 8 0" stroke="#4a2b07" strokeWidth="1.8" strokeLinecap="round" fill="none" />,
    angry: <path d="M12 22q4-2.5 8 0" stroke="#4a2b07" strokeWidth="1.8" strokeLinecap="round" fill="none" />,
    think: <path d="M13 21.5h5.5" stroke="#4a2b07" strokeWidth="1.8" strokeLinecap="round" />,
    love: <path d="M11.5 19.5q4.5 4.5 9 0" stroke="#4a2b07" strokeWidth="1.8" strokeLinecap="round" fill="none" />,
  }[kind]
  const extra = {
    joy: (
      <>
        <path d="M7.5 16.5q-1.5 3 0.2 4.3 1.6-0.8 1-3.8z" fill="#38bdf8" />
        <path d="M24.5 16.5q1.5 3-0.2 4.3-1.6-0.8-1-3.8z" fill="#38bdf8" />
      </>
    ),
    sad: <path d="M21.5 17q-1.6 3 0 4.2 1.6-1.2 0-4.2z" fill="#38bdf8" />,
    think: <path d="M19 26.5q-3.5-0.5-3-3l2.5-0.5q2 0.2 2.6 1.6z" fill="#f59e0b" stroke="#b45309" strokeWidth="0.6" />,
  }[kind as 'joy' | 'sad' | 'think']
  const [from, to] = kind === 'angry' ? ['#fca5a5', '#ef4444'] : ['#fde68a', '#f59e0b']
  return (
    <svg viewBox="0 0 32 32" className="size-full" aria-hidden="true">
      <defs>
        <radialGradient id={id} cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor={from} />
          <stop offset="1" stopColor={to} />
        </radialGradient>
      </defs>
      <circle cx="16" cy="16" r="14" fill={`url(#${id})`} />
      {eyes}
      {mouth}
      {extra}
    </svg>
  )
}

const FACES: Record<string, string> = {
  '😂': 'joy', '🤣': 'joy', '😆': 'joy', '😮': 'wow', '😲': 'wow', '😱': 'wow', '😢': 'sad', '😭': 'sad', '😔': 'sad', '😞': 'sad', '☹️': 'sad', '🙁': 'sad',
  '😡': 'angry', '😠': 'angry', '🤔': 'think', '😍': 'love', '🥰': 'love', '😘': 'love', '😀': 'smile', '😃': 'smile', '😄': 'smile', '😁': 'smile', '😊': 'smile',
  '🙂': 'smile', '☺️': 'smile', '😉': 'wink',
}

/** Whether the app draws this emoji itself. */
export function isDrawn(emoji: string): boolean {
  return emoji in ICONS || emoji in FACES
}

/**
 * One emoji in Lexicove's style, sized like the text around it (1.15em) unless a class says
 * otherwise. Unknown ones show as typed.
 */
export function Emoji({ e, className, label, plain }: { e: string | null | undefined; className?: string; label?: string; /** In the text's own colour (on a coloured tile). */ plain?: boolean }) {
  if (!e) return null
  const a11y = label ? { role: 'img' as const, 'aria-label': label } : { 'aria-hidden': true as const }
  const face = FACES[e]
  if (face) {
    return (
      <span className={cx('inline-block size-[1.15em] shrink-0 align-[-0.2em]', className)} {...a11y}>
        <Face kind={face} />
      </span>
    )
  }
  const drawn = ICONS[e]
  if (!drawn) return <span className={className} {...a11y}>{e}</span>
  const Icon = drawn.icon
  return (
    <span className={cx('inline-grid size-[1.15em] shrink-0 place-items-center align-[-0.2em]', className)} style={plain ? undefined : { color: drawn.color }} {...a11y}>
      <Icon weight={drawn.weight} className="size-full" />
    </span>
  )
}

const PICTOGRAPH = /(\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic})*|[♥♦]️?)/gu

/** Text with its emoji drawn in Lexicove's style (notifications, toasts, messages from the app). */
export function EmojiText({ text, className }: { text: string; className?: string }): ReactNode {
  const parts = text.split(PICTOGRAPH)
  if (parts.length === 1) return className ? <span className={className}>{text}</span> : text
  return (
    <span className={className}>
      {parts.map((part, index) => (index % 2 === 1 && isDrawn(part) ? <Emoji key={index} e={part} /> : part))}
    </span>
  )
}
