// Chest sounds, synthesised with Web Audio like src/lib/sounds.ts: a creak and a lock crack as a
// chest opens, ticks while the prize reel spins, a jingle of falling coins and a short fanfare.
import { useCallback } from 'react'
import { useSettings } from '../stores/settings'

export type ChestCue = 'shake' | 'unlock' | 'tick' | 'coins' | 'win' | 'epic'

let context: AudioContext | null = null
let noise: AudioBuffer | null = null

function audio(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null
  context ??= new AudioContext()
  if (context.state === 'suspended') void context.resume()
  return context
}

function noiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noise) return noise
  noise = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  return noise
}

/** A burst of filtered noise: wood knocks, the lock's crack. */
function knock(ctx: AudioContext, at: number, freq: number, length: number, peak: number) {
  const src = ctx.createBufferSource()
  src.buffer = noiseBuffer(ctx)
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = freq
  filter.Q.value = 1.4
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(peak, at)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
  src.connect(filter).connect(gain).connect(ctx.destination)
  src.start(at)
  src.stop(at + length + 0.02)
}

/** A bright bell-like ping: a coin, a reel tick, a fanfare note. */
function ping(ctx: AudioContext, at: number, freq: number, length: number, peak: number, wave: OscillatorType = 'sine') {
  for (const [ratio, share] of [[1, 1], [2.76, 0.3], [5.4, 0.12]] as const) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = wave
    osc.frequency.value = freq * ratio
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(peak * share, at + 0.005)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length / ratio + 0.03)
    osc.connect(gain).connect(ctx.destination)
    osc.start(at)
    osc.stop(at + length + 0.05)
  }
}

export function playChest(cue: ChestCue) {
  const ctx = audio()
  if (!ctx) return
  const now = ctx.currentTime + 0.01
  switch (cue) {
    case 'shake':
      for (let i = 0; i < 6; i++) knock(ctx, now + i * 0.12, 260 + Math.random() * 120, 0.07, 0.35)
      break
    case 'unlock':
      knock(ctx, now, 1800, 0.05, 0.5)
      knock(ctx, now + 0.06, 900, 0.12, 0.45)
      ping(ctx, now + 0.05, 1480, 0.25, 0.05, 'triangle')
      break
    case 'tick':
      knock(ctx, now, 3200, 0.025, 0.25)
      break
    case 'coins':
      for (let i = 0; i < 9; i++) ping(ctx, now + i * 0.055 + Math.random() * 0.03, 1900 + Math.random() * 900, 0.3, 0.05)
      break
    case 'win':
      ;[523.25, 659.25, 783.99, 1046.5].forEach((f, i) => ping(ctx, now + i * 0.09, f, 0.5, 0.09, 'triangle'))
      break
    case 'epic':
      ;[523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, i) => ping(ctx, now + i * 0.08, f, 0.7, 0.09, 'triangle'))
      break
  }
}

/** Plays a chest sound unless chest sounds are off in Settings. */
export function useChestSound() {
  const enabled = useSettings((s) => s.chestSounds)
  return useCallback((cue: ChestCue) => {
    if (enabled) playChest(cue)
  }, [enabled])
}
