import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Minus, Plus } from './icons'
import { Slider } from './ui'
import { Modal } from './Modal'

const VIEW = 280
const OUT = 512
const MAX_ZOOM = 4

/**
 * Cropping a picture to the round shape it is shown in (a profile photo, a group's logo): drag it
 * to move, the slider, the wheel or two fingers to zoom. Gives back a 512 px square WebP.
 */
export function ImageCropper({ file, onDone, onCancel }: { file: File | null; onDone: (blob: Blob) => void; onCancel: () => void }) {
  const { t } = useTranslation()
  const [url, setUrl] = useState<string | null>(null)
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  const [zoom, setZoom] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [busy, setBusy] = useState(false)
  const image = useRef<HTMLImageElement | null>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const pinch = useRef<{ distance: number; zoom: number } | null>(null)

  useEffect(() => {
    if (!file) return
    const next = URL.createObjectURL(file)
    setUrl(next)
    setSize(null)
    setZoom(1)
    setOffset({ x: 0, y: 0 })
    const img = new Image()
    img.onload = () => {
      image.current = img
      setSize({ w: img.naturalWidth, h: img.naturalHeight })
    }
    img.src = next
    return () => URL.revokeObjectURL(next)
  }, [file])

  const base = size ? VIEW / Math.min(size.w, size.h) : 1
  const scale = base * zoom
  const shown = size ? { w: size.w * scale, h: size.h * scale } : { w: VIEW, h: VIEW }

  /** Keeps the picture covering the whole circle. */
  const clamp = (x: number, y: number, s = scale) => {
    if (!size) return { x: 0, y: 0 }
    const limitX = Math.max(0, (size.w * s - VIEW) / 2)
    const limitY = Math.max(0, (size.h * s - VIEW) / 2)
    return { x: Math.min(limitX, Math.max(-limitX, x)), y: Math.min(limitY, Math.max(-limitY, y)) }
  }

  function setZoomTo(next: number) {
    const z = Math.min(MAX_ZOOM, Math.max(1, next))
    setZoom(z)
    setOffset((o) => clamp(o.x, o.y, base * z))
  }

  function onDown(event: React.PointerEvent) {
    ;(event.target as Element).setPointerCapture(event.pointerId)
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      pinch.current = { distance: Math.hypot(a!.x - b!.x, a!.y - b!.y), zoom }
    }
  }

  function onMove(event: React.PointerEvent) {
    const before = pointers.current.get(event.pointerId)
    if (!before) return
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()]
      setZoomTo((pinch.current.zoom * Math.hypot(a!.x - b!.x, a!.y - b!.y)) / pinch.current.distance)
      return
    }
    setOffset((o) => clamp(o.x + event.clientX - before.x, o.y + event.clientY - before.y))
  }

  function onUp(event: React.PointerEvent) {
    pointers.current.delete(event.pointerId)
    if (pointers.current.size < 2) pinch.current = null
  }

  async function done() {
    const img = image.current
    if (!img || !size) return
    setBusy(true)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = Math.min(OUT, Math.round(VIEW / scale))
    const side = VIEW / scale
    const sx = size.w / 2 - (VIEW / 2 + offset.x) / scale
    const sy = size.h / 2 - (VIEW / 2 + offset.y) / scale
    canvas.getContext('2d')!.drawImage(img, sx, sy, side, side, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.9))
    setBusy(false)
    if (blob) onDone(blob)
  }

  return (
    <Modal
      open={file !== null}
      onClose={() => !busy && onCancel()}
      title={t('crop.title')}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={busy}>
            {t('common.cancel')}
          </button>
          <button type="button" className="btn btn-primary" onClick={() => void done()} disabled={busy || !size}>
            <Check className="size-4" />
            {t('crop.done')}
          </button>
        </>
      }
    >
      <div className="flex flex-col items-center gap-4">
        <div
          className="relative cursor-grab touch-none overflow-hidden rounded-card bg-black select-none active:cursor-grabbing"
          style={{ width: VIEW + 40, height: VIEW + 40 }}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onWheel={(event) => setZoomTo(zoom * (event.deltaY < 0 ? 1.08 : 1 / 1.08))}
        >
          {url && size && (
            <img
              src={url}
              alt=""
              draggable={false}
              className="pointer-events-none absolute max-w-none"
              style={{ width: shown.w, height: shown.h, left: (VIEW + 40 - shown.w) / 2 + offset.x, top: (VIEW + 40 - shown.h) / 2 + offset.y }}
            />
          )}
          {/* The round window: what shows as the picture; the rest dimmed. */}
          <div
            className="pointer-events-none absolute rounded-full ring-2 ring-white/80"
            style={{ left: 20, top: 20, width: VIEW, height: VIEW, boxShadow: '0 0 0 999px rgb(0 0 0 / 0.55)' }}
          />
        </div>
        <div className="flex w-full max-w-xs items-center gap-3">
          <button type="button" className="grid size-8 place-items-center rounded-full text-muted hover:text-fg" onClick={() => setZoomTo(zoom / 1.2)} aria-label={t('crop.zoomOut')}>
            <Minus className="size-4" />
          </button>
          <div className="flex-1">
            <Slider label={t('crop.zoom')} value={zoom} min={1} max={MAX_ZOOM} step={0.01} onChange={setZoomTo} format={(z) => `${Math.round(z * 100)}%`} />
          </div>
          <button type="button" className="grid size-8 place-items-center rounded-full text-muted hover:text-fg" onClick={() => setZoomTo(zoom * 1.2)} aria-label={t('crop.zoomIn')}>
            <Plus className="size-4" />
          </button>
        </div>
        <p className="text-xs text-subtle">{t('crop.hint')}</p>
      </div>
    </Modal>
  )
}
