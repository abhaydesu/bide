import type { BookMetadata, BookStatus } from './storage';

export const STATUSES: { value: BookStatus; label: string }[] = [
  { value: 'reading', label: 'Reading' },
  { value: 'want-to-read', label: 'Want to read' },
  { value: 'finished', label: 'Finished' },
  { value: 'abandoned', label: 'Did not finish' },
];

/** The title and author someone typed in, or the best guess from the file name ("Title - Author.epub"). */
export function describeBook(book: BookMetadata): { title: string; author?: string } {
  if (book.title) return { title: book.title, author: book.author || undefined };
  const clean = book.name.replace(/\.(epub|pdf)$/i, '').replace(/_/g, ' ').trim();
  // The spaces matter: "Catch-22" is one title.
  const [title, ...rest] = clean.split(/\s+[-–—]\s+/);
  return { title: title.trim() || clean, author: rest.join(', ').trim() || book.author || undefined };
}

export function timeAgo(timestamp: number): string {
  const minutes = Math.floor((Date.now() - timestamp) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  return `on ${new Date(timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
}

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function isSupportedBookFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return name.endsWith('.epub') || name.endsWith('.pdf') ||
    file.type === 'application/epub+zip' || file.type === 'application/pdf';
}
