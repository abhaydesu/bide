import type { EngineType } from '../reader/epub/open-book';
import type { BookType } from './books';
import { titleFromFirstPage, usableTitle } from './pdf-title';

export interface BookDetails {
  title?: string;
  author?: string;
  /** Data URL of a small JPEG. */
  coverImage?: string;
}

const COVER_WIDTH = 480;

function canvasFor(width: number, height: number) {
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, COVER_WIDTH / width);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  return { canvas, context: canvas.getContext('2d')!, scale };
}

/** Covers are often several megabytes. Nothing in the library shows one wider than this. */
async function shrink(cover: Blob): Promise<string | undefined> {
  const image = new Image();
  const url = URL.createObjectURL(cover);
  try {
    image.src = url;
    await image.decode();
    const { canvas, context } = canvasFor(image.naturalWidth || COVER_WIDTH, image.naturalHeight || COVER_WIDTH * 1.5);
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Metadata can be plain text, or one version per language. */
function plain(value: unknown): string | undefined {
  const text = typeof value === 'string' ? value : value && typeof value === 'object' ? Object.values(value)[0] : undefined;
  return typeof text === 'string' ? text.replace(/\s+/g, ' ').trim() || undefined : undefined;
}

async function readBook(file: File, type: EngineType): Promise<BookDetails> {
  const { openBook } = await import('../reader/epub/open-book');
  const book = await openBook(file, type);
  const authors = [book.metadata.author ?? []].flat().map(a => plain(typeof a === 'string' ? a : a.name)).filter(Boolean);
  const cover = await Promise.resolve(book.getCover()).catch(() => null);
  const details = {
    title: plain(book.metadata.title),
    author: authors.join(', ') || undefined,
    coverImage: cover ? await shrink(cover).catch(() => undefined) : undefined,
  };
  book.destroy?.();
  return details;
}

async function readPdf(file: File): Promise<BookDetails> {
  const { pdfjs, PDF_OPTIONS } = await import('./pdfjs');
  const task = pdfjs.getDocument({ data: await file.arrayBuffer(), ...PDF_OPTIONS });
  try {
    const pdf = await task.promise;
    const [{ info }, page] = await Promise.all([pdf.getMetadata(), pdf.getPage(1)]);
    const details = info as { Title?: string; Author?: string };
    const text = await page.getTextContent();
    const size = page.getViewport({ scale: 1 });
    const { canvas, context, scale } = canvasFor(size.width, size.height);
    await page.render({ canvas, canvasContext: context, viewport: page.getViewport({ scale }) }).promise;
    return {
      title: usableTitle(details.Title) ?? titleFromFirstPage(text.items.filter(item => 'str' in item)),
      author: details.Author?.replace(/\s+/g, ' ').trim() || undefined,
      coverImage: canvas.toDataURL('image/jpeg', 0.85),
    };
  } finally {
    void task.destroy();
  }
}

/** Title, author and cover from inside the file. Empty if the file won't say. */
export async function readBookDetails(file: File, type: BookType): Promise<BookDetails> {
  try {
    return await (type === 'pdf' ? readPdf(file) : readBook(file, type));
  } catch (err) {
    console.warn('Couldn’t read this book’s details:', err);
    return {};
  }
}
