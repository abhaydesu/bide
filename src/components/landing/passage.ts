import { HIGHLIGHT_COLORS } from '../../lib/highlights';
import { WALDEN } from './walden';

/** Highlights in the reader demo. A place in the passage is a number of characters from its start. */
export interface Span { start: number; end: number }
export interface DemoHighlight extends Span { id: string; color: string; note?: string }
export interface Paragraph { text: string; from: number }
export interface Piece { text: string; highlight?: DemoHighlight }

export const TEXT = WALDEN.join('\n');
export const paragraphs: Paragraph[] = WALDEN.map((text, i) => ({ text, from: WALDEN.slice(0, i).join('\n').length + (i ? 1 : 0) }));

export const wordsOf = ({ start, end }: Span) => TEXT.slice(start, end).replace(/\n/g, ' ');

/** Adds a highlight, last. Ones it overlaps become part of it, as if the pen had carried on. */
export function mark(highlights: DemoHighlight[], span: Span, color: string): DemoHighlight[] {
  let { start, end } = span;
  while (start < end && /\s/.test(TEXT[start])) start++;
  while (end > start && /\s/.test(TEXT[end - 1])) end--;
  if (start >= end) return highlights;
  const joined = highlights.filter(h => h.start < end && h.end > start);
  const note = joined.map(h => h.note).filter(Boolean).join(' ');
  start = Math.min(start, ...joined.map(h => h.start));
  end = Math.max(end, ...joined.map(h => h.end));
  return [...highlights.filter(h => !joined.includes(h)), { id: `${start}-${end}`, start, end, color, ...(note && { note }) }];
}

/** A paragraph cut up around its highlights. */
export function piecesOf({ text, from }: Paragraph, highlights: DemoHighlight[]): Piece[] {
  const pieces: Piece[] = [];
  let at = 0;
  for (const highlight of [...highlights].sort((a, b) => a.start - b.start)) {
    const start = Math.max(at, highlight.start - from);
    const end = Math.min(text.length, highlight.end - from);
    if (start >= end) continue;
    if (start > at) pieces.push({ text: text.slice(at, start) });
    pieces.push({ text: text.slice(start, end), highlight });
    at = end;
  }
  if (at < text.length) pieces.push({ text: text.slice(at) });
  return pieces;
}

/** Where a selection falls in the passage. Paragraphs carry their place in "data-from". */
export function selectedIn(root: HTMLElement, range: Range): Span | null {
  const found: Span[] = [];
  for (const p of root.querySelectorAll<HTMLElement>('[data-from]')) {
    if (!range.intersectsNode(p)) continue;
    const whole = document.createRange();
    whole.selectNodeContents(p);
    const part = whole.cloneRange();
    if (range.compareBoundaryPoints(Range.START_TO_START, whole) > 0) part.setStart(range.startContainer, range.startOffset);
    if (range.compareBoundaryPoints(Range.END_TO_END, whole) < 0) part.setEnd(range.endContainer, range.endOffset);
    const length = part.toString().length;
    if (!length) continue;
    const before = whole.cloneRange();
    before.setEnd(part.startContainer, part.startOffset);
    const start = Number(p.dataset.from) + before.toString().length;
    found.push({ start, end: start + length });
  }
  return found.length ? { start: found[0].start, end: found.at(-1)!.end } : null;
}

const example = (words: string, color: number, note?: string): DemoHighlight => {
  const start = TEXT.indexOf(words);
  return { id: words, start, end: start + words.length, color: HIGHLIGHT_COLORS[color].value, note };
};

export const FIRST_HIGHLIGHTS: DemoHighlight[] = [
  example('Simplicity, simplicity, simplicity!', 3),
  example('Let us spend one day as deliberately as Nature, and not be thrown off the track by every nutshell and mosquito’s wing that falls on the rails.', 0, 'Good one for Sunday mornings.'),
  example('Time is but the stream I go a-fishing in.', 1, 'Ask Dad if he still has the old fishing rod.'),
];
