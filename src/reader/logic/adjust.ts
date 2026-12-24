import { BLOCK, SKIP } from './sentences';

/** Which end of a highlight. */
export type End = 'start' | 'end';
/** Where something starts and ends in a text. */
type Ends = [number, number];

const isSpace = (text: string, i: number) => /\s/.test(text[i]);

/** The word, or the comma, at a place in the text. */
function pieceAt(text: string, i: number, language: string): Ends {
  // Only this line, as going through a whole chapter for every move of a finger would take too long.
  const from = text.lastIndexOf('\n', i) + 1;
  const to = text.indexOf('\n', i);
  let segmenter: Intl.Segmenter;
  try {
    segmenter = new Intl.Segmenter(language || 'en', { granularity: 'word' });
  } catch {
    segmenter = new Intl.Segmenter('en', { granularity: 'word' });
  }
  const { index, segment } = segmenter.segment(text.slice(from, to < 0 ? undefined : to)).containing(i - from)!;
  return [from + index, from + index + segment.length];
}

/** The last place before this one that isn't a space, or -1. */
function lastBefore(text: string, i: number) {
  do i--; while (i >= 0 && isSpace(text, i));
  return i;
}
/** The first place from here on that isn't a space, or -1. */
function firstFrom(text: string, i: number) {
  while (i < text.length && isSpace(text, i)) i++;
  return i < text.length ? i : -1;
}

/** Leaves out spaces at both ends. */
export function trim(text: string, start: number, end: number): Ends {
  while (start < end && isSpace(text, start)) start++;
  while (end > start && isSpace(text, end - 1)) end--;
  return [start, end];
}

/** Moves one end to a place, taking in whole words. Null when that would leave nothing. */
export function moveEdge(text: string, [start, end]: Ends, which: End, to: number, language: string): Ends | null {
  if (which === 'start') {
    const at = firstFrom(text, to);
    const next = at < 0 ? end : pieceAt(text, at, language)[0];
    return next < end ? [next, end] : null;
  }
  const at = lastBefore(text, to);
  const next = at < 0 ? start : pieceAt(text, at, language)[1];
  return next > start ? [start, next] : null;
}

/** Moves one end a word on, or a word back. Null when there's nowhere to go. */
export function stepEdge(text: string, [start, end]: Ends, which: End, by: 1 | -1, language: string): Ends | null {
  if (which === 'start') {
    const at = by < 0 ? lastBefore(text, start) : firstFrom(text, pieceAt(text, start, language)[1]);
    return at < 0 || at >= end ? null : [pieceAt(text, at, language)[0], end];
  }
  const at = by > 0 ? firstFrom(text, end) : lastBefore(text, pieceAt(text, end - 1, language)[0]);
  return at < start ? null : [start, pieceAt(text, at, language)[1]];
}

/** What a stretch of a page says, the way copying it would put it, but without the numbers of notes. */
export function passage(range: Range): string {
  let text = '';
  const visit = (node: Node) => {
    if (node.nodeType === 3 || node.nodeType === 4) {
      text += (node as Text).data.replace(/\u00ad/g, '').replace(/\s+/g, ' ');
      return;
    }
    if (node.nodeType === 1) {
      const el = node as Element;
      if (el.matches(SKIP)) return;
      if (el.localName === 'br') text += '\n';
      else if (BLOCK.test(el.localName)) {
        text += '\n\n';
        el.childNodes.forEach(visit);
        text += '\n\n';
        return;
      }
    }
    node.childNodes.forEach(visit);
  };
  visit(range.cloneContents());
  return text.replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').replace(/ +/g, ' ').trim();
}
