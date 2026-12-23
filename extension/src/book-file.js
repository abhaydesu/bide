// Working out what a downloaded file is, and handing it from one part of the extension to another.

const EPUB = 'application/epub+zip';
const PDF = 'application/pdf';
const ENDINGS = { [EPUB]: '.epub', [PDF]: '.pdf' };

const decode = text => {
  try {
    return decodeURIComponent(text);
  } catch {
    return '';
  }
};
const lastPart = path => path.split(/[\\/]/).pop() ?? '';

/** What to call the file: the name its site gives it, or the end of its address. */
export function fileNameFor({ url, disposition = '', type }) {
  const encoded = disposition.match(/filename\*\s*=\s*[\w-]+'[^']*'([^;]+)/i)?.[1];
  const plain = disposition.match(/filename\s*=\s*(?:"([^"]+)"|([^;]+))/i);
  const given = (encoded && decode(encoded.trim())) || plain?.[1] || plain?.[2]?.trim() || '';
  const name = lastPart(given) || decode(lastPart(new URL(url).pathname)) || 'book';
  const ending = ENDINGS[type] ?? '';
  return name.toLowerCase().endsWith(ending) ? name : name + ending;
}

/** What the file really is, from its first bytes. Sites often send a sign-in page where a book should be. */
export function bookType(bytes, name = '') {
  const start = String.fromCharCode(...bytes.subarray(0, 64));
  if (start.startsWith('%PDF-')) return PDF;
  if (!start.startsWith('PK\u0003\u0004')) return null;
  return start.includes(`mimetype${EPUB}`) || /\.epub/i.test(name) ? EPUB : null;
}

/** Messages between parts of an extension can only carry text. */
export function* toBase64Chunks(bytes, size = 3 * 256 * 1024) {
  for (let at = 0; at < bytes.length; at += size) {
    let text = '';
    const part = bytes.subarray(at, at + size);
    for (let i = 0; i < part.length; i += 8192) text += String.fromCharCode(...part.subarray(i, i + 8192));
    yield btoa(text);
  }
}

export function fromBase64(chunks) {
  const parts = chunks.map(chunk => Uint8Array.from(atob(chunk), c => c.charCodeAt(0)));
  const bytes = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
  let at = 0;
  for (const part of parts) {
    bytes.set(part, at);
    at += part.length;
  }
  return bytes;
}
