import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { isSupportedBookFile } from '../lib/books';
import { addOrFindBook } from '../lib/storage';
import { INCOMING_CACHE } from '../lib/pwa-constants';
import '../bide.css';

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

/** The book our own browser extension fetched (see extension/). Resolves with nothing if it never comes. */
function takeExtensionBook(signal: AbortSignal): Promise<File[]> {
  return new Promise(resolve => {
    const timer = setTimeout(() => resolve([]), 20_000);
    const ask = () => window.postMessage({ type: 'bide:ready' }, location.origin);
    window.addEventListener('message', event => {
      if (event.source !== window || event.origin !== location.origin) return;
      if (event.data?.type === 'bide:hello') ask();
      if (event.data?.type !== 'bide:book' || !(event.data.buffer instanceof ArrayBuffer)) return;
      clearTimeout(timer);
      resolve([new File([event.data.buffer], String(event.data.name), { type: String(event.data.mime) })]);
    }, { signal });
    ask();
  });
}

/**
 * Landing route for books arriving from outside: "Open with bide" on desktop
 * "Share → bide" on Android, and the browser extension. Imports them and opens the reader.
 */
export function OpenFiles() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const handled = useRef(false);

  useEffect(() => {
    document.title = 'bide';

    const importFiles = async (files: File[]) => {
      if (handled.current) return;
      handled.current = true;

      const books = files.filter(isSupportedBookFile);
      if (books.length === 0) {
        setError(files.length ? 'Bide opens EPUB and PDF files. Try another file.' : null);
        if (!files.length) navigate('/library', { replace: true });
        return;
      }
      try {
        const added = [];
        for (const file of books) added.push(await addOrFindBook(file));
        navigate(added.length === 1 ? `/read/${added[0].id}` : '/library', { replace: true });
      } catch (err) {
        console.error('Failed to import opened files:', err);
        setError('The book couldn’t be added. Check the file isn’t damaged and try again.');
      }
    };

    if (params.get('source') === 'share') {
      takeSharedFiles().then(importFiles).catch(() => importFiles([]));
      return;
    }

    if (params.get('source') === 'extension') {
      if (params.has('failed')) {
        setError('The link didn’t lead to an EPUB or PDF. Some sites want you to sign in first. Download the book there, then open the file here.');
        return;
      }
      const listening = new AbortController();
      void takeExtensionBook(listening.signal).then(files => {
        if (!listening.signal.aborted) void importFiles(files);
      });
      return () => listening.abort();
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

  if (error) {
    return (
      <main className="bide l-message">
        <h1>That didn’t open</h1>
        <p>{error}</p>
        <Link to="/library" className="l-btn">Go to library</Link>
      </main>
    );
  }
  return <main className="bide l-message"><p role="status">Adding to your library…</p></main>;
}
