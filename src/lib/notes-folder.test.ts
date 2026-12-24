import { beforeEach, describe, expect, it } from 'vitest';
import { FakeDirectory } from '../test/fake-directory';
import { epubFile } from '../test/make-epub';
import { NotesFolder, writeNotes } from './notes-folder';
import { putHighlight, saveBook, type BookMetadata, type Highlight } from './storage';
import type { SyncFolder } from './sync';

const files = new Map<string, string>();
const folder: SyncFolder = {
  list: async () => [...files.keys()],
  read: async path => (files.has(path) ? new Blob([files.get(path)!]) : null),
  write: async (path, data) => { files.set(path, await data.text()); },
};
beforeEach(() => files.clear());

const book = (id: string, title: string, author?: string) => ({ id, name: `${title}.epub`, title, author, type: 'epub', size: 1, addedAt: 0 }) as BookMetadata;
const mark = (book_id: string, text: string, note?: string): Highlight =>
  ({ id: text, book_id, text, note, cfi_range: '', color: '#f6cf57', created_at: '2026-12-01T00:00:00.000Z' });
const shore = book('a', 'The Quiet Shore', 'Ada Finch');

describe('writeNotes', () => {
  it('writes a file for each book with something in it', async () => {
    expect(await writeNotes(folder, [shore, book('b', 'Empty')], [mark('a', 'Sleeping dogs', 'Nice')])).toEqual({ written: 1, leftAlone: 0 });
    expect([...files.keys()]).toEqual(['The Quiet Shore.md']);
    expect(files.get('The Quiet Shore.md')).toMatch(/# The Quiet Shore[\s\S]*> Sleeping dogs\n\nNice/);
  });

  it('writes nothing when nothing changed', async () => {
    await writeNotes(folder, [shore], [mark('a', 'One')]);
    expect(await writeNotes(folder, [shore], [mark('a', 'One')])).toEqual({ written: 0, leftAlone: 0 });
  });

  it('keeps what someone wrote around it', async () => {
    await writeNotes(folder, [shore], [mark('a', 'One')]);
    files.set('The Quiet Shore.md', `---\ntags: sea\n---\n${files.get('The Quiet Shore.md')}\nMy own thoughts, $& and all.\n`);
    await writeNotes(folder, [shore], [mark('a', 'One'), mark('a', 'Two costs $1')]);
    const text = files.get('The Quiet Shore.md')!;
    expect(text).toMatch(/^---\ntags: sea/);
    expect(text).toContain('> Two costs $1');
    expect(text.trimEnd()).toMatch(/My own thoughts, \$& and all\.$/);
    expect(text.match(/> One/g)).toHaveLength(1);
  });

  it('never writes over a part someone changed, or a file that isn’t its own', async () => {
    await writeNotes(folder, [shore], [mark('a', 'One')]);
    const changed = files.get('The Quiet Shore.md')!.replace('> One', '> One, in my words');
    files.set('The Quiet Shore.md', changed);
    files.set('Walden.md', 'My essay');
    expect(await writeNotes(folder, [shore, book('w', 'Walden')], [mark('a', 'Two'), mark('w', 'Pond')])).toEqual({ written: 0, leftAlone: 2 });
    expect(files.get('The Quiet Shore.md')).toBe(changed);
    expect(files.get('Walden.md')).toBe('My essay');
  });

  it('gives two books with one title a file each', async () => {
    await writeNotes(folder, [book('1', 'Poems', 'Emily'), book('2', 'poems', 'Walt'), book('3', 'Poems')], ['1', '2', '3'].map(id => mark(id, `From ${id}`)));
    expect([...files.keys()]).toEqual(['Poems.md', 'poems, Walt.md', 'Poems 2.md']);
  });
});

describe('NotesFolder', () => {
  it('keeps a chosen folder up to date, and remembers it', async () => {
    const chosen = new FakeDirectory('Vault');
    const saved = await saveBook(epubFile());
    await putHighlight(mark(saved.id, 'Sleeping dogs'));
    const notes = new NotesFolder();
    await notes.connect(chosen as unknown as FileSystemDirectoryHandle);
    expect(notes.state).toMatchObject({ status: 'on', folder: 'Vault' });
    expect([...chosen.files.keys()]).toEqual(['The Quiet Shore.md']);

    chosen.permission = 'prompt';
    const later = new NotesFolder();
    await later.start();
    expect(later.state).toMatchObject({ status: 'asleep' });
    await later.wake();
    expect(later.state).toMatchObject({ status: 'on' });
    await later.disconnect();
    expect(later.state).toEqual({ status: 'off' });
  });
});
