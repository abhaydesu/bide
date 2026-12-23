import type { PDFDocumentProxy } from 'pdfjs-dist';
import type { Chapter } from '../stage';

type OutlineItem = NonNullable<Awaited<ReturnType<PDFDocumentProxy['getOutline']>>>[number];

/** A PDF's contents, with each entry resolved to a page number. */
export async function readOutline(pdf: PDFDocumentProxy): Promise<Chapter[]> {
  let id = 0;
  const pageOf = async (item: OutlineItem): Promise<number | null> => {
    const place = typeof item.dest === 'string' ? await pdf.getDestination(item.dest) : item.dest;
    if (!place?.[0]) return null;
    return typeof place[0] === 'number' ? place[0] + 1 : (await pdf.getPageIndex(place[0])) + 1;
  };
  const read = async (items: OutlineItem[]): Promise<Chapter[]> => {
    const chapters: Chapter[] = [];
    for (const item of items) {
      const mine = id++;
      const target = await pageOf(item).catch(() => null);
      const children = await read(item.items);
      if (target !== null) chapters.push({ id: mine, label: item.title.trim() || 'Untitled', target, children });
      else chapters.push(...children);
    }
    return chapters;
  };
  return read((await pdf.getOutline()) ?? []);
}

/** The entry a page falls under. */
export function chapterAt(chapters: Chapter[], page: number): Chapter | undefined {
  let found: Chapter | undefined;
  const visit = (items: Chapter[]) => {
    for (const c of items) {
      if ((c.target as number) <= page && (!found || (c.target as number) >= (found.target as number))) found = c;
      visit(c.children);
    }
  };
  visit(chapters);
  return found;
}
