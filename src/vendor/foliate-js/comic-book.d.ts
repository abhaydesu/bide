import type { FoliateBook } from './epub.js';

interface Archive {
  entries: { filename: string }[];
  loadBlob: (name: string) => Promise<Blob | null>;
  getSize: (name: string) => number;
}
export function makeComicBook(archive: Archive, file: File): FoliateBook;
