import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { addOrFindBook, isSupportedBookFile } from '../lib/storage';
import { INCOMING_CACHE } from '../lib/pwa-constants';

/** File System Access "launch queue" (Chromium, installed app opened via a file). */
interface LaunchParams {
  files: FileSystemFileHandle[];
}
declare global {
  interface Window {
    launchQueue?: { setConsumer: (consumer: (params: LaunchParams) => void) => void };
  }
}

/** Files shared from another app, parked in a cache by the service worker. */
async function takeSharedFiles(): Promise<File[]> {
  if (!('caches' in window)) return [];
  const cache = await caches.open(INCOMING_CACHE);
  const files: File[] = [];
  for (const request of await cache.keys()) {
    const response = await cache.match(request);
    if (response) {
      const blob = await response.blob();
      const name = decodeURIComponent(response.headers.get('X-File-Name') ?? 'book');
      files.push(new File([blob], name, { type: blob.type }));
    }
    await cache.delete(request);
  }
  return files;
}

/**
 * Landing route for books arriving from outside: "Open with lexiq" on desktop
 * and "Share → lexiq" on Android. Imports them and opens the reader.
 */
export function OpenFiles() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const handled = useRef(false);

  useEffect(() => {
    document.title = 'lexiq';

    const importFiles = async (files: File[]) => {
      if (handled.current) return;
      handled.current = true;

      const books = files.filter(isSupportedBookFile);
      if (books.length === 0) {
        setError(files.length ? 'lexiq can open EPUB and PDF files.' : null);
        if (!files.length) navigate('/library', { replace: true });
        return;
      }
      try {
        const added = [];
        for (const file of books) added.push(await addOrFindBook(file));
        navigate(added.length === 1 ? `/read/${added[0].id}` : '/library', { replace: true });
      } catch (err) {
        console.error('Failed to import opened files:', err);
        setError('Something went wrong while adding this book.');
      }
    };

    if (params.get('source') === 'share') {
      takeSharedFiles().then(importFiles).catch(() => importFiles([]));
      return;
    }

    if (window.launchQueue) {
      window.launchQueue.setConsumer(async ({ files }) => {
        importFiles(await Promise.all(files.map(handle => handle.getFile())));
      });
    }
    // Nothing arrived (e.g. someone visited /open directly): go to the library.
    const fallback = setTimeout(() => importFiles([]), 2000);
    return () => clearTimeout(fallback);
  }, [navigate, params]);

  return (
    <div className="flex flex-col items-center justify-center h-screen bg-ink-bg text-ink-text gap-4 px-6 text-center">
      {error ? (
        <>
          <p className="text-ink-text-muted">{error}</p>
          <button
            onClick={() => navigate('/library', { replace: true })}
            className="px-6 py-3 bg-ink-surface hover:bg-ink-border/50 border border-ink-border text-xs uppercase tracking-wider font-semibold rounded-lg transition-colors"
          >
            Go to library
          </button>
        </>
      ) : (
        <>
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-ink-text/50" />
          <p className="text-sm text-ink-text-muted">Adding to your library…</p>
        </>
      )}
    </div>
  );
}
