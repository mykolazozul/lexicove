import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ImagePlus, Loader2, Trash2 } from '../icons'
import { Card, Avatar } from '../ui'
import { cx } from '../../lib/cx'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../stores/auth'
import { useProfile } from '../../stores/profile'
import { toast } from '../../stores/toast'

const GOOGLE = /^https:\/\/lh\d\.googleusercontent\.com\//
/** A GIF keeps its frames, so it goes up as it is (up to 3 MB); other pictures become a 512 px WebP. */
const GIF_LIMIT = 3 * 1024 * 1024

async function squareWebp(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const side = Math.min(bitmap.width, bitmap.height)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = Math.min(512, side)
  // The middle square of the picture.
  canvas.getContext('2d')!.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.88))
  if (!blob) throw new Error('bad_image')
  return blob
}

/**
 * The profile photo: the Google one, one's own picture or GIF, or none (the first letter). The
 * last five are kept to go back to with a tap. A shop avatar, when one is worn, shows instead.
 */
export function AvatarPhotoCard() {
  const { t } = useTranslation()
  const profile = useProfile((s) => s.profile)
  const refresh = useProfile((s) => s.refresh)
  const meta = useAuth((s) => s.session?.user.user_metadata) as { avatar_url?: string; picture?: string } | undefined
  const googlePhoto = [meta?.avatar_url, meta?.picture].find((url) => url && GOOGLE.test(url))
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState<string | null>(null)
  if (!profile) return null
  const current = profile.avatar_url
  const history = (profile.avatar_history ?? []).filter((url) => url !== current)
  const wearsShopAvatar = Boolean(profile.equipped?.avatar)

  async function choose(url: string | null, key: string) {
    if (!supabase) return
    setBusy(key)
    try {
      const { error } = await supabase.rpc('set_avatar', { p_url: url })
      if (error) throw error
      await refresh()
      toast(t('avatarPhoto.saved'), 'ok')
    } catch {
      toast(t('avatarPhoto.failed'), 'error')
    } finally {
      setBusy(null)
    }
  }

  async function upload(file: File) {
    if (!supabase || !profile) return
    if (!file.type.startsWith('image/')) return toast(t('avatarPhoto.notImage'), 'error')
    const gif = file.type === 'image/gif'
    if (gif && file.size > GIF_LIMIT) return toast(t('avatarPhoto.gifTooBig'), 'error')
    setBusy('upload')
    try {
      const blob = gif ? file : await squareWebp(file)
      const path = `${profile.id}/${crypto.randomUUID().replace(/-/g, '')}.${gif ? 'gif' : 'webp'}`
      const { error } = await supabase.storage.from('avatars').upload(path, blob, { contentType: gif ? 'image/gif' : 'image/webp', cacheControl: '31536000' })
      if (error) throw error
      const url = supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl
      setBusy(null)
      await choose(url, 'upload')
    } catch {
      toast(t('avatarPhoto.failed'), 'error')
      setBusy(null)
    }
  }

  const name = profile.display_name ?? '?'
  return (
    <Card padding="p-4 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <Avatar name={name} url={current} size={72} />
          <div className="min-w-0 sm:hidden">
            <h3 className="font-display font-semibold">{t('avatarPhoto.title')}</h3>
            <p className="text-xs text-subtle">{t('avatarPhoto.hint')}</p>
          </div>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="max-sm:hidden">
            <h3 className="font-display font-semibold">{t('avatarPhoto.title')}</h3>
            <p className="text-xs text-subtle">{t('avatarPhoto.hint')}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" disabled={busy !== null} onClick={() => input.current?.click()}>
              {busy === 'upload' ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />}
              {t('avatarPhoto.upload')}
            </button>
            {googlePhoto && current !== googlePhoto && (
              <button type="button" className="btn btn-secondary" disabled={busy !== null} onClick={() => void choose('google', 'google')}>
                {busy === 'google' ? <Loader2 className="size-4 animate-spin" /> : <img src={googlePhoto} alt="" referrerPolicy="no-referrer" className="size-5 rounded-full" />}
                {t('avatarPhoto.google')}
              </button>
            )}
            {current && (
              <button type="button" className="btn btn-ghost" disabled={busy !== null} onClick={() => void choose(null, 'none')}>
                {busy === 'none' ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
                {t('avatarPhoto.remove')}
              </button>
            )}
          </div>
          {history.length > 0 && (
            <div>
              <p className="mb-1.5 text-xs font-semibold tracking-wide text-subtle uppercase">{t('avatarPhoto.recent')}</p>
              <div className="flex flex-wrap gap-2">
                {history.map((url) => (
                  <button
                    key={url}
                    type="button"
                    disabled={busy !== null}
                    onClick={() => void choose(GOOGLE.test(url) ? 'google' : url, url)}
                    className={cx('relative rounded-full transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-accent', busy === url && 'opacity-60')}
                    aria-label={t('avatarPhoto.useAgain')}
                    title={t('avatarPhoto.useAgain')}
                  >
                    <img src={url} alt="" referrerPolicy="no-referrer" className="size-11 rounded-full object-cover ring-2 ring-line" />
                  </button>
                ))}
              </div>
            </div>
          )}
          {wearsShopAvatar && <p className="text-xs text-coin">{t('avatarPhoto.shopAvatar')}</p>}
        </div>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) void upload(file)
        }}
      />
    </Card>
  )
}
