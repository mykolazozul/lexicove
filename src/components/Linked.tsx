import { Fragment } from 'react'
import { Emoji, EmojiText } from './Emoji'

const LINK = /(https?:\/\/[^\s)]+)/g

/**
 * Text with its links clickable: an example from a video keeps a link to its very moment
 * ("▶ Title · https://youtu.be/…?t=83"), which opens the video there.
 */
export function Linked({ text }: { text: string }) {
  const parts = text.split(LINK)
  return (
    <>
      {parts.map((part, index) =>
        index % 2 === 1 ? (
          <a
            key={index}
            href={part}
            target="_blank"
            rel="noreferrer"
            onClick={(event) => event.stopPropagation()}
            className="text-accent underline-offset-2 hover:underline"
          >
            {/youtu\.?be/.test(part) ? (
              <>
                <Emoji e="▶" /> {part.match(/[?&]t=(\d+)/) ? formatAt(Number(part.match(/[?&]t=(\d+)/)![1])) : 'YouTube'}
              </>
            ) : (
              part
            )}
          </a>
        ) : (
          <Fragment key={index}>
            <EmojiText text={part} />
          </Fragment>
        ),
      )}
    </>
  )
}

function formatAt(total: number): string {
  const m = Math.floor(total / 60)
  const s = String(total % 60).padStart(2, '0')
  return `${m}:${s}`
}
