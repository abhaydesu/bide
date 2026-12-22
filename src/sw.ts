/// <reference lib="webworker" />
import { precacheAndRoute, cleanupOutdatedCaches, createHandlerBoundToURL } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { CacheFirst, StaleWhileRevalidate } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';
import { INCOMING_CACHE } from './lib/pwa-constants';

declare const self: ServiceWorkerGlobalScope;

// ---------------------------------------------------------------------------
// Share target: files shared from other apps arrive as a multipart POST.
// Park them in a cache and hand off to the /open page, which imports them.
// Registered before Workbox so it sees the POST first.
// ---------------------------------------------------------------------------
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'POST' || url.pathname !== '/share-target') return;

  event.respondWith((async () => {
    try {
      const form = await event.request.formData();
      const files = form.getAll('books').filter((f): f is File => f instanceof File);
      const cache = await caches.open(INCOMING_CACHE);
      await Promise.all(files.map((file, i) =>
        cache.put(
          `/__incoming/${Date.now()}-${i}`,
          new Response(file, {
            headers: {
              'Content-Type': file.type || 'application/octet-stream',
              'X-File-Name': encodeURIComponent(file.name),
            },
          }),
        ),
      ));
    } catch (err) {
      console.error('Share target failed:', err);
    }
    return Response.redirect('/open?source=share', 303);
  })());
});

// ---------------------------------------------------------------------------
// App shell
// ---------------------------------------------------------------------------
cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);

// SPA: every in-scope navigation gets the cached index.html.
registerRoute(new NavigationRoute(createHandlerBoundToURL('/index.html')));

// Large decorative images in /public: cache on first view.
registerRoute(
  ({ request, url }) => request.destination === 'image' && url.origin === self.location.origin,
  new CacheFirst({
    cacheName: 'lexiq-images',
    plugins: [new ExpirationPlugin({ maxEntries: 40 })],
  }),
);

// Google Fonts (Lora, used in the reader).
registerRoute(
  ({ url }) => url.origin === 'https://fonts.googleapis.com',
  new StaleWhileRevalidate({ cacheName: 'google-fonts-stylesheets' }),
);
registerRoute(
  ({ url }) => url.origin === 'https://fonts.gstatic.com',
  new CacheFirst({
    cacheName: 'google-fonts-webfonts',
    plugins: [new ExpirationPlugin({ maxEntries: 30, maxAgeSeconds: 365 * 24 * 60 * 60 })],
  }),
);

// The page asks us to activate when the user accepts the update toast.
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});
