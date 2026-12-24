import { expect, test, type Page } from '@playwright/test';
import { NOVEL, openEpub, selectInBook } from './helpers';
import { makeEpub } from '../src/test/make-epub';

/** The levels of the headings people can come across, in order. */
const levels = (page: Page) => page.locator('h1, h2, h3, h4').evaluateAll(all =>
  all.filter(h => h.checkVisibility()).map(h => Number(h.tagName[1])));

async function expectNoSkips(page: Page) {
  const found = await levels(page);
  expect(found[0]).toBe(1);
  found.forEach((level, i) => expect(level, `after ${found.slice(0, i)}`).toBeLessThanOrEqual((found[i - 1] ?? 0) + 1));
}

test('headings go down a step at a time, and links are called what they say', async ({ page }) => {
  await openEpub(page);
  await selectInBook(page, 'sleeping dogs');
  await page.getByRole('button', { name: 'Straw' }).click();
  await page.waitForTimeout(300);
  await page.goto('/library');
  await page.locator('input[type=file]').first().setInputFiles({ name: 'waves.epub', mimeType: 'application/epub+zip', buffer: Buffer.from(makeEpub({ ...NOVEL, title: 'The Waves', author: 'Virginia Woolf' })) });
  await page.waitForURL(/\/read\//);

  for (const [view, shows] of [['overview', 'The Waves'], ['books', 'The Quiet Shore'], ['notes', 'sleeping dogs'], ['lists', 'Want to read']] as const) {
    await page.goto(`/library?view=${view}`);
    await expect(page.getByText(shows).first()).toBeVisible();
    await expectNoSkips(page);
    const unlike = await page.locator('.lib-now-cover, .lib-book-cover').evaluateAll(links => links
      .map(a => ({ name: a.getAttribute('aria-label') ?? '', seen: [...a.querySelectorAll('*')].filter(e => !e.children.length && !e.closest('[aria-hidden]')).map(e => e.textContent!.trim()).filter(Boolean) }))
      .filter(({ name, seen }) => name && seen.some(s => !name.toLowerCase().includes(s.toLowerCase()))));
    expect(unlike).toEqual([]);
  }
});
