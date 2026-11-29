import { useEffect } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Loader2 } from '../icons'
import { ReaderView } from '../reader/ReaderView'
import { Select } from '../ui'
import { useFocus } from '../../stores/focus'
import { useReader } from '../../stores/reader'

/** A book from the reader's shelf, read inside focus mode with a tap to translate. */
export function BookPanel() {
  const { t } = useTranslation()
  const { docs, loaded, load, here } = useReader()
  const { book, setBook } = useFocus()

  useEffect(() => {
    if (!loaded) void load().catch(() => {})
  }, [loaded, load])

  const readable = docs.filter((d) => d.kind === 'photos' || d.place === 'cloud' || here[d.id])
  const doc = readable.find((d) => d.id === book) ?? readable[0]

  if (!loaded) {
    return (
      <div className="grid h-full place-items-center">
        <Loader2 className="size-6 animate-spin text-accent" />
      </div>
    )
  }
  if (!doc) {
    return (
      <div className="grid h-full place-items-center p-6 text-center">
        <div className="flex max-w-xs flex-col items-center gap-3">
          <p className="text-sm text-muted">{t('reader.emptyFocus')}</p>
          <Link to="/reader" className="btn btn-primary h-9 px-4 text-sm">
            {t('reader.addBook')}
          </Link>
        </div>
      </div>
    )
  }
  return (
    <div className="flex h-full min-h-0 flex-col">
      {readable.length > 1 && (
        <div className="border-b border-line/60 p-2">
          <Select label={t('reader.title')} value={doc.id} onChange={setBook} options={readable.map((d) => ({ value: d.id, label: d.title.slice(0, 60) }))} className="w-full" />
        </div>
      )}
      <div className="min-h-0 flex-1">
        <ReaderView key={doc.id} doc={doc} embedded />
      </div>
    </div>
  )
}
