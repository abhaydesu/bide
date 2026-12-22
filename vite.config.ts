import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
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
          'fonts/geist-sans/Geist-Variable.woff2',
          'fonts/geist-pixel/GeistPixel-Square.woff2',
          'fonts/host-grotesk/HostGrotesk-Variable.woff2',
          'icons/favicon-32.png',
          'icons/apple-touch-icon.png',
          'logo-only.png',
          'logo-dark-only.png',
        ],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
      manifest: {
        id: '/',
        name: 'lexiq',
        short_name: 'lexiq',
        description: 'A private, offline e-book reader for EPUB and PDF. Your books, highlights and notes stay on your device.',
        start_url: '/library',
        scope: '/',
        display: 'standalone',
        background_color: '#111215',
        theme_color: '#111215',
        categories: ['books', 'education', 'productivity'],
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        // "Open with lexiq" for .epub/.pdf files (installed app, Chromium desktop).
        file_handlers: [
          {
            action: '/open',
            accept: {
              'application/epub+zip': ['.epub'],
              'application/pdf': ['.pdf'],
            },
          },
        ],
        // "Share → lexiq" from other apps (installed app, Android).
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
