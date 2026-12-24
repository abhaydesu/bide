import { unzipSync } from 'fflate';

/** What the engine needs to read files out of a book. */
export interface BookArchive {
  loadText: (name: string) => Promise<string | null>;
  loadBlob: (name: string, type?: string) => Promise<Blob | null>;
  getSize: (name: string) => number;
  names: string[];
}

function decode(bytes: Uint8Array): string {
  const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : 'utf-8';
  return new TextDecoder(encoding).decode(bytes); // also drops the byte order mark
}

/** Opens a zipped book. Files are only unpacked when they're asked for. */
export function openArchive(bytes: Uint8Array): BookArchive {
  const sizes = new Map<string, number>();
  unzipSync(bytes, {
    filter: file => {
      sizes.set(file.name, file.originalSize);
      return false;
    },
  });
  const read = (name: string) => (sizes.has(name) ? unzipSync(bytes, { filter: file => file.name === name })[name] : null);

  return {
    loadText: async name => {
      const data = read(name);
      return data && decode(data);
    },
    loadBlob: async (name, type) => {
      const data = read(name);
      return data && new Blob([data as BlobPart], { type });
    },
    getSize: name => sizes.get(name) ?? 0,
    names: [...sizes.keys()],
  };
}
