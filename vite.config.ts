import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { VitePWA } from 'vite-plugin-pwa'

const require = createRequire(import.meta.url)

/**
 * The WebAssembly runtime of the desktop app's offline speech model (src/lib/whisperWorker.ts),
 * served from this site at /ort instead of a CDN, so the site's CSP can stay 'self'.
 */
function onnxRuntimeFiles() {
  return {
    name: 'lexicove-onnx-runtime',
    apply: 'build' as const,
    generateBundle(this: { emitFile: (file: { type: 'asset'; fileName: string; source: Uint8Array }) => void }) {
      // The package's exports hide its folder, so find it from its main entry.
      const dist = dirname(require.resolve('onnxruntime-web'))
      for (const name of ['ort-wasm-simd-threaded.wasm', 'ort-wasm-simd-threaded.mjs']) {
        this.emitFile({ type: 'asset', fileName: `ort/${name}`, source: readFileSync(join(dist, name)) })
      }
    },
  }
}

// Reading photos of pages (src/lib/reader/ocr.ts): Tesseract's worker, its engine and the English
// model, served from our own /ocr instead of a CDN. Loaded only when someone reads a photo.
const OCR_FILES: Record<string, () => string> = {
  'worker.min.js': () => join(dirname(require.resolve('tesseract.js')), '..', 'dist', 'worker.min.js'),
  'tesseract-core-lstm.wasm.js': () => join(dirname(require.resolve('tesseract.js-core')), 'tesseract-core-lstm.wasm.js'),
  'tesseract-core-simd-lstm.wasm.js': () => join(dirname(require.resolve('tesseract.js-core')), 'tesseract-core-simd-lstm.wasm.js'),
  'tesseract-core-relaxedsimd-lstm.wasm.js': () => join(dirname(require.resolve('tesseract.js-core')), 'tesseract-core-relaxedsimd-lstm.wasm.js'),
  'eng.traineddata.gz': () => join(dirname(require.resolve('@tesseract.js-data/eng')), '4.0.0_best_int', 'eng.traineddata.gz'),
}

function ocrFiles() {
  return {
    name: 'lexicove-ocr',
    generateBundle(this: { emitFile: (file: { type: 'asset'; fileName: string; source: Uint8Array }) => void }) {
      for (const [name, path] of Object.entries(OCR_FILES)) this.emitFile({ type: 'asset', fileName: `ocr/${name}`, source: readFileSync(path()) })
    },
    configureServer(server: { middlewares: { use: (fn: (req: { url?: string }, res: { setHeader: (k: string, v: string) => void; end: (b: Uint8Array) => void }, next: () => void) => void) => void } }) {
      server.middlewares.use((req, res, next) => {
        const name = req.url?.match(/^\/ocr\/([\w.-]+)$/)?.[1]
        const path = name ? OCR_FILES[name] : undefined
        if (!path) return next()
        res.setHeader('Content-Type', name!.endsWith('.js') ? 'text/javascript' : 'application/octet-stream')
        res.end(readFileSync(path()))
      })
    },
  }
}

/**
 * iPhones keep the home screen icon they saw first, by its address; a version in the address
 * makes Safari fetch the current logo when Lexicove is added again.
 */
function iconVersion() {
  return {
    name: 'lexicove-icon-version',
    enforce: 'post' as const,
    apply: 'build' as const,
    // After the PWA plugin has written its links into the finished page.
    closeBundle: {
      order: 'post' as const,
      handler() {
        const page = join(process.cwd(), 'dist', 'index.html')
        if (!existsSync(page)) return
        writeFileSync(page, readFileSync(page, 'utf8').replace('href="/apple-touch-icon-180x180.png"', 'href="/apple-touch-icon-180x180.png?v=2"'))
      },
    },
  }
}

// Tauri sets TAURI_ENV_* variables when it runs the dev/build commands.
// The desktop app ships its files locally, so it doesn't need a service worker.
const isTauri = Boolean(process.env.TAURI_ENV_PLATFORM)

export default defineConfig({
  clearScreen: false,
  envPrefix: ['VITE_', 'TAURI_ENV_'],
  define: {
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? '0.0.0'),
  },
  server: {
    port: 5173,
    strictPort: true,
  },
  build: {
    target: isTauri ? 'es2022' : 'es2020',
  },
  worker: { format: 'es' },
  plugins: [
    onnxRuntimeFiles(),
    ocrFiles(),
    iconVersion(),
    react(),
    tailwindcss(),
    VitePWA({
      disable: isTauri,
      registerType: 'autoUpdate',
      injectRegister: false,
      pwaAssets: { config: true },
      manifest: {
        name: 'Lexicove',
        short_name: 'Lexicove',
        description: 'Learn English words from your own Notion tables, as a game.',
        theme_color: '#000000',
        background_color: '#000000',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        categories: ['education', 'games'],
        // Long-press the installed app's icon (Android, Windows, macOS) for these.
        shortcuts: [
          { name: 'Quick review · 2 min', short_name: 'Quick review', url: '/learn/mix?quick=1', icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }] },
          { name: 'Word of the day', short_name: 'Word of the day', url: '/#word', icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }] },
          { name: 'Games', short_name: 'Games', url: '/games', icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }] },
        ],
        // Lets the website see that it is installed already (src/lib/install.ts).
        related_applications: [{ platform: 'webapp', url: 'https://lexicove.vercel.app/manifest.webmanifest' }],
      },
      workbox: {
        // Fonts stay out of the install download: with the Apple style (the default) they aren't
        // even used, and on a slow connection 350 KB of them would compete with the page itself.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
        // The desktop app's offline speech model stays out of the website's offline cache.
        globIgnores: ['**/transformers.web-*.js', '**/whisperWorker-*.js', 'ort/**', 'ocr/**', '**/pdf.worker*', '**/tesseract*', '**/mammoth*'],
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.destination === 'font',
            handler: 'CacheFirst',
            options: { cacheName: 'fonts', expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 365 } },
          },
        ],
        navigateFallback: '/index.html',
        // The desktop app's sign-in pages always come from the network: a browser holding an old
        // copy of the site showed a black page there after a release, and the app never signed in.
        navigateFallbackDenylist: [/^\/desktop\//],
        // A new version takes over at once, so no tab keeps running an old one after a release.
        skipWaiting: true,
        clientsClaim: true,
        // Streak reminders (public/push-sw.js).
        importScripts: ['push-sw.js'],
      },
    }),
  ],
})
