import { create } from 'zustand'

export type Toast = { id: number; text: string; tone: 'ok' | 'error' | 'reward'; icon?: string; to?: string; duration: number }

type ToastState = {
  toasts: Toast[]
  push: (text: string, tone?: Toast['tone'], icon?: string, to?: string) => void
  dismiss: (id: number) => void
}

let nextId = 1

export const useToasts = create<ToastState>()((set, get) => ({
  toasts: [],
  push: (text, tone = 'ok', icon, to) => {
    const id = nextId++
    // One that leads somewhere stays a little longer, to be tapped.
    const duration = tone === 'error' ? 6000 : to ? 8000 : 4500
    // Three at most; the oldest goes first.
    set({ toasts: [...get().toasts.slice(-2), { id, text, tone, icon, to, duration }] })
    setTimeout(() => get().dismiss(id), duration)
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((toast) => toast.id !== id) }),
}))

/** Shows a short message at the bottom right of the screen from anywhere in the app. */
export function toast(text: string, tone: Toast['tone'] = 'ok', icon?: string, to?: string) {
  useToasts.getState().push(text, tone, icon, to)
}
