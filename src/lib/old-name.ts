import localforage from 'localforage';
import { FORMAT, mergeLibrary, VERSION, type LibraryData } from './library-data';
import type { BookMetadata, Highlight } from './storage';

// Bide was called lexiq until December 2026, and saved everything under that name.
const OLD = 'lexiq_';
const OF_ONE_BOOK = /^lexiq_(file|highlights|position)_/;
/** Things that are simply carried over, unless there's already a newer one. */
const AS_THEY_ARE = ['last_backup_at', 'backup_reminder_snoozed_until', 'sync_folder', 'sync_device'];

const old = <T>(key: string) => localforage.getItem<T>(OLD + key);

/**
 * Brings a library saved under the old name into this one, the same way a backup is restored.
 * The old copy is only cleared once everything is in, so an interrupted run starts again next time.
 */
export async function bringLibraryFromOldName(): Promise<void> {
  const keys = (await localforage.keys()).filter(key => key.startsWith(OLD) && !OF_ONE_BOOK.test(key));
  if (!keys.length) return;

  const books = (await old<BookMetadata[]>('library_metadata')) ?? [];
  const highlights: LibraryData['highlights'] = {};
  const positions: LibraryData['positions'] = {};
  for (const { id } of books) {
    highlights[id] = (await old<Highlight[]>(`highlights_${id}`)) ?? [];
    const position = await old<string | number>(`position_${id}`);
    if (position !== null) positions[id] = position;
  }
  const missing = new Set<string>();
  await mergeLibrary({
    format: FORMAT,
    version: VERSION,
    kind: 'full',
    createdAt: '',
    books,
    highlights,
    positions,
    activity: (await old<Record<string, number>>('reading_activity')) ?? {},
    log: (await old<LibraryData['log']>('reading_log')) ?? {},
    readingGoal: await old<number>('reading_goal'),
    readingGoalSetAt: (await old<number>('reading_goal_set_at')) ?? 0,
    manualFinishedCount: (await old<number>('manual_finished_count')) ?? 0,
    customLists: (await old<LibraryData['customLists']>('custom_lists')) ?? [],
    preferences: {},
  }, {
    readBook: async book => {
      const file = await old<Blob>(`file_${book.id}`);
      if (!file) missing.add(book.id);
      return file;
    },
    honorDeletions: false,
  });
  for (const key of AS_THEY_ARE) {
    const value = await old<unknown>(key);
    if (value !== null && (await localforage.getItem(`bide_${key}`)) === null) await localforage.setItem(`bide_${key}`, value);
  }

  // The notes of a book that has lost its file have nowhere to go. They stay, in case the file turns up.
  for (const { id } of books.filter(book => !missing.has(book.id))) {
    for (const key of [`file_${id}`, `highlights_${id}`, `position_${id}`]) await localforage.removeItem(OLD + key);
  }
  for (const key of keys) await localforage.removeItem(key);
}
