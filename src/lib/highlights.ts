import { compare, isCFI } from '../vendor/foliate-js/epubcfi.js';
import type { Highlight } from './storage';

/** Marker colors, mixed from the paintings. */
export const HIGHLIGHT_COLORS = [
  { name: 'Straw', value: '#f6cf57' },
  { name: 'Meadow', value: '#9ccb86' },
  { name: 'Poppy', value: '#f29a8a' },
  { name: 'Sea', value: '#8cc4e8' },
] as const;

/** Colors from earlier versions, and what they look like now. */
const RENAMED: Record<string, string> = {
  '#ffd54f': '#f6cf57',
  '#81c784': '#9ccb86',
  '#f06292': '#f29a8a',
  '#4fc3f7': '#8cc4e8',
  '#ba68c8': '#c3a5dd',
};

export const displayColor = (color: string) => RENAMED[color.toLowerCase()] ?? color;

const editedAt = (h: Highlight) => Date.parse(h.updated_at ?? h.created_at) || 0;

function comparePlaces(a: Highlight, b: Highlight): number {
  const [pa, pb] = [a.pdf?.[0], b.pdf?.[0]];
  if (pa && pb) return pa.page - pb.page || pa.rects[0][1] - pb.rects[0][1] || pa.rects[0][0] - pb.rects[0][0];
  if (isCFI.test(a.cfi_range) && isCFI.test(b.cfi_range)) {
    try {
      return compare(a.cfi_range, b.cfi_range);
    } catch {
      // Not a place this version understands. Fall through to when it was made.
    }
  }
  if (a.location !== undefined && b.location !== undefined) return a.location - b.location;
  return a.created_at.localeCompare(b.created_at);
}

export const inReadingOrder = (highlights: Highlight[]) => [...highlights].sort(comparePlaces);

/** Combines two copies of a book's highlights. The later edit wins, and so does a deletion that came after it. */
export function mergeHighlights(mine: Highlight[], theirs: Highlight[], deletions: Record<string, number> = {}): Highlight[] {
  const merged = new Map(mine.map(h => [h.id, h]));
  for (const h of theirs) {
    const existing = merged.get(h.id);
    if (!existing || editedAt(h) > editedAt(existing)) merged.set(h.id, h);
  }
  return [...merged.values()].filter(h => !((deletions[`highlight:${h.id}`] ?? 0) > editedAt(h)));
}

// ── Markdown ────────────────────────────────────────────

export interface NamedBook {
  title: string;
  author?: string;
}

const escape = (text: string) => text.replace(/[\\*_`[\]]/g, '\\$&').replace(/</g, '&lt;');
const quote = (text: string) => text.trim().split(/\s*\n\s*/).map(line => `> ${escape(line)}`).join('\n');

/** A book's highlights and notes, in the order they appear in it. Reads well in Obsidian, Notion and plain text. */
export function toMarkdown(book: NamedBook, highlights: Highlight[]): string {
  const parts = [`# ${escape(book.title)}`];
  if (book.author) parts.push(escape(book.author));
  let chapter = '';
  for (const h of inReadingOrder(highlights)) {
    if (h.chapter && h.chapter !== chapter) {
      chapter = h.chapter;
      parts.push(`## ${escape(chapter)}`);
    }
    parts.push(quote(h.text));
    if (h.pdf) parts.push(`Page ${h.pdf[0].page}`);
    if (h.note?.trim()) parts.push(h.note.trim());
  }
  return `${parts.join('\n\n')}\n`;
}

export const libraryToMarkdown = (books: { book: NamedBook; highlights: Highlight[] }[]) =>
  books.map(({ book, highlights }) => toMarkdown(book, highlights)).join('\n---\n\n');

export const fileNameFor = (title: string) =>
  title.replace(/[\\/]/g, ' ').replace(/[^\p{L}\p{N} .,'’&()-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Notes';
