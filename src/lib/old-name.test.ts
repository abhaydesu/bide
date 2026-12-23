import localforage from 'localforage';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { epubFile } from '../test/make-epub';
import { bringLibraryFromOldName } from './old-name';
import { bringSettingsFromOldName } from './preferences';
import {
  getAllBookMetadata, getBookById, getBooksWithCovers, getCustomLists, getHighlights, getLastBackupAt, getReadingActivity, getReadingGoal,
  getReadingPosition, putHighlight, saveBook, updateBookProgress,
} from './storage';

const file = epubFile();
const mark = { id: 'h1', cfi_range: 'epubcfi(/6/2!/4/2,/1:0,/1:5)', text: 'The water', color: '#f6cf57', created_at: '2026-01-01T00:00:00.000Z' };
const oldKeys = async () => (await localforage.keys()).filter(key => key.startsWith('lexiq'));

beforeEach(async () => {
  const saved = {
    library_metadata: [
      { id: 'a', name: 'shore.epub', title: 'The Quiet Shore', type: 'epub', size: file.size, addedAt: 5, coverImage: 'data:a', status: 'reading', progress: 42, lastRead: 100 },
    ],
    file_a: file,
    highlights_a: [{ ...mark, book_id: 'a' }],
    position_a: 'epubcfi(/6/4!/4/2)',
    reading_activity: { '2026-12-01': 20 },
    reading_goal: 12,
    custom_lists: [{ id: 'l', name: 'Beach', bookIds: ['a'] }],
    last_backup_at: 77,
  };
  for (const [key, value] of Object.entries(saved)) await localforage.setItem(`lexiq_${key}`, value);
});

describe('a library saved when bide was called lexiq', () => {
  it('comes across whole, and leaves nothing behind', async () => {
    await bringLibraryFromOldName();
    expect(await getBooksWithCovers()).toMatchObject([{ id: 'a', title: 'The Quiet Shore', progress: 42, coverImage: 'data:a', addedAt: 5 }]);
    expect((await getBookById('a'))?.file.size).toBe(file.size);
    expect(await getHighlights('a')).toHaveLength(1);
    expect(await getReadingPosition('a')).toBe('epubcfi(/6/4!/4/2)');
    expect(await getReadingActivity()).toEqual({ '2026-12-01': 20 });
    expect(await getReadingGoal()).toBe(12);
    expect(await getCustomLists()).toMatchObject([{ name: 'Beach', bookIds: ['a'] }]);
    expect(await getLastBackupAt()).toBe(77);
    expect(await oldKeys()).toEqual([]);
  });

  it('joins what was added under the new name, without a second copy of the same book', async () => {
    const again = await saveBook(file);
    await updateBookProgress(again.id, 3);
    await putHighlight({ ...mark, id: 'h2', book_id: again.id });
    await saveBook(epubFile({ title: 'Another' }, 'another.epub'));
    await bringLibraryFromOldName();
    expect((await getAllBookMetadata()).map(b => b.title).sort()).toEqual(['Another', 'The Quiet Shore']);
    expect((await getHighlights(again.id)).map(h => h.id).sort()).toEqual(['h1', 'h2']);
    expect((await getCustomLists())[0].bookIds).toEqual([again.id]);
  });

  it('is still there to try again if something goes wrong halfway', async () => {
    const before = await oldKeys();
    const { setItem } = localforage;
    const full = vi.spyOn(localforage, 'setItem').mockImplementation(async (key, value) => {
      if (key === 'bide_library_metadata') throw new DOMException('Full', 'QuotaExceededError');
      return setItem(key, value);
    });
    await expect(bringLibraryFromOldName()).rejects.toThrow('Full');
    expect(await oldKeys()).toEqual(before);
    full.mockRestore();
    await bringLibraryFromOldName();
    expect(await getAllBookMetadata()).toHaveLength(1);
    expect(await getHighlights('a')).toHaveLength(1);
  });

  it('keeps the notes of a book whose file is missing', async () => {
    await localforage.removeItem('lexiq_file_a');
    await bringLibraryFromOldName();
    expect(await oldKeys()).toEqual(['lexiq_highlights_a', 'lexiq_position_a']);
    await bringLibraryFromOldName(); // and doesn't trip over them the next time
    expect(await getAllBookMetadata()).toEqual([]);
  });

  it('does nothing when there isn’t one', async () => {
    for (const key of await oldKeys()) await localforage.removeItem(key);
    const write = vi.spyOn(localforage, 'setItem');
    await bringLibraryFromOldName();
    expect(write).not.toHaveBeenCalled();
  });
});

it('brings settings across, but not over newer ones', () => {
  localStorage.setItem('lexiq-app-theme', 'dark');
  localStorage.setItem('lexiq-font-size', '22');
  localStorage.setItem('bide-app-theme', 'light');
  localStorage.setItem('someone-else', 'x');
  bringSettingsFromOldName();
  expect({ ...localStorage }).toEqual({ 'bide-app-theme': 'light', 'bide-font-size': '22', 'someone-else': 'x' });
});
