import { fingerprint } from './hash';
import { addImported } from './storage';

interface Clipping {
  text: string;
  /** Where it starts, in Kindle's own numbers. */
  location?: number;
  note?: string;
  at?: number;
}

export interface ClippedBook {
  title: string;
  author?: string;
  highlights: Clipping[];
}

const RULE = /^={10}\s*$/m;
/** "Your Note", in the languages a Kindle can be set to. Everything else with words in it is a highlight. */
const NOTE = /\b(note|notiz|nota|notitie)\b|заметка|メモ|笔记|筆記/i;

/** "Finch, Ada" as Kindle files it, "Ada Finch" as people say it. */
const spoken = (author: string) =>
  author.split(';').map(a => a.trim()).filter(Boolean).map(a => a.replace(/^([^,]+),\s*([^,]+)$/, '$2 $1')).join(', ');

function parseTitle(line: string): { title: string; author?: string } {
  // The author is in the last brackets, which may have some of their own inside.
  let depth = 0;
  for (let i = line.length - 1; line.endsWith(')') && i > 0; i--) {
    if (line[i] === ')') depth++;
    if (line[i] === '(' && --depth === 0) return { title: line.slice(0, i).trim() || line, author: spoken(line.slice(i + 1, -1)) || undefined };
  }
  return { title: line };
}

function parseWhen(part: string): number | undefined {
  // "Added on Monday, April 3, 2023 10:11:12 PM", or the other way around in Britain. Other languages can't be read this way.
  const at = Date.parse(part.replace(/^[^,]*,\s*/, ''));
  return Number.isNaN(at) ? undefined : at;
}

/** Reads "My Clippings.txt", the file a Kindle keeps every highlight and note in. */
export function parseClippings(file: string): ClippedBook[] {
  const books = new Map<string, ClippedBook & { notes: (Clipping & { end: number })[]; ends: Map<Clipping, number> }>();
  for (const entry of file.replace(/\uFEFF/g, '').replace(/\r\n?/g, '\n').split(RULE)) {
    const [heading = '', details = '', ...rest] = entry.trim().split('\n');
    const text = rest.join('\n').trim();
    if (!heading || !details.startsWith('-') || !text) continue; // a bookmark, or the end of the file
    const parts = details.split('|');
    // The page may come first, the location after it, and the date always last.
    const place = (parts.length > 1 ? parts.slice(0, -1) : parts).at(-1)!.match(/(\d+)(?:-(\d+))?/);
    const start = place ? Number(place[1]) : undefined;
    // "1170-72" is short for "1170-1172".
    const end = place?.[2] ? Number(place[1].slice(0, Math.max(0, place[1].length - place[2].length)) + place[2]) : start;
    const clipping: Clipping = { text, location: start, at: parseWhen(parts.at(-1)!) };

    const title = heading.trim();
    if (!books.has(title)) books.set(title, { ...parseTitle(title), highlights: [], notes: [], ends: new Map() });
    const book = books.get(title)!;
    if (NOTE.test(parts[0])) {
      book.notes.push({ ...clipping, end: end ?? 0 });
      continue;
    }
    // Changing a highlight on a Kindle adds another, and leaves the first one there.
    book.highlights = book.highlights.filter(h => {
      const overlaps = h.location !== undefined && start !== undefined && h.location <= end! && book.ends.get(h)! >= start;
      return !(overlaps || h.location === start) || !(h.text.includes(text) || text.includes(h.text));
    });
    book.highlights.push(clipping);
    book.ends.set(clipping, end ?? 0);
  }

  return [...books.values()].map(({ notes, ends, ...book }) => {
    for (const { end, ...note } of notes) {
      const on = book.highlights.findLast(h => h.location !== undefined && h.location <= end && ends.get(h)! >= end);
      if (on) on.note = [on.note, note.text].filter(Boolean).join('\n\n');
      else book.highlights.push(note);
    }
    return book;
  });
}

export const looksLikeClippings = (text: string) => RULE.test(text) && /^\uFEFF?[^\n]+\n- .*\|/.test(text.replace(/\r\n?/g, '\n'));

/** Adds a Kindle's highlights to the library. Doing it again only adds what's new. */
export async function importClippings(file: string): Promise<{ highlights: number; books: number }> {
  const total = { highlights: 0, books: 0 };
  const now = Date.now();
  for (const { title, author, highlights } of parseClippings(file)) {
    const added = await addImported({ title, author }, highlights.map((h, i) => ({
      id: `kindle-${fingerprint(`${title}\n${h.text}`)}`,
      text: h.text,
      note: h.note,
      location: h.location,
      created_at: new Date(h.at ?? now + i).toISOString(),
    })));
    total.highlights += added;
    if (added) total.books += 1;
  }
  return total;
}
