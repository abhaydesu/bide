import { useLocation } from 'react-router-dom';
import { X } from './icons';
import { useRegisterSW } from 'virtual:pwa-register/react';
import '../../bide.css';

const HOUR = 60 * 60 * 1000;

/**
 * Registers the service worker and offers new versions politely: we never
 * reload on our own, since that would yank someone out of their book.
 */
export function UpdateToast() {
  const { pathname } = useLocation();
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

  // Not over a book. It can wait until they're back in the library.
  if (!needRefresh || pathname.startsWith('/read/')) return null;

  return (
    <aside role="status" className="bide l-update">
      <p>A new version of bide is ready.</p>
      <button type="button" className="l-btn" onClick={() => updateServiceWorker(true)}>Reload</button>
      <button type="button" className="l-update-close" onClick={() => setNeedRefresh(false)} aria-label="Later"><X size={18} /></button>
    </aside>
  );
}
