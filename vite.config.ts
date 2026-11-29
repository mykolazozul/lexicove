import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { readFileSync } from 'node:fs'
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
        // Lets the website see that it is installed already (src/lib/install.ts).
        related_applications: [{ platform: 'webapp', url: 'https://lexicove.vercel.app/manifest.webmanifest' }],
      },
      workbox: {
        // Fonts stay out of the install download: with the Apple style (the default) they aren't
        // even used, and on a slow connection 350 KB of them would compete with the page itself.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
        // The desktop app's offline speech model stays out of the website's offline cache.
        globIgnores: ['**/transformers.web-*.js', '**/whisperWorker-*.js', 'ort/**'],
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.destination === 'font',
            handler: 'CacheFirst',
            options: { cacheName: 'fonts', expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 365 } },
          },
        ],
        navigateFallback: '/index.html',
        // Streak reminders (public/push-sw.js).
        importScripts: ['push-sw.js'],
      },
    }),
  ],
})
