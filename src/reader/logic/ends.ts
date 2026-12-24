import type { Box } from '../stage';
import { moveEdge, stepEdge, trim, type End } from './adjust';
import type { Readable } from './sentences';

/** Both ends of a highlight, as carets: tall and with no width, or lying down in vertical writing. Null for one on another page. */
export interface Ends {
  start: Box | null;
  end: Box | null;
}
export const NO_ENDS: Ends = { start: null, end: null };

/** A point in the window, or a word on (1) or back (-1). */
export type Move = { x: number; y: number } | 1 | -1;
export type Caret = [node: Node, offset: number];

const isVertical = (el: Element) => /^(vertical|sideways)/.test(getComputedStyle(el).writingMode);

/** Where a range starts and ends, in its own window. */
export function endsOf({ text, toRange, toOffset }: Readable, range: Range): Ends {
  const [start, end] = trim(text, toOffset(range.startContainer, range.startOffset), toOffset(range.endContainer, range.endOffset));
  if (start >= end) return NO_ENDS;
  const caret = (letter: Range, first: boolean): Box | null => {
    const rects = letter.getClientRects();
    const r = first ? rects[0] : rects[rects.length - 1];
    if (!r) return null;
    const el = letter.startContainer.parentElement!;
    if (isVertical(el)) return { left: r.left, top: first ? r.top : r.bottom, width: r.width, height: 0 };
    const onLeft = first !== (getComputedStyle(el).direction === 'rtl');
    return { left: onLeft ? r.left : r.right, top: r.top, width: 0, height: r.height };
  };
  return { start: caret(toRange(start, start + 1), true), end: caret(toRange(end - 1, end), false) };
}

/** The range with one end somewhere else. Null when it stays as it was. */
export function withEnd({ text, toRange, toOffset }: Readable, range: Range, which: End, to: Caret | 1 | -1, language: string): Range | null {
  const now = trim(text, toOffset(range.startContainer, range.startOffset), toOffset(range.endContainer, range.endOffset));
  if (now[0] >= now[1]) return null;
  const next = typeof to === 'number' ? stepEdge(text, now, which, to, language) : moveEdge(text, now, which, toOffset(...to), language);
  return next && (next[0] !== now[0] || next[1] !== now[1]) ? toRange(...next) : null;
}

export const onScreen = (box: Box | null): Box | null =>
  box && box.left + box.width >= 0 && box.left <= innerWidth && box.top + box.height >= 0 && box.top <= innerHeight ? box : null;

/** The place in the text nearest to a point in the document's own window. */
export function caretAt(doc: Document, x: number, y: number): Caret | null {
  const at = doc.caretPositionFromPoint?.(x, y);
  if (at) return [at.offsetNode, at.offset];
  const range = doc.caretRangeFromPoint?.(x, y); // Safari
  return range ? [range.startContainer, range.startOffset] : null;
}
