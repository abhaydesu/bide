import { unzlib } from 'fflate';
import { openArchive } from '../../lib/epub-archive';
import { cleanMarkup } from '../../lib/sanitize';
import type { BookMetadata } from '../../lib/storage';
import type { FoliateBook, Section, TocItem } from '../../vendor/foliate-js/epub.js';
import { relativeSizes } from '../logic/book-styles';

/** Everything the engine draws, which is all but PDFs. */
export type EngineType = Exclude<BookMetadata['type'], 'pdf'>;

const MARKUP = new Set(['application/xhtml+xml', 'text/html', 'image/svg+xml']);

/** Books are pages from strangers. This takes out whatever could run, and lets the type be resized. */
function cleanData(book: FoliateBook) {
  book.transformTarget?.addEventListener('data', event => {
    const { detail } = event as CustomEvent<{ data: unknown; type: string }>;
    detail.data = Promise.resolve(detail.data).then(data => {
      if (typeof data !== 'string') return data;
      if (MARKUP.has(detail.type)) return relativeSizes(cleanMarkup(data, detail.type));
      return detail.type === 'text/css' ? relativeSizes(data) : data;
    });
  });
}

/** The same, for formats whose pages only pass through here once they're finished. */
function cleanPages(book: FoliateBook) {
  const cleaned = new Map<Section, Promise<string>>();
  for (const section of book.sections) {
    const { load } = section;
    if (!load) continue;
    section.load = () => {
      if (!cleaned.has(section)) {
        cleaned.set(section, (async () => {
          const response = await fetch(await load());
          const type = response.headers.get('Content-Type') || 'text/html';
          return URL.createObjectURL(new Blob([relativeSizes(cleanMarkup(await response.text(), type))], { type }));
        })());
      }
      return cleaned.get(section)!;
    };
  }
  const destroy = book.destroy?.bind(book);
  book.destroy = () => {
    for (const url of cleaned.values()) void url.then(u => URL.revokeObjectURL(u), () => {});
    destroy?.();
  };
}

async function openMobi(file: File) {
  const { isMOBI, MOBI } = await import('../../vendor/foliate-js/mobi.js');
  if (!(await isMOBI(file))) throw new Error('This isn’t a Kindle book that can be read here');
  const book = await new MOBI({ unzlib: data => new Promise((resolve, reject) => { unzlib(data, (err, out) => (err ? reject(err) : resolve(out))); }) }).open(file);
  cleanData(book);
  cleanPages(book);
  return book;
}

async function openFb2(file: File) {
  const { makeFB2 } = await import('../../vendor/foliate-js/fb2.js');
  let xml: Blob = file;
  if (new TextDecoder().decode(await file.slice(0, 2).arrayBuffer()) === 'PK') {
    const archive = openArchive(new Uint8Array(await file.arrayBuffer()));
    const name = archive.names.find(n => /\.fb2$/i.test(n));
    if (!name) throw new Error('There’s no FB2 book in this file');
    xml = (await archive.loadBlob(name))!;
  }
  const book = await makeFB2(xml);
  cleanPages(book);
  return book;
}

async function openComic(file: File) {
  const { makeComicBook } = await import('../../vendor/foliate-js/comic-book.js');
  const archive = openArchive(new Uint8Array(await file.arrayBuffer()));
  // Macs add a hidden twin of every file.
  const entries = archive.names.filter(name => !/(^|\/)(__MACOSX\/|\.)/.test(name)).map(filename => ({ filename }));
  const book = makeComicBook({ entries, loadBlob: archive.loadBlob, getSize: archive.getSize }, file);
  // It lists every page. Folders are chapters, when there's more than one.
  const chapters = new Map<string, TocItem>();
  for (const { id } of book.sections) {
    const folder = String(id).split('/').slice(0, -1).pop() ?? '';
    if (!chapters.has(folder)) chapters.set(folder, { label: folder, href: String(id) });
  }
  book.toc = chapters.size > 1 ? [...chapters.values()] : [];
  book.metadata = {}; // only the file's name, which bide reads better by itself
  return book;
}

/** Opens a book of any kind but PDF, ready for the engine. */
export async function openBook(file: File, type: EngineType): Promise<FoliateBook> {
  if (type === 'mobi') return openMobi(file);
  if (type === 'fb2') return openFb2(file);
  if (type === 'cbz') return openComic(file);
  const { EPUB } = await import('../../vendor/foliate-js/epub.js');
  const book = await new EPUB(openArchive(new Uint8Array(await file.arrayBuffer()))).init();
  cleanData(book);
  return book;
}
