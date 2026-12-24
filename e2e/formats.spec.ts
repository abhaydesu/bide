import { existsSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { FB2, makeCbz, makeMobi, MOBI_PAGES } from '../src/test/make-other-books';
import { inBook, pageNumber, ready, selectInBook, watchErrors } from './helpers';

const open = async (page: Page, name: string, buffer: Buffer) => {
  await page.goto('/library');
  await page.setInputFiles('input[type=file]', { name, mimeType: 'application/octet-stream', buffer });
  await ready(page);
};

test('reads a MOBI, and keeps its place and highlights', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, 'shore.mobi', Buffer.from(makeMobi({ pages: [...MOBI_PAGES, `<h1>After</h1>${'<p>The tide went out again.</p>'.repeat(200)}`] })));
  await expect(page.locator('.rdr-top > p')).toHaveText('The Quiet Shore');
  await selectInBook(page, 'before anyone');
  await page.getByRole('button', { name: 'Meadow' }).click();
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  await expect.poll(() => inBook(page, doc => doc.querySelector('h1')?.textContent)).toBe('After');
  await page.waitForTimeout(900);
  await page.reload();
  await ready(page);
  await expect.poll(() => inBook(page, doc => doc.querySelector('h1')?.textContent)).toBe('After');
  await page.keyboard.press('n');
  await page.getByRole('button', { name: 'before anyone' }).click();
  await expect.poll(() => inBook(page, doc => doc.querySelector('h1')?.textContent)).toBe('Low Tide');
  expect(errors).toEqual([]);
});

test('says why a locked Kindle book won’t open', async ({ page }) => {
  await page.goto('/library');
  await page.setInputFiles('input[type=file]', { name: 'x.azw', mimeType: '', buffer: Buffer.from(makeMobi({ locked: true })) });
  await expect(page.getByText('locked with DRM')).toBeVisible();
});

test('reads an FB2, footnotes and all', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, 'shore.fb2', Buffer.from(FB2));
  await inBook(page, doc => doc.querySelector<HTMLElement>('a')!.click());
  await expect(page.getByRole('dialog', { name: 'Footnote' })).toContainText('It does this twice a day.');
  expect(errors).toEqual([]);
});

test('reads a comic, to the end', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, 'comic.cbz', Buffer.from(makeCbz(['1.png', '2.png', '3.png', '4.png', '5.png'])));
  await expect(page.locator('.rdr-folio')).toContainText('1 of 5');
  await expect(page.getByRole('button', { name: 'Page', exact: true }).first()).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => pageNumber(page)).toBe(2);
  for (let i = 0; i < 3; i++) {
    await page.waitForTimeout(150);
    await page.keyboard.press('ArrowRight');
  }
  await expect(page.getByRole('heading', { name: 'The end' })).toBeVisible();
  await page.goto('/library?view=books');
  await expect(page.locator('.lib-grid img')).toHaveCount(1);
  expect(errors).toEqual([]);
});

const REAL = process.env.KINDLE_BOOK ?? '';
test('reads a real Kindle book', async ({ page }) => {
  test.skip(!existsSync(REAL), 'Set KINDLE_BOOK to a file to try one');
  const errors = watchErrors(page);
  await page.goto('/library');
  await page.setInputFiles('input[type=file]', REAL);
  await ready(page);
  await page.keyboard.press('c');
  const chapters = page.getByRole('navigation', { name: 'Chapters' }).getByRole('button');
  expect(await chapters.count()).toBeGreaterThan(3);
  await chapters.nth(3).click();
  await page.waitForTimeout(500);
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(500);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/kindle.png` });
  expect(errors).toEqual([]);
});
