import localforage from 'localforage';
import { v4 as uuidv4 } from 'uuid';
import ePub from 'epubjs';
import * as pdfjsLib from 'pdfjs-dist';

export type BookStatus = 'want-to-read' | 'reading' | 'finished' | 'abandoned';

export interface BookMetadata {
  id: string;
  name: string;
  title?: string;
  author?: string;
  type: 'pdf' | 'epub';
  size: number;
  addedAt: number;
  coverImage?: string; // Base64 data URL
  status?: BookStatus; // Made optional for backward compatibility
  progress?: number; // 0 to 100
  currentPage?: number;
  totalPages?: number;
  lastRead?: number; // Timestamp of last read/interaction
}

export interface Book extends BookMetadata {
  file: File;
}

const METADATA_KEY = 'lexiq_library_metadata';
const ACTIVITY_KEY = 'lexiq_reading_activity';
const GOAL_KEY = 'lexiq_reading_goal';

async function extractEpubCover(file: File): Promise<string | undefined> {
  try {
    const arrayBuffer = await file.arrayBuffer();
    const book = ePub();
    await book.open(arrayBuffer, 'binary');
    const coverUrl = await book.coverUrl();
    if (coverUrl) {
      const response = await fetch(coverUrl);
      const blob = await response.blob();
      return await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    }
  } catch (err) {
    console.warn("Failed to extract EPUB cover:", err);
  }
  return undefined;
}

async function extractPdfCover(file: File): Promise<string | undefined> {
  try {
    if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
        'pdfjs-dist/build/pdf.worker.min.mjs',
        import.meta.url
      ).toString();
    }
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const page = await pdf.getPage(1);
    
    const viewport = page.getViewport({ scale: 1.0 });
    const targetWidth = 300; // Generate a small thumbnail to save space
    const scale = Math.min(targetWidth / viewport.width, 1.0);
    const scaledViewport = page.getViewport({ scale });
    
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    
    canvas.width = scaledViewport.width;
    canvas.height = scaledViewport.height;
    
    await page.render({
      canvasContext: ctx,
      viewport: scaledViewport,
      // @ts-ignore - some pdfjs-dist type definitions require the canvas property explicitly
      canvas: canvas
    }).promise;
    
    return canvas.toDataURL('image/jpeg', 0.8);
  } catch (err) {
    console.warn("Failed to extract PDF cover:", err);
  }
  return undefined;
}

function toStoredBlob(file: File): Blob {
  return file.slice(0, file.size, file.type || 'application/octet-stream');
}

function toBookFile(value: unknown, metadata: BookMetadata): File | null {
  if (value instanceof File) {
    return value;
  }

  if (value instanceof Blob) {
    const mimeType = value.type || (metadata.type === 'epub' ? 'application/epub+zip' : 'application/pdf');
    return new File([value], metadata.name, {
      type: mimeType,
      lastModified: metadata.addedAt,
    });
  }

  if (
    value &&
    typeof value === 'object' &&
    'size' in value &&
    'type' in value &&
    typeof (value as { size?: unknown }).size === 'number'
  ) {
    const maybeBlob = value as Blob;
    const mimeType = maybeBlob.type || (metadata.type === 'epub' ? 'application/epub+zip' : 'application/pdf');
    return new File([maybeBlob], metadata.name, {
      type: mimeType,
      lastModified: metadata.addedAt,
    });
  }

  if (value instanceof ArrayBuffer || (value && (value as any).buffer instanceof ArrayBuffer)) {
    const mimeType = metadata.type === 'epub' ? 'application/epub+zip' : 'application/pdf';
    return new File([value as BlobPart], metadata.name, {
      type: mimeType,
      lastModified: metadata.addedAt,
    });
  }

  console.warn('Failed to parse stored book file:', value);

  return null;
}

export async function saveBook(file: File): Promise<BookMetadata> {
  let type: 'pdf' | 'epub' = 'pdf';
  if (file.type === 'application/epub+zip' || file.name.toLowerCase().endsWith('.epub')) {
    type = 'epub';
  }

  const id = uuidv4();
  const coverImage = type === 'epub' ? await extractEpubCover(file) : await extractPdfCover(file);

  const metadata: BookMetadata = {
    id,
    name: file.name,
    type,
    size: file.size,
    addedAt: Date.now(),
    coverImage,
    status: 'want-to-read',
    progress: 0,
  };

  // Persist a Blob instead of a File for better browser compatibility.
  await localforage.setItem(`lexiq_file_${id}`, toStoredBlob(file));

  // Update metadata list
  const allMetadata = await getAllBookMetadata();
  allMetadata.push(metadata);
  allMetadata.sort((a, b) => b.addedAt - a.addedAt); // Sort newest first
  await localforage.setItem(METADATA_KEY, allMetadata);

  // The library now holds something worth protecting from eviction.
  void requestPersistentStorage();

  return metadata;
}

export async function getAllBookMetadata(): Promise<BookMetadata[]> {
  const metadataList = await localforage.getItem<BookMetadata[]>(METADATA_KEY);
  return metadataList || [];
}

export async function getBookById(id: string): Promise<Book | null> {
  const metadataList = await getAllBookMetadata();
  const metadata = metadataList.find(b => b.id === id);
  
  if (!metadata) return null;

  const storedFile = await localforage.getItem<unknown>(`lexiq_file_${id}`);
  
  if (storedFile === null) {
    console.error('Book file not found in storage for id:', id);
    return null;
  }
  
  const file = toBookFile(storedFile, metadata);
  if (!file) {
    console.error('Could not reconstruct file from storage for id:', id, 'storedFile:', storedFile);
    return null;
  }

  return { ...metadata, file };
}

export async function deleteBook(id: string): Promise<void> {
  // Remove file, highlights and reading position
  await localforage.removeItem(`lexiq_file_${id}`);
  await deleteBookAnnotations(id);
  
  // Remove metadata
  const metadataList = await getAllBookMetadata();
  const updatedMetadata = metadataList.filter(b => b.id !== id);
  await localforage.setItem(METADATA_KEY, updatedMetadata);
}

export async function ensureCoverImage(id: string): Promise<string | undefined> {
  const metadataList = await getAllBookMetadata();
  const metadataIndex = metadataList.findIndex(b => b.id === id);
  if (metadataIndex === -1) return undefined;
  
  if (metadataList[metadataIndex].coverImage) {
    return metadataList[metadataIndex].coverImage;
  }
  
  const storedFile = await localforage.getItem<unknown>(`lexiq_file_${id}`);
  const file = toBookFile(storedFile, metadataList[metadataIndex]);
  if (!file) return undefined;
  
  const coverImage = metadataList[metadataIndex].type === 'epub' 
    ? await extractEpubCover(file) 
    : await extractPdfCover(file);
    
  if (coverImage) {
    metadataList[metadataIndex].coverImage = coverImage;
    await localforage.setItem(METADATA_KEY, metadataList);
  }
  
  return coverImage;
}

export async function updateBookName(id: string, newName: string): Promise<void> {
  const metadataList = await getAllBookMetadata();
  const index = metadataList.findIndex(b => b.id === id);
  if (index !== -1) {
    metadataList[index].name = newName;
    await localforage.setItem(METADATA_KEY, metadataList);
  }
}

export async function updateBookMetadataDetails(id: string, newTitle: string, newAuthor: string): Promise<void> {
  const metadataList = await getAllBookMetadata();
  const index = metadataList.findIndex(b => b.id === id);
  if (index !== -1) {
    const trimmedTitle = newTitle.trim();
    const trimmedAuthor = newAuthor.trim();
    metadataList[index].title = trimmedTitle;
    metadataList[index].author = trimmedAuthor;
    metadataList[index].name = trimmedAuthor ? `${trimmedTitle} - ${trimmedAuthor}` : trimmedTitle;
    await localforage.setItem(METADATA_KEY, metadataList);
  }
}

export async function updateBookProgress(
  id: string, 
  progress: number, 
  status?: BookStatus, 
  currentPage?: number, 
  totalPages?: number
): Promise<void> {
  const metadataList = await getAllBookMetadata();
  const index = metadataList.findIndex(b => b.id === id);
  if (index !== -1) {
    metadataList[index].progress = Math.max(0, Math.min(100, Math.round(progress)));
    metadataList[index].lastRead = Date.now();
    if (currentPage !== undefined) metadataList[index].currentPage = currentPage;
    if (totalPages !== undefined) metadataList[index].totalPages = totalPages;
    if (status) {
      metadataList[index].status = status;
    }
    // Automatically move to finished if progress is >= 100% and not already finished
    if (metadataList[index].progress >= 100 && metadataList[index].status !== 'finished') {
      metadataList[index].status = 'finished';
    } else if (metadataList[index].progress > 0 && metadataList[index].progress < 100 && (!metadataList[index].status || metadataList[index].status === 'want-to-read')) {
      metadataList[index].status = 'reading';
    }
    await localforage.setItem(METADATA_KEY, metadataList);
  }
}

export async function updateBookStatus(id: string, status: BookStatus): Promise<void> {
  const metadataList = await getAllBookMetadata();
  const index = metadataList.findIndex(b => b.id === id);
  if (index !== -1) {
    metadataList[index].status = status;
    metadataList[index].lastRead = Date.now();
    await localforage.setItem(METADATA_KEY, metadataList);
  }
}

export async function getReadingActivity(): Promise<Record<string, number>> {
  const activity = await localforage.getItem<Record<string, number>>(ACTIVITY_KEY);
  return activity || {};
}

export async function logReadingActivity(durationMinutes: number): Promise<void> {
  if (durationMinutes <= 0) return;
  const now = new Date();
  const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const activity = await getReadingActivity();
  
  if (activity[dateStr]) {
    activity[dateStr] += durationMinutes;
  } else {
    activity[dateStr] = durationMinutes;
  }
  
  await localforage.setItem(ACTIVITY_KEY, activity);
}

export async function getReadingGoal(): Promise<number | null> {
  const goal = await localforage.getItem<number>(GOAL_KEY);
  return goal;
}

export async function setReadingGoal(goal: number): Promise<void> {
  await localforage.setItem(GOAL_KEY, goal);
}

export async function getManualFinishedCount(): Promise<number> {
  const count = await localforage.getItem<number>('lexiq_manual_finished_count');
  return count || 0;
}

export async function setManualFinishedCount(count: number): Promise<void> {
  await localforage.setItem('lexiq_manual_finished_count', count);
}

export interface CustomList {
  id: string;
  name: string;
  bookIds: string[];
}

const CUSTOM_LISTS_KEY = 'lexiq_custom_lists';

export async function getCustomLists(): Promise<CustomList[]> {
  const lists = await localforage.getItem<CustomList[]>(CUSTOM_LISTS_KEY);
  return lists || [];
}

export async function createCustomList(name: string): Promise<CustomList> {
  const lists = await getCustomLists();
  const newList: CustomList = {
    id: uuidv4(),
    name,
    bookIds: [],
  };
  lists.push(newList);
  await localforage.setItem(CUSTOM_LISTS_KEY, lists);
  return newList;
}

export async function deleteCustomList(id: string): Promise<void> {
  const lists = await getCustomLists();
  const filtered = lists.filter(l => l.id !== id);
  await localforage.setItem(CUSTOM_LISTS_KEY, filtered);
}

export async function updateCustomListBooks(listId: string, bookIds: string[]): Promise<void> {
  const lists = await getCustomLists();
  const index = lists.findIndex(l => l.id === listId);
  if (index !== -1) {
    lists[index].bookIds = bookIds;
    await localforage.setItem(CUSTOM_LISTS_KEY, lists);
  }
}

// ==========================================
// HIGHLIGHTS & READING POSITIONS
// ==========================================

export interface Highlight {
  id: string;
  book_id: string;
  cfi_range: string; // EPUB CFI range pointing at the highlighted text
  text: string;
  note?: string;
  color: string;
  created_at: string;
  user_id?: string; // Legacy field from early builds; unused
}

/** EPUB positions are CFI strings, PDF positions are 1-based page numbers. */
export type ReadingPosition = string | number;

const highlightsKey = (bookId: string) => `lexiq_highlights_${bookId}`;
const positionKey = (bookId: string) => `lexiq_position_${bookId}`;

export async function getHighlights(bookId: string): Promise<Highlight[]> {
  const highlights = await localforage.getItem<Highlight[]>(highlightsKey(bookId));
  return Array.isArray(highlights) ? highlights : [];
}

export async function saveHighlights(bookId: string, highlights: Highlight[]): Promise<void> {
  await localforage.setItem(highlightsKey(bookId), highlights);
}

export async function getReadingPosition(bookId: string): Promise<ReadingPosition | null> {
  return localforage.getItem<ReadingPosition>(positionKey(bookId));
}

export async function saveReadingPosition(bookId: string, position: ReadingPosition): Promise<void> {
  await localforage.setItem(positionKey(bookId), position);
}

async function deleteBookAnnotations(bookId: string): Promise<void> {
  await Promise.all([
    localforage.removeItem(highlightsKey(bookId)),
    localforage.removeItem(positionKey(bookId)),
  ]);
}

// ==========================================
// LEGACY MIGRATION & DURABILITY
// ==========================================

const LEGACY_HIGHLIGHTS_PREFIX = 'lexiq-highlights-';
const LEGACY_EPUB_POS_PREFIX = 'lexiq-pos-';
const LEGACY_PDF_PAGE_PREFIX = 'lexiq-pdf-page-';

function mergeHighlights(primary: Highlight[], secondary: Highlight[]): Highlight[] {
  const seen = new Set(primary.map(h => h.id));
  return [...primary, ...secondary.filter(h => !seen.has(h.id))];
}

/**
 * Early builds kept highlights and reading positions in localStorage, which
 * browsers (notably Safari) may evict and which is capped at ~5MB. Move them
 * into IndexedDB. Idempotent: each legacy key is removed only after its data
 * has been written, so an interrupted run simply resumes next launch.
 */
export async function migrateLegacyLocalStorage(): Promise<void> {
  let keys: string[];
  try {
    keys = Object.keys(localStorage);
  } catch {
    return; // localStorage unavailable (e.g. blocked site data)
  }

  for (const key of keys) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) continue;

      if (key.startsWith(LEGACY_HIGHLIGHTS_PREFIX)) {
        const bookId = key.slice(LEGACY_HIGHLIGHTS_PREFIX.length);
        const legacy = JSON.parse(raw);
        if (!Array.isArray(legacy)) continue;
        const existing = await getHighlights(bookId);
        await saveHighlights(bookId, mergeHighlights(existing, legacy));
        localStorage.removeItem(key);
      } else if (key.startsWith(LEGACY_EPUB_POS_PREFIX) || key.startsWith(LEGACY_PDF_PAGE_PREFIX)) {
        const isPdf = key.startsWith(LEGACY_PDF_PAGE_PREFIX);
        const bookId = key.slice((isPdf ? LEGACY_PDF_PAGE_PREFIX : LEGACY_EPUB_POS_PREFIX).length);
        const position: ReadingPosition = isPdf ? parseInt(raw, 10) : raw;
        if (isPdf && !Number.isFinite(position)) continue;
        // A position already in IndexedDB is newer than the legacy one.
        if ((await getReadingPosition(bookId)) === null) {
          await saveReadingPosition(bookId, position);
        }
        localStorage.removeItem(key);
      }
    } catch (err) {
      console.warn('Failed to migrate legacy storage key:', key, err);
    }
  }
}

/**
 * Ask the browser not to evict Lexiq's data under storage pressure. Chrome
 * decides silently; Firefox may show a one-time prompt, so we only ask once
 * the user has books worth keeping.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

// ==========================================
// BULK ACCESS (used by backup / restore)
// ==========================================

export async function saveAllBookMetadata(metadata: BookMetadata[]): Promise<void> {
  await localforage.setItem(METADATA_KEY, metadata);
}

export async function getBookFile(metadata: BookMetadata): Promise<File | null> {
  const stored = await localforage.getItem<unknown>(`lexiq_file_${metadata.id}`);
  return stored === null ? null : toBookFile(stored, metadata);
}

export async function storeBookFile(id: string, blob: Blob): Promise<void> {
  await localforage.setItem(`lexiq_file_${id}`, blob);
}

export async function setReadingActivity(activity: Record<string, number>): Promise<void> {
  await localforage.setItem(ACTIVITY_KEY, activity);
}

export async function saveCustomLists(lists: CustomList[]): Promise<void> {
  await localforage.setItem(CUSTOM_LISTS_KEY, lists);
}

const LAST_BACKUP_KEY = 'lexiq_last_backup_at';
const BACKUP_SNOOZE_KEY = 'lexiq_backup_reminder_snoozed_until';

export async function getLastBackupAt(): Promise<number | null> {
  return localforage.getItem<number>(LAST_BACKUP_KEY);
}

export async function markBackupDone(): Promise<void> {
  await localforage.setItem(LAST_BACKUP_KEY, Date.now());
}

export async function getBackupSnoozedUntil(): Promise<number | null> {
  return localforage.getItem<number>(BACKUP_SNOOZE_KEY);
}

export async function snoozeBackupReminder(days: number): Promise<void> {
  await localforage.setItem(BACKUP_SNOOZE_KEY, Date.now() + days * 24 * 60 * 60 * 1000);
}

export function isSupportedBookFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return name.endsWith('.epub') || name.endsWith('.pdf') ||
    file.type === 'application/epub+zip' || file.type === 'application/pdf';
}

/** Add a book, or return the existing one if this exact file is already in the library. */
export async function addOrFindBook(file: File): Promise<BookMetadata> {
  const existing = (await getAllBookMetadata()).find(b => b.name === file.name && b.size === file.size);
  return existing ?? saveBook(file);
}
