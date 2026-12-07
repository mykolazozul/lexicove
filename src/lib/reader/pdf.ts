// Opening a PDF with pdf.js. It reads the file in a background worker; where that worker can't
// start (some app windows, a stale cached copy of its file) the promise would wait forever and the
// page would spin. So: if the worker hasn't answered within a few seconds, the PDF is opened again
// with the worker's code run on the page itself — slower on a big book, but it always opens.

type PdfJs = typeof import('pdfjs-dist')
export type Pdf = import('pdfjs-dist').PDFDocumentProxy

const WORKER_WAIT_MS = 6000

let lib: Promise<PdfJs> | null = null
let inline = false

function load(): Promise<PdfJs> {
  if (!lib) {
    lib = import('pdfjs-dist').then((pdfjs) => {
      pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()
      return pdfjs
    })
  }
  return lib
}

/** pdf.js itself (for its text layer and the like). */
export const pdfjsLib = load

/** The worker's code on the page: pdf.js uses it instead of starting a worker. */
async function runInline(): Promise<void> {
  if (inline) return
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs')
  ;(globalThis as { pdfjsWorker?: unknown }).pdfjsWorker = worker
  inline = true
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | 'timeout'> {
  return Promise.race([promise, new Promise<'timeout'>((resolve) => setTimeout(() => resolve('timeout'), ms))])
}

/** Opens a PDF from its bytes, falling back to the worker-less way when the worker is stuck. */
export async function openPdf(data: ArrayBuffer): Promise<Pdf> {
  const pdfjs = await load()
  if (!inline) {
    const task = pdfjs.getDocument({ data: new Uint8Array(data.slice(0)) })
    const first = await withTimeout(task.promise, WORKER_WAIT_MS).catch(() => 'timeout' as const)
    if (first !== 'timeout') return first
    void task.destroy().catch(() => {})
    await runInline()
  }
  return pdfjs.getDocument({ data: new Uint8Array(data.slice(0)) }).promise
}
