import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, ImagePlus, Loader2, LogOut, Search, Trash2, Users } from '../icons'
import { Modal } from '../Modal'
import { ImageCropper } from '../ImageCropper'
import { confirmDialog } from '../Confirm'
import { PersonAvatar } from './People'
import { admin } from '../../lib/admin'
import { community, type PublicCard } from '../../lib/community'
import { cx } from '../../lib/cx'
import { groups, uploadLogo, type GroupInfo } from '../../lib/groups'
import { useChats } from '../../lib/chats'
import { useProfile } from '../../stores/profile'
import { toast } from '../../stores/toast'

type Person = { id: string; name: string; card?: PublicCard }

/** A group's round picture: its logo (a photo or GIF) or its first letter. */
export function GroupLogo({ name, logo, size = 44 }: { name: string; logo: string | null | undefined; size?: number }) {
  if (logo) return <img src={logo} alt="" className="shrink-0 rounded-full object-cover ring-1 ring-accent/30" style={{ width: size, height: size }} />
  return (
    <span className="bg-gradient-accent grid shrink-0 place-items-center rounded-full font-display font-semibold text-on-accent" style={{ width: size, height: size, fontSize: size * 0.4 }} aria-hidden="true">
      {name.trim() ? name.trim().charAt(0).toUpperCase() : <Users className="size-[45%]" />}
    </span>
  )
}

/**
 * Making a group (admins and the owner) or looking at one: its name, logo and people. Whoever may
 * manage it changes all three; everyone else sees who is in it and can leave.
 */
export function GroupDialog({ open, group, onClose, onCreated }: { open: boolean; group?: GroupInfo | null; onClose: () => void; onCreated?: (room: string) => void }) {
  const { t } = useTranslation()
  const me = useProfile((s) => s.profile?.id) ?? ''
  const loadThreads = useChats((s) => s.load)
  const manage = !group || group.can_manage
  const [name, setName] = useState('')
  const [logo, setLogo] = useState<string | null>(null)
  const [chosen, setChosen] = useState<Map<string, Person>>(new Map())
  const [query, setQuery] = useState('')
  const [found, setFound] = useState<Person[]>([])
  const [busy, setBusy] = useState<string | null>(null)
  const [cropping, setCropping] = useState<File | null>(null)
  const file = useRef<HTMLInputElement>(null)

  // Start from the group as it is (or empty for a new one) each time the dialog opens.
  useEffect(() => {
    if (!open) return
    setName(group?.name ?? '')
    setLogo(group?.logo ?? null)
    setChosen(new Map((group?.members ?? []).filter((m) => m.id !== me).map((m) => [m.id, { id: m.id, name: m.display_name, card: m }])))
    setQuery('')
  }, [open, group, me])

  // Friends first; a search looks through everyone (admins see the whole list).
  useEffect(() => {
    if (!open || !manage) return
    const q = query.trim()
    const timer = setTimeout(async () => {
      try {
        if (!q) {
          const friends = await community.friends()
          setFound(friends.filter((f) => f.status === 'friend').map((f) => ({ id: f.user.id, name: f.user.display_name, card: f.user })))
        } else {
          const users = await admin.users(q)
          setFound(users.filter((u) => u.id !== me).map((u) => ({ id: u.id, name: u.display_name })))
        }
      } catch {
        setFound([])
      }
    }, q ? 300 : 0)
    return () => clearTimeout(timer)
  }, [open, manage, query, me])

  function toggle(person: Person) {
    setChosen((map) => {
      const next = new Map(map)
      if (next.has(person.id)) next.delete(person.id)
      else next.set(person.id, person)
      return next
    })
  }

  /** A GIF goes up as it is; other pictures are cropped first. */
  function chooseLogo(picked: File) {
    if (picked.type.startsWith('image/') && picked.type !== 'image/gif') return setCropping(picked)
    void pickLogo(picked)
  }

  async function pickLogo(picked: Blob, cropped = false) {
    setBusy('logo')
    try {
      setLogo(await uploadLogo(picked, me, cropped))
    } catch (error) {
      const code = error instanceof Error ? error.message : ''
      toast(t(code === 'gif_too_big' ? 'avatarPhoto.gifTooBig' : code === 'not_image' ? 'avatarPhoto.notImage' : 'groups.failed'), 'error')
    } finally {
      setBusy(null)
    }
  }

  async function save() {
    const clean = name.trim().replace(/\s+/g, ' ')
    if (clean.length < 2 || clean.length > 48) return toast(t('groups.nameRule'), 'error')
    setBusy('save')
    try {
      if (!group) {
        const room = await groups.create(clean, logo, [...chosen.keys()])
        await loadThreads()
        toast(t('groups.created'), 'ok')
        onCreated?.(room)
      } else {
        await groups.update(group.id, clean, logo)
        const before = new Set(group.members.map((m) => m.id).filter((id) => id !== me))
        const after = new Set(chosen.keys())
        await groups.setMembers(group.id, [...after].filter((id) => !before.has(id)), [...before].filter((id) => !after.has(id)))
        await loadThreads()
        toast(t('groups.saved'), 'ok')
      }
      onClose()
    } catch {
      toast(t('groups.failed'), 'error')
    } finally {
      setBusy(null)
    }
  }

  async function leave(remove = false) {
    if (!group) return
    const yes = await confirmDialog(remove
      ? { title: t('groups.deleteAsk'), text: t('groups.deleteText'), confirm: t('groups.delete'), tone: 'danger' }
      : { title: t('groups.leaveAsk'), confirm: t('groups.leave'), tone: 'danger' })
    if (!yes) return
    setBusy('leave')
    try {
      await (remove ? groups.remove(group.id) : groups.leave(group.id))
      await loadThreads()
      onClose()
      onCreated?.('general')
    } catch {
      toast(t('groups.failed'), 'error')
    } finally {
      setBusy(null)
    }
  }

  const shownPeople = [...new Map([...found, ...chosen.values()].map((p) => [p.id, p])).values()]

  return (
    <Modal
      open={open}
      onClose={() => busy === null && onClose()}
      title={group ? group.name : t('groups.newTitle')}
      footer={
        <div className="flex w-full flex-wrap items-center justify-end gap-2">
          {group && group.can_manage && (
            <button type="button" className="btn btn-ghost mr-auto text-danger" onClick={() => void leave(true)} disabled={busy !== null}>
              <Trash2 className="size-4" />
              {t('groups.delete')}
            </button>
          )}
          {group && group.created_by !== me && !group.can_manage && (
            <button type="button" className="btn btn-ghost mr-auto text-danger" onClick={() => void leave()} disabled={busy !== null}>
              <LogOut className="size-4" />
              {t('groups.leave')}
            </button>
          )}
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy !== null}>
            {manage ? t('common.cancel') : t('common.close')}
          </button>
          {manage && (
            <button type="button" className="btn btn-primary" onClick={() => void save()} disabled={busy !== null}>
              {busy === 'save' ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
              {group ? t('groups.save') : t('groups.create')}
            </button>
          )}
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        {manage && (
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => file.current?.click()} className="relative shrink-0 rounded-full" aria-label={t('groups.logo')} title={t('groups.logo')} disabled={busy !== null}>
              <GroupLogo name={name} logo={logo} size={64} />
              <span className="absolute -right-1 -bottom-1 grid size-7 place-items-center rounded-full border border-line bg-elevated text-muted">
                {busy === 'logo' ? <Loader2 className="size-3.5 animate-spin" /> : <ImagePlus className="size-3.5" />}
              </span>
            </button>
            <label className="min-w-0 flex-1">
              <span className="mb-1.5 block text-sm font-medium">{t('groups.name')}</span>
              <input className="input h-10 w-full" value={name} onChange={(e) => setName(e.target.value)} maxLength={48} placeholder={t('groups.namePlaceholder')} autoFocus={!group} />
            </label>
            {logo && (
              <button type="button" className="btn btn-ghost px-2" onClick={() => setLogo(null)} aria-label={t('groups.removeLogo')} title={t('groups.removeLogo')}>
                <Trash2 className="size-4" />
              </button>
            )}
            <input
              ref={file}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              hidden
              onChange={(e) => {
                const picked = e.target.files?.[0]
                e.target.value = ''
                if (picked) chooseLogo(picked)
              }}
            />
          </div>
        )}

        <div>
          <p className="mb-2 text-xs font-semibold tracking-wide text-subtle uppercase">
            {t('groups.members', { count: chosen.size + 1 })}
          </p>
          {manage ? (
            <>
              <label className="relative mb-2 block">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle" />
                <input className="input h-10 w-full pl-9" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('groups.search')} />
              </label>
              <ul className="flex max-h-[40vh] flex-col gap-1 overflow-y-auto">
                {shownPeople.length === 0 && <li className="px-3 py-4 text-center text-sm text-muted">{t('groups.nobody')}</li>}
                {shownPeople.map((person) => {
                  const on = chosen.has(person.id)
                  return (
                    <li key={person.id}>
                      <button
                        type="button"
                        aria-pressed={on}
                        onClick={() => toggle(person)}
                        className={cx('flex w-full items-center gap-3 rounded-control border px-3 py-2 text-left', on ? 'border-accent bg-accent/10' : 'border-line hover:bg-surface')}
                      >
                        <span className={cx('grid size-5 shrink-0 place-items-center rounded border', on ? 'border-accent bg-accent text-on-accent' : 'border-line')} aria-hidden="true">
                          {on && <Check className="size-3.5" />}
                        </span>
                        {person.card && <PersonAvatar user={person.card} size={28} />}
                        <span className="min-w-0 flex-1 truncate font-semibold">{person.name}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </>
          ) : (
            <ul className="flex max-h-[50vh] flex-col gap-1 overflow-y-auto">
              {(group?.members ?? []).map((member) => (
                <li key={member.id} className="flex items-center gap-3 rounded-control px-3 py-2">
                  <PersonAvatar user={member} size={32} />
                  <span className="min-w-0 flex-1 truncate font-semibold">{member.display_name}</span>
                  {member.id === group?.created_by && <span className="text-xs text-subtle">{t('groups.maker')}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <ImageCropper
        file={cropping}
        onCancel={() => setCropping(null)}
        onDone={(blob) => {
          setCropping(null)
          void pickLogo(blob, true)
        }}
      />
    </Modal>
  )
}
