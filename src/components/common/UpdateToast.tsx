import { RefreshCw, X } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';

const HOUR = 60 * 60 * 1000;

/**
 * Registers the service worker and offers new versions politely: we never
 * reload on our own, since that would yank someone out of their book.
 */
export function UpdateToast() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      // Long-lived installed sessions: check for a new version hourly.
      if (registration) setInterval(() => registration.update().catch(() => {}), HOUR);
    },
    onRegisterError(err) {
      console.warn('Service worker registration failed:', err);
    },
  });

  if (!needRefresh) return null;

  return (
    <div
      role="status"
      className="fixed bottom-24 md:bottom-6 left-4 max-w-[calc(100vw-2rem)] z-[200] flex items-center gap-3 rounded-full border border-ink-border/60 bg-ink-surface/90 backdrop-blur-xl pl-4 pr-2 py-2 shadow-lg animate-fade-in"
    >
      <span className="text-sm text-ink-text">A new version of lexiq is ready.</span>
      <button
        onClick={() => updateServiceWorker(true)}
        className="px-3 py-1.5 text-xs font-medium rounded-full bg-ink-text text-ink-bg hover:opacity-90 transition-opacity flex items-center gap-1.5"
      >
        <RefreshCw size={12} />
        Reload
      </button>
      <button
        onClick={() => setNeedRefresh(false)}
        aria-label="Later"
        className="p-1 text-ink-text-muted hover:text-ink-text transition-colors"
      >
        <X size={14} />
      </button>
    </div>
  );
}
