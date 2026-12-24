import type { Highlight } from '../../lib/storage';

export type Places = NonNullable<Highlight['pdf']>;

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

const round = (n: number) => Math.round(n * 10_000) / 10_000;

/** Joins boxes that sit on the same line, so a highlight is one stroke and not one per word. */
function joinLines(boxes: Box[]): Box[] {
  const lines: Box[] = [];
  // Taken apart by name, because spreading a DOMRect copies nothing.
  for (const { left, top, width, height } of [...boxes].sort((a, b) => a.top - b.top || a.left - b.left)) {
    const box = { left, top, width, height };
    const line = lines.find(l => {
      const overlap = Math.min(l.top + l.height, box.top + box.height) - Math.max(l.top, box.top);
      const gap = Math.max(l.left, box.left) - Math.min(l.left + l.width, box.left + box.width);
      return overlap > Math.min(l.height, box.height) * 0.6 && gap < Math.max(l.height, box.height);
    });
    if (!line) {
      lines.push(box);
      continue;
    }
    const right = Math.max(line.left + line.width, box.left + box.width);
    const bottom = Math.max(line.top + line.height, box.top + box.height);
    line.left = Math.min(line.left, box.left);
    line.top = Math.min(line.top, box.top);
    line.width = right - line.left;
    line.height = bottom - line.top;
  }
  return lines;
}

/** Turns boxes on the screen into places on the pages under them. */
export function toPlaces(boxes: Box[], pages: { page: number; box: Box }[]): Places {
  const places: Places = [];
  for (const { page, box } of pages) {
    const inside = boxes.filter(b => {
      const x = b.left + b.width / 2;
      const y = b.top + b.height / 2;
      return b.width > 0.5 && b.height > 0.5 && x > box.left && x < box.left + box.width && y > box.top && y < box.top + box.height;
    });
    if (!inside.length) continue;
    places.push({
      page,
      rects: joinLines(inside).map(b => [
        round((b.left - box.left) / box.width),
        round((b.top - box.top) / box.height),
        round(b.width / box.width),
        round(b.height / box.height),
      ]),
    });
  }
  return places;
}

/** A page's text with the line breaks the PDF describes. */
export const joinItems = (items: { str: string; hasEOL: boolean }[]) => items.map(i => i.str + (i.hasEOL ? '\n' : '')).join('');
