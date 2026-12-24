import './polyfills';
import localforage from 'localforage';
import { describeBook } from './books';
import { Connection, oneTabAtATime } from './connection';
import { fingerprint } from './hash';
import { fileNameFor, toMarkdown } from './highlights';
import { askToUse, explainFolder, folderFrom, mayUse } from './local-folder';
import { getAllBookMetadata, getAllHighlights } from './storage';
import type { BookMetadata, Highlight } from './storage';
import type { SyncFolder } from './sync';

const FOLDER_KEY = 'bide_notes_folder';

/** Bide's part of a file. The code says what bide wrote, so it can tell when someone has changed it since. */
const PART = /<!-- bide:(\w+)[^\n]*-->\n([\s\S]*?)\n<!-- \/bide -->/;
const partOf = (notes: string) => `<!-- bide:${fingerprint(notes)} Bide keeps this part up to date. Write above or below it. -->\n${notes}\n<!-- /bide -->`;

/** What's in a file after an update. Null when it isn't bide's to change. */
function updated(before: string | null, notes: string): string | null {
  if (before === null) return `${partOf(notes)}\n`;
  const [, code, body] = before.replace(/\r\n/g, '\n').match(PART) ?? [];
  if (code === undefined || fingerprint(body) !== code) return null;
  return body === notes ? before : before.replace(/\r\n/g, '\n').replace(PART, () => partOf(notes));
}

/** Writes a Markdown file for every book with highlights. Whatever people wrote in those files themselves stays. */
export async function writeNotes(folder: SyncFolder, books: BookMetadata[], highlights: Highlight[]): Promise<{ written: number; leftAlone: number }> {
  const count = { written: 0, leftAlone: 0 };
  const byBook = Map.groupBy(highlights, h => h.book_id);
  const taken = new Set<string>();
  // The oldest first, so a second book with the same title doesn't take over the first one's file.
  for (const book of books.toSorted((a, b) => a.addedAt - b.addedAt)) {
    const marks = byBook.get(book.id);
    if (!marks) continue;
    const named = describeBook(book);
    const base = fileNameFor(named.title);
    const names = [base, ...(named.author ? [`${base}, ${fileNameFor(named.author)}`] : [])];
    let name = names.find(n => !taken.has(n.toLowerCase()));
    for (let n = 2; !name; n++) if (!taken.has(`${base} ${n}`.toLowerCase())) name = `${base} ${n}`;
    taken.add(name.toLowerCase());

    const path = `${name}.md`;
    const before = await (await folder.read(path))?.text() ?? null;
    const after = updated(before, toMarkdown(named, marks).trim());
    if (after === null) count.leftAlone += 1;
    else if (after !== before) {
      await folder.write(path, new Blob([after], { type: 'text/markdown' }));
      count.written += 1;
    }
  }
  return count;
}

/** Keeps highlights in a folder as Markdown, for Obsidian and the like. */
export class NotesFolder extends Connection {
  #folder: FileSystemDirectoryHandle | null = null;

  async start() {
    this.#folder ??= await localforage.getItem<FileSystemDirectoryHandle>(FOLDER_KEY);
    await this.run();
  }

  async connect(folder: FileSystemDirectoryHandle) {
    this.#folder = folder;
    await localforage.setItem(FOLDER_KEY, folder).catch(err => console.error('Couldn’t remember the folder:', err));
    await this.run();
  }

  /** Asks to be let back in. Has to come from a click. */
  async wake() {
    if (this.#folder && await askToUse(this.#folder)) await this.run();
  }

  async disconnect() {
    await this.finished();
    this.#folder = null;
    await localforage.removeItem(FOLDER_KEY);
    this.set({ status: 'off' });
  }

  protected async work() {
    const handle = this.#folder;
    if (!handle) return;
    const folder = handle.name;
    try {
      if (!(await mayUse(handle))) return this.set({ status: 'asleep', folder });
      this.set({ status: 'syncing', folder });
      const books = await getAllBookMetadata();
      const count = await oneTabAtATime('bide-notes', async () => writeNotes(folderFrom(handle), books, await getAllHighlights(books)));
      this.set({ status: 'on', folder, at: Date.now(), leftAlone: count?.leftAlone });
    } catch (err) {
      console.error('Couldn’t write notes:', err);
      this.set({ status: 'trouble', folder, message: explainFolder(err) });
    }
  }
}

export const notesFolder = new NotesFolder();
