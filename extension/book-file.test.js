import { describe, expect, it } from 'vitest';
import { bookType, fileNameFor, fromBase64, toBase64Chunks } from './src/book-file.js';

const EPUB = 'application/epub+zip';

describe('fileNameFor', () => {
  it('uses the name the site gives', () => {
    expect(fileNameFor({ url: 'https://a.example/d?id=1', disposition: 'attachment; filename="The Waves.epub"', type: EPUB })).toBe('The Waves.epub');
    expect(fileNameFor({ url: 'https://a.example/d', disposition: "attachment; filename=x.epub; filename*=UTF-8''%C3%89mile.epub", type: EPUB })).toBe('Émile.epub');
  });
  it('falls back to the address, without its query', () => {
    expect(fileNameFor({ url: 'https://www.gutenberg.org/cache/epub/84/pg84-images-3.epub?x=1', type: EPUB })).toBe('pg84-images-3.epub');
  });
  it('adds the ending bide looks for', () => {
    expect(fileNameFor({ url: 'https://www.gutenberg.org/ebooks/84.epub3.images', type: EPUB })).toBe('84.epub3.images.epub');
    expect(fileNameFor({ url: 'https://a.example/', type: 'application/pdf' })).toBe('book.pdf');
  });
  it('never lets a site pick a folder', () => {
    expect(fileNameFor({ url: 'https://a.example/', disposition: 'attachment; filename="../../etc/x.epub"', type: EPUB })).toBe('x.epub');
  });
  it('survives a badly written header', () => {
    expect(fileNameFor({ url: 'https://a.example/b.epub', disposition: "attachment; filename*=UTF-8''%E0%A4%A", type: EPUB })).toBe('b.epub');
  });
});

describe('bookType', () => {
  const bytes = text => new TextEncoder().encode(text);
  it('believes the file, not the label', () => {
    expect(bookType(bytes('%PDF-1.7 …'))).toBe('application/pdf');
    expect(bookType(bytes(`PK\u0003\u0004${'.'.repeat(26)}mimetype${EPUB}`))).toBe(EPUB);
    expect(bookType(bytes('<!doctype html><title>Sign in</title>'))).toBeNull();
  });
  it('accepts an EPUB whose first entry isn’t the type', () => {
    expect(bookType(bytes('PK\u0003\u0004something else entirely, padded to length'), 'x.epub')).toBe(EPUB);
    expect(bookType(bytes('PK\u0003\u0004something else entirely, padded to length'), 'x.zip')).toBeNull();
  });
});

describe('sending a file in pieces', () => {
  it('puts it back together exactly', () => {
    const bytes = Uint8Array.from({ length: 10_007 }, (_, i) => (i * 31) % 256);
    const chunks = [...toBase64Chunks(bytes, 1000)];
    expect(chunks).toHaveLength(11);
    expect(fromBase64(chunks)).toEqual(bytes);
  });
});
