import { expect, test, type Page } from '@playwright/test';
import { inBook, openEpub, openPdf, placeOf, ready, selectInBook, VERTICAL, watchErrors } from './helpers';

const end = (page: Page, which: 'Start' | 'End') => page.getByRole('button', { name: `${which} of highlight` });
const middle = async (page: Page, which: 'Start' | 'End') => {
  const box = (await end(page, which).boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

async function drag(page: Page, which: 'Start' | 'End', to: { x: number; y: number }) {
  const from = await middle(page, which);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  // The handle hangs a little off the text, so it's moved by as much as the text should be.
  const text = (await page.locator(`.rdr-end[data-end=${which.toLowerCase()}]`).boundingBox())!;
  const [dx, dy] = [to.x - (text.x + text.width / 2), to.y - (text.y + text.height / 2)];
  await page.mouse.move(from.x + dx, from.y + dy, { steps: 6 });
  await page.waitForTimeout(80);
  await expect(page.getByRole('dialog', { name: 'Highlight' })).toBeHidden();
  await page.mouse.up();
  await expect(page.getByRole('dialog', { name: 'Highlight' })).toBeVisible();
}

async function expectNote(page: Page, text: string) {
  await page.waitForTimeout(200);
  await page.reload();
  await ready(page);
  await page.keyboard.press('n');
  const quotes = page.getByRole('dialog', { name: 'Notes' }).locator('.rdr-quote');
  await expect(quotes).toHaveCount(1);
  await expect(quotes).toHaveText(text);
}

test.describe('in a book', () => {
  test.beforeEach(async ({ page }) => {
    await openEpub(page);
    await selectInBook(page, 'boats lying');
    await page.getByRole('button', { name: 'Straw' }).click();
    const { x, y } = await placeOf(page, 'boats');
    await page.mouse.click(x, y);
    await expect(end(page, 'Start')).toBeVisible();
  });

  test('either end of a highlight can be dragged, a whole word at a time', async ({ page }) => {
    const errors = watchErrors(page);
    const later = await placeOf(page, 'sides');
    await drag(page, 'End', { x: later.x, y: later.y });
    const earlier = await placeOf(page, 'left the');
    await drag(page, 'Start', { x: earlier.left + 3, y: earlier.y });
    await expectNote(page, 'left the boats lying on their sides');
    expect(errors).toEqual([]);
  });

  test('the ends move by a word with the arrow keys, and stop at each other', async ({ page }) => {
    await end(page, 'End').focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowLeft');
    await end(page, 'Start').focus();
    for (let i = 0; i < 9; i++) await page.keyboard.press('ArrowRight');
    await expectNote(page, 'their');
  });

  test('keeps its color and note', async ({ page }) => {
    await page.getByRole('button', { name: 'Note', exact: true }).click();
    await page.getByRole('textbox', { name: 'Note' }).fill('Like dogs');
    await page.getByRole('button', { name: 'Save note' }).click();
    const { x, y } = await placeOf(page, 'boats');
    await page.mouse.click(x, y);
    await end(page, 'End').focus();
    await page.keyboard.press('ArrowRight');
    await expectNote(page, 'boats lying on');
    await expect(page.getByRole('dialog', { name: 'Notes' })).toContainText('Like dogs');
  });

  test('the handles go away with the menu', async ({ page }) => {
    await page.keyboard.press('Escape');
    await expect(end(page, 'Start')).toHaveCount(0);
  });
});

test('a few words that aren’t a highlight yet have no handles', async ({ page }) => {
  await openEpub(page);
  await selectInBook(page, 'boats lying');
  await expect(page.getByRole('dialog', { name: 'Selected text' })).toBeVisible();
  await expect(page.locator('.rdr-end')).toHaveCount(0);
});

test('in vertical writing the handles sit above and below', async ({ page }) => {
  await openEpub(page, VERTICAL);
  await selectInBook(page, '潮は引いて');
  await page.getByRole('button', { name: 'Straw' }).click();
  const { x, y } = await placeOf(page, '潮は引いて');
  await page.mouse.click(x, y);
  await expect(end(page, 'Start')).toBeVisible();
  const [top, bottom] = [(await page.locator('.rdr-end[data-end=start]').boundingBox())!, (await page.locator('.rdr-end[data-end=end]').boundingBox())!];
  expect(top.y).toBeLessThan(y);
  expect(bottom.y).toBeGreaterThan(y);
  expect(Math.abs(top.x - bottom.x)).toBeLessThan(2);
  expect(await inBook(page, doc => doc.defaultView!.getComputedStyle(doc.documentElement).writingMode)).toBe('vertical-rl');
});

test('works in a PDF', async ({ page }) => {
  const errors = watchErrors(page);
  await openPdf(page);
  const span = page.locator('.textLayer span', { hasText: 'shingle' });
  await expect(span).toBeVisible();
  const place = (word: string) => span.evaluate((el, wanted) => {
    const node = el.firstChild as Text;
    const range = document.createRange();
    range.setStart(node, node.data.indexOf(wanted));
    range.setEnd(node, node.data.indexOf(wanted) + wanted.length);
    const { left, right, top, height } = range.getBoundingClientRect();
    return { left, right, x: (left + right) / 2, y: top + height / 2 };
  }, word);
  const [from, to] = [await place('nest'), await place('nest on')];
  await page.mouse.move(from.left + 1, from.y);
  await page.mouse.down();
  await page.mouse.move(to.right - 1, to.y, { steps: 5 });
  await page.mouse.up();
  await page.getByRole('button', { name: 'Sea', exact: true }).click();
  await page.mouse.click(from.x, from.y);
  await drag(page, 'End', await place('shingle'));
  await end(page, 'Start').focus();
  await page.keyboard.press('ArrowLeft');
  await expectNote(page, 'Terns nest on the shingle');
  expect(errors).toEqual([]);
});
