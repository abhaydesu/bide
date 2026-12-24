export interface Hit {
  start: number;
  end: number;
  before: string;
  match: string;
  after: string;
}

const CONTEXT = 48;

/** The text with case, accents and spacing evened out, and where each letter came from. */
function flatten(text: string): { flat: string; from: Uint32Array } {
  const from = new Uint32Array(text.length * 3 + 1);
  let flat = '';
  // Asking a string this long how it ends makes the browser copy all of it, every time.
  let last = '';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '\u00ad') continue; // soft hyphen
    // A word split over two lines.
    if (c === '-' && text[i + 1] === '\n') {
      i += 1;
      continue;
    }
    let next = c;
    if (c <= ' ' || c === '\u00a0') next = last === ' ' ? '' : ' ';
    else if (c === '’' || c === '‘') next = "'";
    else if (c === '“' || c === '”') next = '"';
    else if (c > '\u007f') next = c.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
    else next = c.toLowerCase();
    for (const letter of next) {
      if (flat.length < from.length) from[flat.length] = i;
      flat += letter;
      last = letter;
    }
  }
  return { flat, from };
}

/** Every place `query` appears, as [start, end], ignoring case, accents and line breaks. */
export const findAll = (text: string, query: string) => searchable(text)(query);

/** The same, for looking for many things in one text. */
export function searchable(text: string): (query: string) => [number, number][] {
  const { flat, from } = flatten(text);
  return query => findFlat(flat, from, flatten(query.trim()).flat);
}

function findFlat(flat: string, from: Uint32Array, needle: string): [number, number][] {
  if (!needle) return [];
  const found: [number, number][] = [];
  for (let at = flat.indexOf(needle); at !== -1; at = flat.indexOf(needle, at + needle.length)) {
    found.push([from[at], from[at + needle.length - 1] + 1]);
  }
  return found;
}

const HEAD = 40;

/** Where a passage copied from another edition is. If a word in the middle differs, how it starts and ends still says enough. */
export function locate(find: ReturnType<typeof searchable>, passage: string): [number, number] | null {
  const [whole] = find(passage);
  if (whole) return whole;
  const text = passage.trim();
  if (text.length < HEAD * 2) return null;
  const head = text.slice(0, HEAD).replace(/\s+\S*$/, '');
  const tail = text.slice(-HEAD).replace(/^\S*\s+/, '');
  const ends = find(tail);
  for (const [start] of find(head)) {
    const end = ends.find(e => e[1] > start && e[1] - start < text.length * 1.3);
    if (end) return [start, end[1]];
  }
  return null;
}

export function findInText(text: string, query: string): Hit[] {
  return findAll(text, query).map(([start, end]) => {
    const tidy = (s: string) => s.replace(/\s+/g, ' ');
    const before = tidy(text.slice(Math.max(0, start - CONTEXT), start)).trimStart();
    const after = tidy(text.slice(end, end + CONTEXT)).trimEnd();
    return {
      start,
      end,
      before: start > CONTEXT ? before.slice(before.indexOf(' ') + 1) : before,
      match: tidy(text.slice(start, end)),
      after: end + CONTEXT < text.length && after.includes(' ') ? after.slice(0, after.lastIndexOf(' ')) : after,
    };
  });
}
