import localforage from 'localforage';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { epubFile } from '../test/make-epub';
import { fileSize, isFull, NO_ROOM, whyNotAdded } from './room';
import { getAllBookMetadata, saveBook } from './storage';

const full = () => new DOMException('The quota has been exceeded.', 'QuotaExceededError');
afterEach(() => vi.restoreAllMocks());

describe('running out of room', () => {
  it('is told apart from a damaged file, however the browser puts it', () => {
    expect(isFull(full())).toBe(true);
    expect(isFull(new DOMException('Encountered full disk while opening backing store', 'UnknownError'))).toBe(true);
    expect(isFull(new Error('Not enough space'))).toBe(true);
    expect(isFull(new Error('Bad zip'))).toBe(false);
    expect(isFull(null)).toBe(false);
    expect(whyNotAdded(full())).toBe(NO_ROOM);
    expect(whyNotAdded(new Error('Bad zip'))).toMatch(/isn’t damaged/);
  });

  it('leaves nothing half saved behind', async () => {
    const real = localforage.setItem.bind(localforage);
    vi.spyOn(localforage, 'setItem').mockImplementation(async (key: string, value: unknown) => {
      if (key === 'bide_library_metadata') throw full();
      return real(key, value) as never;
    });
    const before = await localforage.keys();
    await expect(saveBook(epubFile())).rejects.toThrow('quota');
    expect((await localforage.keys()).filter(k => k.startsWith('bide_file_'))).toEqual(before.filter(k => k.startsWith('bide_file_')));
    expect(await getAllBookMetadata()).toEqual([]);
  });
});

it.each([[900, '1 KB'], [340_000, '340 KB'], [2_440_000, '2.4 MB'], [151_849_782, '152 MB'], [1_260_000_000, '1.3 GB']])('%i bytes is %s', (bytes, words) => expect(fileSize(bytes)).toBe(words));
