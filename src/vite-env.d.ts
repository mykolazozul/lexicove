/// <reference types="vite/client" />

declare const __APP_VERSION__: string

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string
}

// pdf.js's worker, run on the page when a worker can't start (src/lib/reader/pdf.ts).
declare module 'pdfjs-dist/build/pdf.worker.min.mjs'
