/// <reference lib="webworker" />
import { precacheAndRoute, cleanupOutdatedCaches, createHandlerBoundToURL } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { CacheFirst } from 'workbox-strategies';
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
    cacheName: 'bide-images',
    plugins: [new ExpirationPlugin({ maxEntries: 40 })],
  }),
);

// What some PDFs need to draw their text and pictures. The address has the version in it, so these never go stale.
registerRoute(
  ({ url }) => url.origin === self.location.origin && url.pathname.startsWith('/pdfjs/'),
  new CacheFirst({ cacheName: 'bide-pdf-files', plugins: [new ExpirationPlugin({ maxEntries: 80 })] }),
);

// Earlier versions used Google Fonts. Nothing asks for them anymore.
self.addEventListener('activate', event => {
  event.waitUntil(Promise.all(['google-fonts-stylesheets', 'google-fonts-webfonts'].map(name => caches.delete(name))));
});

// The page asks us to activate when the user accepts the update toast.
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});
