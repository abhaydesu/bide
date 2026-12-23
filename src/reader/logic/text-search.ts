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
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '\u00ad') continue; // soft hyphen
    // A word split over two lines.
    if (c === '-' && text[i + 1] === '\n') {
      i += 1;
      continue;
    }
    let next = c;
    if (c <= ' ' || c === '\u00a0') next = flat.endsWith(' ') ? '' : ' ';
    else if (c === '’' || c === '‘') next = "'";
    else if (c === '“' || c === '”') next = '"';
    else if (c > '\u007f') next = c.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
    else next = c.toLowerCase();
    for (const letter of next) {
      if (flat.length < from.length) from[flat.length] = i;
      flat += letter;
    }
  }
  return { flat, from };
}

/** Every place `query` appears, as [start, end], ignoring case, accents and line breaks. */
export function findAll(text: string, query: string): [number, number][] {
  const needle = flatten(query.trim()).flat;
  if (!needle) return [];
  const { flat, from } = flatten(text);
  const found: [number, number][] = [];
  for (let at = flat.indexOf(needle); at !== -1; at = flat.indexOf(needle, at + needle.length)) {
    found.push([from[at], from[at + needle.length - 1] + 1]);
  }
  return found;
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
