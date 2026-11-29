// Background sound for focus mode, made in the browser (no files to download): white noise,
// deeper brown noise, or "rain" (noise with a soft patter on top).

export type Noise = 'brown' | 'rain' | 'white'

let context: AudioContext | null = null
let stopCurrent: (() => void) | null = null

function buffer(ctx: AudioContext, kind: Noise): AudioBuffer {
  const length = ctx.sampleRate * 4
  const data = ctx.createBuffer(1, length, ctx.sampleRate)
  const out = data.getChannelData(0)
  let last = 0
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1
    if (kind === 'white') out[i] = white * 0.25
    else {
      // Brown noise: each sample drifts a little from the last one.
      last = (last + 0.02 * white) / 1.02
      // Rain: occasional soft drops on top.
      const drop = kind === 'rain' && Math.random() < 0.0009 ? (Math.random() * 0.6 + 0.2) * (Math.random() < 0.5 ? -1 : 1) : 0
      out[i] = last * 3.2 + drop
    }
  }
  return data
}

export function playNoise(kind: Noise, volume = 0.35): void {
  stopNoise()
  context ??= new AudioContext()
  const ctx = context
  void ctx.resume()
  const source = ctx.createBufferSource()
  source.buffer = buffer(ctx, kind)
  source.loop = true
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = kind === 'white' ? 9000 : kind === 'rain' ? 2600 : 900
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0, ctx.currentTime)
  gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + 1.2)
  source.connect(filter).connect(gain).connect(ctx.destination)
  source.start()
  stopCurrent = () => {
    gain.gain.cancelScheduledValues(ctx.currentTime)
    gain.gain.setValueAtTime(gain.gain.value, ctx.currentTime)
    gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.4)
    source.stop(ctx.currentTime + 0.45)
  }
}

export function stopNoise(): void {
  stopCurrent?.()
  stopCurrent = null
}

/** A soft two-note chime when a focus or rest period ends. */
export function chime(): void {
  context ??= new AudioContext()
  const ctx = context
  void ctx.resume()
  ;[660, 880].forEach((frequency, i) => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    const at = ctx.currentTime + i * 0.22
    osc.frequency.value = frequency
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(0.18, at + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.9)
    osc.connect(gain).connect(ctx.destination)
    osc.start(at)
    osc.stop(at + 1)
  })
}
