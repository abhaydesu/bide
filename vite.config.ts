import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import type { Plugin } from 'vite'

/**
 * Books are other people's files. Their scripts are stripped before they're shown (see src/lib/sanitize.ts), and this
 * is the second lock: nothing but bide's own code runs, and nothing can be sent anywhere except a word to Wiktionary.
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
  "connect-src 'self' blob: data: https://en.wiktionary.org",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ')

const contentSecurityPolicy = (): Plugin => ({
  name: 'content-security-policy',
  apply: 'build', // the dev server needs inline scripts
  transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: POLICY }, injectTo: 'head-prepend' }],
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    contentSecurityPolicy(),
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
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
      manifest: {
        id: '/',
        name: 'bide',
        short_name: 'bide',
        description: 'A private, offline e-book reader for EPUB and PDF. Your books, highlights and notes stay on your device.',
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
        // "Open with bide" for .epub/.pdf files (installed app, Chromium desktop).
        file_handlers: [
          {
            action: '/open',
            accept: {
              'application/epub+zip': ['.epub'],
              'application/pdf': ['.pdf'],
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
              { name: 'books', accept: ['application/epub+zip', 'application/pdf', '.epub', '.pdf'] },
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
