import { bringLibraryFromOldName } from './old-name';
import { exclusively, getAllBookMetadata, migrateLegacyLocalStorage, requestPersistentStorage, saveAllBookMetadata } from './storage';

/** Brings data from earlier versions up to date. Has to finish before anything reads a book. */
export async function prepareStorage(): Promise<void> {
  try {
    await bringLibraryFromOldName();
    await migrateLegacyLocalStorage();
    const books = await getAllBookMetadata();
    // Covers used to be saved inside the list. Saving it takes them out.
    if (books.some(book => book.coverImage)) await exclusively(async () => saveAllBookMetadata(await getAllBookMetadata()));
    if (books.length) void requestPersistentStorage();
  } catch (err) {
    console.error('Storage preparation failed:', err);
  }
}
