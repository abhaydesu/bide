import { describe, expect, it } from 'vitest';
import { makeEpub } from '../test/make-epub';
import { openArchive } from './epub-archive';

describe('openArchive', () => {
  it('reads files by name and reports their size', async () => {
    const zip = openArchive(makeEpub());
    expect(await zip.loadText('mimetype')).toBe('application/epub+zip');
    expect(zip.getSize('mimetype')).toBe(20);
    expect((await zip.loadBlob('mimetype', 'text/plain'))?.type).toBe('text/plain');
  });

  it('answers null for files that aren’t there', async () => {
    const zip = openArchive(makeEpub());
    expect(await zip.loadText('nope.xml')).toBeNull();
    expect(await zip.loadBlob('nope.xml')).toBeNull();
    expect(zip.getSize('nope.xml')).toBe(0);
  });

  it('drops a byte order mark, which XML parsers trip over', async () => {
    const { zipSync } = await import('fflate');
    const zip = openArchive(zipSync({ a: new Uint8Array([0xef, 0xbb, 0xbf, 0x41]) }));
    expect(await zip.loadText('a')).toBe('A');
  });

  it('decodes UTF-16, which older books use', async () => {
    const { zipSync } = await import('fflate');
    const zip = openArchive(zipSync({ a: new Uint8Array([0xff, 0xfe, 0x48, 0, 0x69, 0]) }));
    expect(await zip.loadText('a')).toBe('Hi');
  });

  it('refuses something that isn’t a zip', () => {
    expect(() => openArchive(new Uint8Array([1, 2, 3]))).toThrow();
  });
});
