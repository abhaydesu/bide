import { strToU8, zipSync } from 'fflate';

const join = (...parts: Uint8Array[]) => {
  const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all;
};
const uint32 = (...values: number[]) => {
  const bytes = new Uint8Array(values.length * 4);
  values.forEach((v, i) => new DataView(bytes.buffer).setUint32(i * 4, v));
  return bytes;
};

export const MOBI_PAGES = ['<h1>Low Tide</h1><p>The water went out before anyone was awake.</p>', '<h1>High Tide</h1><p>By noon it had come back for its things.</p>'];

/** The older Kindle format, as small as it can be: no compression, no pictures. Set `locked` for one with DRM. */
export function makeMobi({ title = 'The Quiet Shore', author = 'Ada Finch', pages = MOBI_PAGES, locked = false } = {}): Uint8Array<ArrayBuffer> {
  const text = strToU8(`<html><head></head><body>${pages.join('<mbp:pagebreak/>')}</body></html>`);
  const name = strToU8(title);
  const who = strToU8(author);
  const LENGTH = 232;
  const exth = join(strToU8('EXTH'), uint32(12 + 8 + who.length, 1, 100, 8 + who.length), who);
  const header = new Uint8Array(16 + LENGTH);
  const view = new DataView(header.buffer);
  view.setUint16(0, 1); // not compressed
  view.setUint16(8, 1); // one record of text
  view.setUint16(10, 4096);
  view.setUint16(12, locked ? 2 : 0);
  header.set(strToU8('MOBI'), 16);
  view.setUint32(20, LENGTH);
  view.setUint32(24, 2);
  view.setUint32(28, 65001); // UTF-8
  view.setUint32(36, 6);
  view.setUint32(84, 16 + LENGTH + exth.length);
  view.setUint32(88, name.length);
  view.setUint8(95, 9); // English
  view.setUint32(108, 2);
  view.setUint32(128, 0b100_0000); // there's an EXTH block
  view.setUint32(244, 0xffffffff); // and no index
  const records = [join(header, exth, name), text];

  const start = 78 + records.length * 8 + 2;
  const top = new Uint8Array(start);
  top.set(strToU8('quiet_shore'));
  top.set(strToU8('BOOKMOBI'), 60);
  new DataView(top.buffer).setUint16(76, records.length);
  let at = start;
  records.forEach((record, i) => {
    top.set(uint32(at, i), 78 + i * 8);
    at += record.length;
  });
  return join(top, ...records) as Uint8Array<ArrayBuffer>;
}

export const FB2 = `<?xml version="1.0" encoding="utf-8"?>
<FictionBook xmlns="http://www.gribuser.ru/xml/fictionbook/2.0" xmlns:l="http://www.w3.org/1999/xlink">
<description><title-info><genre>prose</genre><author><first-name>Ada</first-name><last-name>Finch</last-name></author><book-title>The Quiet Shore</book-title><lang>en</lang></title-info></description>
<body>
<section><title><p>Low Tide</p></title><p>The water went out before anyone was awake.<a l:href="#n1" type="note">1</a></p></section>
<section><title><p>High Tide</p></title><p>By noon it had come back for its things.</p></section>
</body>
<body name="notes"><section id="n1"><title><p>1</p></title><p>It does this twice a day.</p></section></body>
</FictionBook>`;

/** Any picture will do for a page. This one is a single dot. */
const DOT = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='), c => c.charCodeAt(0));

export const makeCbz = (names = ['One/page10.PNG', 'One/page2.png', 'Two/page1.png', '__MACOSX/One/._page2.png', 'ComicInfo.xml']): Uint8Array<ArrayBuffer> =>
  zipSync(Object.fromEntries(names.map(name => [name, DOT]))) as Uint8Array<ArrayBuffer>;
