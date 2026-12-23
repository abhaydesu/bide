import { expect, type Page } from '@playwright/test';
import { makeEpub, type FakeBook } from '../src/test/make-epub';
import { makePdf } from './make-pdf';

const paragraph = (n: number, extra = '') =>
  `<p>Paragraph ${n}. The tide went out before anyone was awake, and left the boats lying on their sides like sleeping dogs. ${extra}Nobody on the quay said a word about it.</p>`;

/** Three chapters, long enough to turn pages in. */
export const NOVEL: FakeBook = {
  title: 'The Quiet Shore',
  author: 'Ada Finch',
  chapters: ['Low Tide', 'Slack Water', 'High Tide'].map((title, c) => ({
    title,
    body: Array.from({ length: 40 }, (_, i) => paragraph(i + 1, c === 1 && i === 20 ? 'A lighthouse keeper called Ingrid waved. ' : '')).join(''),
  })),
};

export async function openEpub(page: Page, book: FakeBook = NOVEL) {
  await page.goto('/library');
  await page.setInputFiles('input[type=file]', { name: 'shore.epub', mimeType: 'application/epub+zip', buffer: Buffer.from(makeEpub(book)) });
  await ready(page);
}

const PAGES = [
  ['Field notes from the coast', 'Terns nest on the shingle in May.'],
  ['The second page is about seals.', 'They haul out at low water.'],
  ['The third page is about weather.', 'Fog comes in from the east.'],
];

export async function openPdf(page: Page) {
  await page.goto('/library');
  await page.setInputFiles('input[type=file]', { name: 'notes.pdf', mimeType: 'application/pdf', buffer: makePdf(PAGES) });
  await ready(page);
}

export async function ready(page: Page) {
  await page.waitForURL(/\/read\//);
  await expect(page.locator('.rdr[data-open]')).toBeVisible();
}

/** The page of the book that's showing. It's inside a closed shadow root, so go through the engine. */
export const inBook = <T>(page: Page, run: (doc: Document) => T) =>
  page.evaluate(`(${run})(document.querySelector('foliate-view').renderer.getContents()[0].doc)`) as Promise<T>;

/** Selects the first visible "text" in the book, as a drag of the mouse would. */
export async function selectInBook(page: Page, text: string) {
  await page.evaluate(wanted => {
    const view = document.querySelector('foliate-view') as HTMLElement & { renderer: { getContents(): { doc: Document }[] } };
    const { doc } = view.renderer.getContents()[0];
    const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
    const left = doc.defaultView!.frameElement!.getBoundingClientRect().left;
    for (let node = walker.nextNode() as Text; node; node = walker.nextNode() as Text) {
      const at = node.data.indexOf(wanted);
      if (at < 0) continue;
      const range = doc.createRange();
      range.setStart(node, at);
      range.setEnd(node, at + wanted.length);
      const x = range.getBoundingClientRect().left + left;
      if (x < 0 || x > innerWidth) continue;
      const selection = doc.getSelection()!;
      selection.removeAllRanges();
      selection.addRange(range);
      doc.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
      return;
    }
    throw new Error(`“${wanted}” isn’t on this page`);
  }, text);
}

export const pageNumber = async (page: Page) => Number((await page.locator('.rdr-folio span').last().textContent())!.split(' of ')[0]);

/** Collects anything that goes wrong in the console, apart from a known note about how books are framed. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => {
    if (m.type() === 'error' && !/allow-scripts and allow-same-origin/.test(m.text())) errors.push(m.text());
  });
  return errors;
}
