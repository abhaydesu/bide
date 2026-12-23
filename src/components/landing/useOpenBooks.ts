import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { isSupportedBookFile } from '../../lib/books';
import { storageReady } from '../../lib/startup';

type OpenStatus =
  | { kind: 'idle' }
  | { kind: 'busy'; name: string }
  | { kind: 'error'; message: string };

/**
 * Shared "open a book" behaviour for the landing page: pick or drop an
 * EPUB/PDF, add it to the library and go straight to the reader.
 * Nothing leaves the device.
 */
export function useOpenBooks() {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<OpenStatus>({ kind: 'idle' });

  const openFiles = async (files: File[]) => {
    const books = files.filter(isSupportedBookFile);
    if (books.length === 0) {
      if (files.length) setStatus({ kind: 'error', message: 'Bide opens EPUB and PDF files. Try another file.' });
      return;
    }
    setStatus({ kind: 'busy', name: books.length === 1 ? books[0].name : `${books.length} books` });
    try {
      // Only fetched once there's a book to keep, so it doesn't hold up the landing page.
      const [{ addOrFindBook }] = await Promise.all([import('../../lib/storage'), storageReady()]);
      const added = [];
      for (const file of books) added.push(await addOrFindBook(file));
      navigate(added.length === 1 ? `/read/${added[0].id}` : '/library');
    } catch (err) {
      console.error('Failed to add book from landing page:', err);
      setStatus({ kind: 'error', message: "Couldn't add that book. Check the file isn't damaged and try again." });
    }
  };

  const pick = () => inputRef.current?.click();

  const inputProps = {
    ref: inputRef,
    type: 'file' as const,
    multiple: true,
    accept: '.epub,.pdf,application/epub+zip,application/pdf',
    className: 'sr-only',
    tabIndex: -1,
    'aria-hidden': true,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      void openFiles(Array.from(e.target.files ?? []));
      e.target.value = '';
    },
  };

  return { inputProps, pick, openFiles, status, busy: status.kind === 'busy' };
}
