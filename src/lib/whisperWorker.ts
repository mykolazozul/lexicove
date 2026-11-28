// Runs the speech model in its own worker, so the memory it takes is freed entirely when the app
// closes the worker (src/lib/offlineSpeech.ts does that after a minute of not being used).

/// <reference lib="webworker" />

type Transcriber = ((audio: Float32Array) => Promise<{ text: string } | Array<{ text: string }>>) & { dispose?: () => Promise<void> }

const MODEL = 'onnx-community/whisper-tiny.en'

let transcriber: Promise<Transcriber> | null = null

function load(wasmBase: string | null): Promise<Transcriber> {
  transcriber ??= (async () => {
    const { env, pipeline } = await import('@huggingface/transformers')
    // The WebAssembly runtime comes from this site (vite.config.ts copies it to /ort), not a CDN.
    if (wasmBase) env.backends.onnx.wasm!.wasmPaths = { wasm: `${wasmBase}ort-wasm-simd-threaded.wasm`, mjs: `${wasmBase}ort-wasm-simd-threaded.mjs` }
    env.backends.onnx.wasm!.numThreads = 1
    env.allowLocalModels = false
    const files = new Map<string, { loaded: number; total: number }>()
    const model = await pipeline('automatic-speech-recognition', MODEL, {
      dtype: 'q8',
      device: 'wasm',
      progress_callback: (event: { status: string; file?: string; loaded?: number; total?: number }) => {
        if (event.status !== 'progress' || !event.file) return
        files.set(event.file, { loaded: event.loaded ?? 0, total: event.total ?? 0 })
        const all = [...files.values()]
        const total = all.reduce((sum, file) => sum + file.total, 0)
        if (total > 0) postMessage({ type: 'progress', percent: Math.round((all.reduce((sum, file) => sum + file.loaded, 0) / total) * 100) })
      },
    })
    return model as unknown as Transcriber
  })()
  return transcriber
}

self.onmessage = async (event: MessageEvent<{ type: 'load'; wasmBase: string | null } | { type: 'transcribe'; id: number; audio: Float32Array }>) => {
  const message = event.data
  try {
    if (message.type === 'load') {
      await load(message.wasmBase)
      postMessage({ type: 'ready' })
    } else {
      const model = await load(null)
      const output = await model(message.audio)
      const text = (Array.isArray(output) ? output[0]?.text : output.text)?.trim() ?? ''
      postMessage({ type: 'text', id: message.id, text })
    }
  } catch (error) {
    transcriber = null
    postMessage({ type: 'error', id: 'id' in message ? message.id : null, message: String(error) })
  }
}
