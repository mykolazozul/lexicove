// Group chats (supabase/migrations/20261207310000_group_chats.sql): made by an admin or the owner,
// with a name, a logo (photo or GIF) and chosen people. A group's room is 'grp:<id>'.

import type { PublicCard } from './community'
import { supabase } from './supabase'

export type GroupInfo = { id: string; name: string; logo: string | null; created_by: string; can_manage: boolean; members: PublicCard[] }

/** The group id in a room name, or null when it isn't a group. */
export function groupOf(room: string): string | null {
  return room.startsWith('grp:') ? room.slice(4) : null
}

function client() {
  if (!supabase) throw new Error('offline')
  return supabase
}

async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await client().rpc(name, args)
  if (error) throw new Error(error.message)
  return data as T
}

/** A GIF goes up as it is (up to 3 MB); a cropped picture as it comes; others become a 256 px square WebP. */
export async function uploadLogo(file: Blob, userId: string, cropped = false): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('not_image')
  const gif = file.type === 'image/gif'
  if (gif && file.size > 3 * 1024 * 1024) throw new Error('gif_too_big')
  let blob: Blob = file
  if (!gif && !cropped) {
    const bitmap = await createImageBitmap(file)
    const side = Math.min(bitmap.width, bitmap.height)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = Math.min(256, side)
    canvas.getContext('2d')!.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    const out = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.88))
    if (!out) throw new Error('not_image')
    blob = out
  }
  const path = `${userId}/grp-${crypto.randomUUID().replace(/-/g, '')}.${gif ? 'gif' : 'webp'}`
  const { error } = await client().storage.from('avatars').upload(path, blob, { contentType: gif ? 'image/gif' : 'image/webp', cacheControl: '31536000' })
  if (error) throw new Error('upload_failed')
  return client().storage.from('avatars').getPublicUrl(path).data.publicUrl
}

export const groups = {
  create: (name: string, logo: string | null, members: string[]) => rpc<string>('group_create', { p_name: name, p_logo: logo, p_members: members }),
  update: (id: string, name: string, logo: string | null) => rpc<void>('group_update', { p_group: id, p_name: name, p_logo: logo }),
  setMembers: (id: string, add: string[], remove: string[]) => rpc<void>('group_set_members', { p_group: id, p_add: add, p_remove: remove }),
  leave: (id: string) => rpc<void>('group_leave', { p_group: id }),
  remove: (id: string) => rpc<void>('group_delete', { p_group: id }),
  info: (id: string) => rpc<GroupInfo | null>('group_info', { p_group: id }),
}
