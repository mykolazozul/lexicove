import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Loader2, Search } from '../icons'
import { wordAt } from '../../lib/reader/text'

type Pdf = import('pdfjs-dist').PDFDocumentProxy

// One opened PDF per file, so turning pages doesn't read the whole file again.
const opened = new WeakMap<Blob, Promise<Pdf>>()

async function pdfOf(file: Blob): Promise<Pdf> {
  let pdf = opened.get(file)
  if (!pdf) {
    pdf = (async () => {
      const pdfjs = await import('pdfjs-dist')
      pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()
      return pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise
    })()
    opened.set(file, pdf)
  }
  return pdf
}

/**
 * A page of the PDF as it is printed: the picture of the page with its text laid over it,
 * invisible but selectable. A tap on a word, or a selected phrase or passage, goes to `onPick`.
 */
export function PdfPage({ file, page, width, onPick, onMiss }: { file: Blob; page: number; width: number; onPick: (text: string, context: string) => void; onMiss: () => void }) {
  const { t } = useTranslation()
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const layer = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  // On a narrow screen the page fits it, or is drawn bigger (and scrolled sideways) to read small print.
  const [zoom, setZoom] = useState(false)
  const [narrow, setNarrow] = useState(false)

  useEffect(() => {
    let live = true
    let task: { cancel: () => void } | null = null
    setState('loading')
    void (async () => {
      try {
        const pdfjs = await import('pdfjs-dist')
        const pdf = await pdfOf(file)
        const p = await pdf.getPage(Math.max(1, Math.min(pdf.numPages, page)))
        const fit = Math.min(width, box.current?.clientWidth || width)
        setNarrow(fit < 600)
        const room = zoom ? Math.max(600, fit * 1.6) : fit
        const base = p.getViewport({ scale: 1 })
        const viewport = p.getViewport({ scale: room / base.width })
        const ratio = Math.min(2, window.devicePixelRatio || 1)
        if (!live || !canvas.current || !layer.current) return
        const c = canvas.current
        c.width = Math.floor(viewport.width * ratio)
        c.height = Math.floor(viewport.height * ratio)
        setSize({ w: viewport.width, h: viewport.height })
        const render = p.render({ canvas: c, viewport, transform: ratio === 1 ? undefined : [ratio, 0, 0, ratio, 0, 0] })
        task = render
        await render.promise
        if (!live) return
        layer.current.replaceChildren()
        layer.current.style.setProperty('--total-scale-factor', String(viewport.scale))
        await new pdfjs.TextLayer({ textContentSource: await p.getTextContent(), container: layer.current, viewport }).render()
        if (live) setState('ready')
      } catch {
        if (live) setState('failed')
      }
    })()
    return () => {
      live = false
      task?.cancel()
    }
  }, [file, page, width, zoom])

  /** The text of the line around a node of the text layer, for the sentence of a word. */
  function lineOf(node: Node): string {
    const span = (node.nodeType === Node.TEXT_NODE ? node.parentElement : (node as Element))?.closest('span')
    if (!span || !layer.current) return ''
    const spans = [...layer.current.querySelectorAll('span')]
    const i = spans.indexOf(span)
    return spans
      .slice(Math.max(0, i - 3), i + 4)
      .map((s) => s.textContent ?? '')
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()
  }

  const lastPicked = useRef('')
  function pickSelection() {
    const selection = window.getSelection()
    const chosen = selection?.toString().replace(/\s+/g, ' ').trim() ?? ''
    if (!chosen || !selection?.rangeCount || !layer.current?.contains(selection.anchorNode)) return
    const clean = chosen.replace(/^[^\p{L}]+|[^\p{L}.!?]+$/gu, '').slice(0, 1200)
    if (!clean || clean === lastPicked.current) return
    lastPicked.current = clean
    onPick(clean, lineOf(selection.anchorNode!))
  }

  function onUp() {
    setTimeout(pickSelection, 0)
  }

  // Phones: a selection made by a long press and its handles ends without a pointer-up on the
  // text, so the selection itself is watched; it counts once it has stood still a moment.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const onChange = () => {
      clearTimeout(timer)
      if (!window.getSelection()?.toString().trim()) lastPicked.current = ''
      else timer = setTimeout(pickSelection, 700)
    }
    document.addEventListener('selectionchange', onChange)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('selectionchange', onChange)
    }
  }) // eslint-disable-line react-hooks/exhaustive-deps

  function onTap(event: React.MouseEvent) {
    if (window.getSelection()?.toString().trim()) return
    const d = document as Document & {
      caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null
      caretRangeFromPoint?: (x: number, y: number) => Range | null
    }
    const p = d.caretPositionFromPoint?.(event.clientX, event.clientY)
    const r = p ? null : d.caretRangeFromPoint?.(event.clientX, event.clientY)
    const node = p?.offsetNode ?? r?.startContainer
    const offset = p?.offset ?? r?.startOffset ?? 0
    if (!node || node.nodeType !== Node.TEXT_NODE || !layer.current?.contains(node)) return onMiss()
    const at = wordAt(node.textContent ?? '', offset)
    if (at) onPick(at.word, lineOf(node))
    else onMiss()
  }

  return (
    <div ref={box} className="mx-auto w-full overflow-x-auto overscroll-x-contain" style={{ maxWidth: width }}>
      {narrow && (
        <div className="sticky left-0 mb-2 flex justify-start">
          <button type="button" onClick={() => setZoom((v) => !v)} aria-pressed={zoom} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-fg/80 hover:text-fg">
            <Search className="size-3.5" />
            {t(zoom ? 'reader.zoomFit' : 'reader.zoomIn')}
          </button>
        </div>
      )}
      <div className="relative mx-auto overflow-hidden rounded-xl bg-white shadow-lg ring-1 ring-line" style={size ? { width: size.w, height: size.h } : { minHeight: 300 }}>
        <canvas ref={canvas} className="block" style={size ? { width: size.w, height: size.h } : undefined} />
        <div ref={layer} lang="en" className="textLayer" onClick={onTap} onPointerUp={onUp} />
        {state !== 'ready' && (
          <div className="absolute inset-0 grid place-items-center text-sm text-neutral-600">
            {state === 'loading' ? <Loader2 className="size-6 animate-spin text-accent" /> : t('reader.openFailed')}
          </div>
        )}
      </div>
    </div>
  )
}
