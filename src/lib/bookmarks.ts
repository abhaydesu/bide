import { collapse, compare, isCFI } from '../vendor/foliate-js/epubcfi.js';
import type { Bookmark, ReadingPosition } from './storage';

function comparePositions(a: ReadingPosition, b: ReadingPosition): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  if (!isCFI.test(String(a)) || !isCFI.test(String(b))) return NaN;
  try {
    return compare(String(a), String(b));
  } catch {
    return NaN; // not a place this version understands
  }
}

/** The bookmark on the page that's showing, if there is one. Pages move when the type changes size, so it's the first word that counts. */
export function bookmarkOn(bookmarks: Bookmark[], position: ReadingPosition): Bookmark | undefined {
  if (typeof position === 'number') return bookmarks.find(b => b.position === position);
  if (!isCFI.test(position)) return undefined;
  const [start, end] = [collapse(position), collapse(position, true)];
  return bookmarks.find(b => {
    if (typeof b.position !== 'string' || !isCFI.test(b.position)) return false;
    const first = collapse(b.position);
    return comparePositions(first, start) === 0 || (comparePositions(first, start) > 0 && comparePositions(first, end) < 0);
  });
}

export const bookmarksInOrder = (bookmarks: Bookmark[]) =>
  [...bookmarks].sort((a, b) => comparePositions(a.position, b.position) || a.created_at.localeCompare(b.created_at));

/** Bookmarks never change, so two copies differ only in what was added and what was taken away. */
export function mergeBookmarks(mine: Bookmark[], theirs: Bookmark[], deletions: Record<string, number> = {}): Bookmark[] {
  const all = new Map([...theirs, ...mine].map(b => [b.id, b]));
  return [...all.values()].filter(b => !((deletions[`bookmark:${b.id}`] ?? 0) > Date.parse(b.created_at)));
}
