import type { Caret } from '../logic/ends';

/** How much further away a line above or below counts than the same distance along one. */
const ACROSS_LINES = 5;

const letters = (el: Element): Text | null => (el.firstChild?.nodeType === 3 ? (el.firstChild as Text) : null);

/**
 * The place in a PDF's text nearest to a point. The browser can only say when the point is right on the text, and the
 * pieces of text in a PDF have gaps all around them.
 */
export function nearestCaret(root: Element, x: number, y: number): Caret | null {
  let nearest: Element | null = null;
  let distance = Infinity;
  for (const el of root.querySelectorAll('.textLayer span')) {
    if (!letters(el)?.data.trim()) continue;
    const r = el.getBoundingClientRect();
    const away = Math.max(r.left - x, 0, x - r.right) + ACROSS_LINES * Math.max(r.top - y, 0, y - r.bottom);
    if (away < distance) [nearest, distance] = [el, away];
  }
  const text = nearest && letters(nearest);
  if (!text) return null;
  const range = document.createRange();
  for (let i = 0; i < text.length; i++) {
    range.setStart(text, i);
    range.setEnd(text, i + 1);
    const r = range.getBoundingClientRect();
    if (x < r.left + r.width / 2) return [text, i];
  }
  return [text, text.length];
}
