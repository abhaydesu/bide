import { createReadStream, readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import type { Plugin } from 'vite'

/**
 * Books are other people's files. Their scripts are stripped before they're shown (see src/lib/sanitize.ts), and this
 * is the second lock: nothing but bide's own code runs, and nothing can be sent anywhere but the places below.
 */
const POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "worker-src 'self' blob:",
  "style-src 'self' 'unsafe-inline' blob:",
  "img-src 'self' blob: data:",
  "font-src 'self' blob: data:",
  "media-src 'self' blob:",
  "frame-src 'self' blob:",
  // Words to look up, books to look for, and what people connect themselves: Readwise and Dropbox.
  "connect-src 'self' blob: data: https://en.wiktionary.org https://www.gutenberg.org https://readwise.io https://api.dropboxapi.com https://content.dropboxapi.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ')

const contentSecurityPolicy = (): Plugin => ({
  name: 'content-security-policy',
  apply: 'build', // the dev server needs inline scripts
  transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: POLICY }, injectTo: 'head-prepend' }],
})

/**
 * PDF.js's character maps, fonts and image decoders, about 3 MB that most PDFs never need. They're served beside the app
 * under the version of PDF.js they belong to, and fetched one at a time when a page asks (see src/lib/pdfjs.ts).
 */
const pdfFiles = (): Plugin => {
  const root = dirname(createRequire(import.meta.url).resolve('pdfjs-dist/package.json'))
  const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { version: string }
  const files = new Map<string, string>(['cmaps', 'standard_fonts', 'wasm', 'iccs'].flatMap(directory =>
    readdirSync(join(root, directory)).map(name => [`pdfjs/${version}/${directory}/${name}`, join(root, directory, name)] as const)))
  return {
    name: 'pdf-files',
    generateBundle() {
      for (const [fileName, path] of files) this.emitFile({ type: 'asset', fileName, source: readFileSync(path) })
    },
    configureServer({ middlewares }) {
      middlewares.use((request, response, next) => {
        const path = files.get((request.url ?? '').slice(1).split('?')[0])
        if (!path) return next()
        if (path.endsWith('.js')) response.setHeader('Content-Type', 'text/javascript')
        if (path.endsWith('.wasm')) response.setHeader('Content-Type', 'application/wasm')
        createReadStream(path).pipe(response)
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    contentSecurityPolicy(),
    pdfFiles(),
    VitePWA({
      // Custom worker so we can receive files shared from other apps (share_target).
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      // We show our own "update available" toast instead of reloading mid-read.
      registerType: 'prompt',
      injectRegister: false,
      injectManifest: {
        // App shell, PDF worker, the fonts we actually use and small icons
        // (manifest icons are added by the plugin itself).
        // The paintings and background PNGs are cached on first view instead (see sw.ts).
        globPatterns: [
          '**/*.{js,mjs,css,html}',
          'fonts/host-grotesk/HostGrotesk-Variable.woff2',
          'fonts/book/*.woff2',
          'icons/favicon-32.png',
          'icons/apple-touch-icon.png',
          'logo-dark-only.png',
        ],
        // Kept once a book has needed them instead (see sw.ts).
        globIgnores: ['pdfjs/**'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
      manifest: {
        id: '/',
        name: 'bide',
        short_name: 'bide',
        description: 'A private, offline e-book reader for EPUB, PDF, Kindle files and comics. Your books, highlights and notes stay on your device.',
        start_url: '/library',
        scope: '/',
        display: 'standalone',
        background_color: '#fefefe',
        theme_color: '#fefefe',
        categories: ['books', 'education', 'productivity'],
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        // "Open with bide" for book files (installed app, Chromium desktop).
        file_handlers: [
          {
            action: '/open',
            accept: {
              'application/epub+zip': ['.epub'],
              'application/pdf': ['.pdf'],
              'application/x-mobipocket-ebook': ['.mobi', '.azw3', '.azw', '.prc'],
              'application/x-fictionbook+xml': ['.fb2', '.fbz'],
              'application/vnd.comicbook+zip': ['.cbz'],
            },
          },
        ],
        // "Share → bide" from other apps (installed app, Android).
        share_target: {
          action: '/share-target',
          method: 'POST',
          enctype: 'multipart/form-data',
          params: {
            files: [
              { name: 'books', accept: ['application/epub+zip', 'application/pdf', 'application/x-mobipocket-ebook', 'application/x-fictionbook+xml', 'application/vnd.comicbook+zip', '.epub', '.pdf', '.mobi', '.azw3', '.fb2', '.cbz'] },
            ],
          },
        },
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
})
