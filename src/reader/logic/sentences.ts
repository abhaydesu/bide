export interface Span {
  start: number;
  end: number;
}

/** Endings that look like a full stop but aren't. */
const ABBREVIATION = /(?:^|[\s("“‘])(?:Mr|Mrs|Ms|Messrs|Mme|Mlle|Dr|St|Prof|Rev|Hon|Capt|Col|Gen|Lt|Sgt|Jr|Sr|vs|etc|e\.g|i\.e|viz|No|Vol|Ch|Fig|\p{Lu})\.\s*$/u;
/** Some voices stop partway through anything longer. */
const LONGEST = 250;

function breakUp(text: string, { start, end }: Span): Span[] {
  const spans: Span[] = [];
  while (end - start > LONGEST) {
    const piece = text.slice(start, start + LONGEST);
    const at = Math.max(piece.lastIndexOf('; '), piece.lastIndexOf(', '), piece.lastIndexOf(': '), piece.lastIndexOf('— '));
    const cut = at > 60 ? at + 1 : piece.lastIndexOf(' ') > 0 ? piece.lastIndexOf(' ') : LONGEST;
    spans.push({ start, end: start + cut });
    start += cut;
    while (start < end && /\s/.test(text[start])) start++;
  }
  spans.push({ start, end });
  return spans;
}

/** Where each sentence starts and ends. A line break always ends one, so headings stand alone. */
export function splitSentences(text: string, language: string): Span[] {
  let segmenter: Intl.Segmenter;
  try {
    segmenter = new Intl.Segmenter(language || 'en', { granularity: 'sentence' });
  } catch {
    segmenter = new Intl.Segmenter('en', { granularity: 'sentence' });
  }
  const spans: Span[] = [];
  let offset = 0;
  for (const line of text.split('\n')) {
    let open: Span | null = null;
    for (const { segment, index } of segmenter.segment(line)) {
      const start = offset + index;
      if (open) open.end = start + segment.length;
      else open = { start, end: start + segment.length };
      if (ABBREVIATION.test(text.slice(open.start, open.end))) continue;
      spans.push(open);
      open = null;
    }
    if (open) spans.push(open);
    offset += line.length + 1;
  }
  return spans
    .map(({ start, end }) => {
      while (start < end && /\s/.test(text[start])) start++;
      while (end > start && /\s/.test(text[end - 1])) end--;
      return { start, end };
    })
    .filter(s => /[\p{L}\p{N}]/u.test(text.slice(s.start, s.end)))
    .flatMap(s => breakUp(text, s));
}

/** Not part of what a page says: furigana, note numbers, and what's hidden. */
export const SKIP = 'script, style, rt, rp, sup:has(a), [aria-hidden="true"], [hidden], nav';
export const BLOCK = /^(address|article|aside|blockquote|br|dd|div|dl|dt|figcaption|figure|footer|h[1-6]|header|hr|li|main|ol|p|pre|section|table|td|th|tr|ul)$/i;

export interface Readable {
  text: string;
  /** From places in the text to places on the page. */
  toRange: (start: number, end: number) => Range;
  /** And back. Somewhere that isn't read out, it's where the text goes on. */
  toOffset: (node: Node, offset: number) => number;
}

/** The text of a page as it would be read out, and a way between places in it and places on the page. */
export function readableText(root: Document | Element): Readable {
  const pieces: { node: Text; at: number }[] = [];
  let text = '';
  let endsLine = true; // at the start too, where a line break would say nothing
  const newLine = () => {
    if (!endsLine) text += '\n';
    endsLine = true;
  };
  const visit = (node: Node) => {
    if (node.nodeType === 3 || node.nodeType === 4) {
      const value = (node as Text).data;
      // Line breaks in the source are only spaces on the page. Same length, so places still match.
      pieces.push({ node: node as Text, at: text.length });
      text += value.replace(/\s/g, ' ');
      if (value) endsLine = false;
      return;
    }
    if (node.nodeType !== 1 || (node as Element).matches(SKIP)) return;
    const block = BLOCK.test((node as Element).localName);
    if (block) newLine();
    node.childNodes.forEach(visit);
    if (block) newLine();
  };
  const start = 'body' in root ? root.body : root;
  if (start) visit(start);

  const locate = (offset: number, isEnd: boolean): [Text, number] => {
    let low = 0;
    let high = pieces.length - 1;
    while (low < high) {
      const middle = Math.ceil((low + high) / 2);
      if (isEnd ? pieces[middle].at < offset : pieces[middle].at <= offset) low = middle;
      else high = middle - 1;
    }
    const { node, at } = pieces[low];
    return [node, Math.min(node.data.length, Math.max(0, offset - at))];
  };
  return {
    text,
    toRange: (start, end) => {
      const range = (root.ownerDocument ?? (root as Document)).createRange();
      range.setStart(...locate(start, false));
      range.setEnd(...locate(end, true));
      return range;
    },
    toOffset: (node, offset) => {
      const own = pieces.find(p => p.node === node);
      if (own) return own.at + offset;
      const inside = node.childNodes[offset]; // undefined at the very end of an element
      const from = inside ?? node;
      const next = pieces.find(p => {
        const place = from.compareDocumentPosition(p.node);
        // Inside what's asked about is far enough, unless it's the end of it that's asked about.
        if (place & 16) return !!inside;
        return p.node === from || !!(place & 4);
      });
      return next?.at ?? text.length;
    },
  };
}
