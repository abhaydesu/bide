import { lazy, useEffect } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { UpdateToast } from './components/common/UpdateToast';
import { storageReady } from './lib/startup';

// Each page loads on its own, so opening a book doesn't wait for the landing page's paintings.
const Home = lazy(() => import('./pages/Home').then(m => ({ default: m.Home })));
// These read saved books. Storage gets ready while the page itself downloads.
const Library = lazy(() => Promise.all([import('./pages/Library'), storageReady()]).then(([m]) => ({ default: m.Library })));
const ReaderPage = lazy(() => Promise.all([import('./pages/Reader'), storageReady()]).then(([m]) => ({ default: m.ReaderPage })));
const OpenFiles = lazy(() => Promise.all([import('./pages/OpenFiles'), storageReady()]).then(([m]) => ({ default: m.OpenFiles })));
const ConnectDropbox = lazy(() => Promise.all([import('./pages/ConnectDropbox'), storageReady()]).then(([m]) => ({ default: m.ConnectDropbox })));

/** Keeps the library in step with other devices, and notes with other apps, everywhere but the landing page. */
function useSyncing() {
  const inside = useLocation().pathname !== '/';
  useEffect(() => {
    if (!inside) return;
    const connections = storageReady().then(() => import('./lib/connections'));
    connections.then(c => c.startConnections()).catch(err => console.error('Couldn’t start syncing:', err));
    // Someone switching windows may have just read on another device, or be about to.
    const sync = () => void connections.then(c => c.runConnections(), () => {});
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, [inside]);
}

function App() {
  useSyncing();
  return (
    <ErrorBoundary>
      {/* No <Suspense>: React holds a page back for 300 ms after showing a fallback. The router keeps the last page up while the next one loads. */}
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/library" element={<Library />} />
        <Route path="/read/:id" element={<ReaderPage />} />
        <Route path="/open" element={<OpenFiles />} />
        <Route path="/sync/dropbox" element={<ConnectDropbox />} />
      </Routes>
      <UpdateToast />
    </ErrorBoundary>
  );
}

export default App;
