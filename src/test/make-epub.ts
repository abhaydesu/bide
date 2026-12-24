import { strToU8, zipSync } from 'fflate';

export interface FakeBook {
  title?: string;
  author?: string;
  chapters?: { title: string; body: string }[];
  /** Adds a cover this many pixels wide and high. */
  cover?: [number, number];
  language?: string;
  /** Which way the book says its pages turn, if it says. */
  turns?: 'ltr' | 'rtl';
  css?: string;
}

const page = (title: string, body: string, language: string, css: string) => `<?xml version="1.0" encoding="utf-8"?>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${language}"><head><title>${title}</title>${css && `<style>${css}</style>`}</head><body><h1>${title}</h1>${body}</body></html>`;

/** A small but valid EPUB 3, so tests don't depend on files from elsewhere. */
export function makeEpub({ title = 'The Quiet Shore', author = 'Ada Finch', chapters, cover, language = 'en', turns, css = '' }: FakeBook = {}): Uint8Array<ArrayBuffer> {
  const parts = chapters ?? [
    { title: 'Low Tide', body: '<p>The water went out before anyone was awake.</p>' },
    { title: 'High Tide', body: '<p>By noon it had come back for its things.</p>' },
  ];
  const files: Record<string, Uint8Array> = {
    mimetype: strToU8('application/epub+zip'),
    'META-INF/container.xml': strToU8(`<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`),
    'OEBPS/book.opf': strToU8(`<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">urn:test:1</dc:identifier><dc:title>${title}</dc:title><dc:creator>${author}</dc:creator><dc:language>${language}</dc:language></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>${cover ? '<item id="cover" href="cover.svg" media-type="image/svg+xml" properties="cover-image"/>' : ''}${parts.map((_, i) => `<item id="c${i}" href="c${i}.xhtml" media-type="application/xhtml+xml"/>`).join('')}</manifest><spine${turns ? ` page-progression-direction="${turns}"` : ''}>${parts.map((_, i) => `<itemref idref="c${i}"/>`).join('')}</spine></package>`),
    'OEBPS/nav.xhtml': strToU8(`<?xml version="1.0"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>Contents</title></head><body><nav epub:type="toc"><ol>${parts.map((c, i) => `<li><a href="c${i}.xhtml">${c.title}</a></li>`).join('')}</ol></nav></body></html>`),
  };
  if (cover) {
    const [w, h] = cover;
    files['OEBPS/cover.svg'] = strToU8(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#e4573d"/></svg>`);
  }
  parts.forEach((c, i) => { files[`OEBPS/c${i}.xhtml`] = strToU8(page(c.title, c.body, language, css)); });
  return zipSync(files) as Uint8Array<ArrayBuffer>;
}

export const epubFile = (book?: FakeBook, name = 'shore.epub') =>
  new File([makeEpub(book)], name, { type: 'application/epub+zip' });
