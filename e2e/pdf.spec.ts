import { expect, test, type Page } from '@playwright/test';
import { japanesePdf, scannedPdf } from './make-pdf';
import { openPdf, pageNumber, ready, watchErrors } from './helpers';

async function selectText(page: Page, text: string) {
  await expect(page.locator('.textLayer span', { hasText: text })).toBeVisible();
  await page.evaluate(wanted => {
    const span = [...document.querySelectorAll('.textLayer span')].find(s => s.textContent!.includes(wanted))!;
    const node = span.firstChild as Text;
    const range = document.createRange();
    range.setStart(node, node.data.indexOf(wanted));
    range.setEnd(node, node.data.indexOf(wanted) + wanted.length);
    getSelection()!.removeAllRanges();
    getSelection()!.addRange(range);
    span.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
  }, text);
}

test('opens under its own title and remembers the page', async ({ page }) => {
  const errors = watchErrors(page);
  await openPdf(page);
  await expect(page.getByText('Field Notes').first()).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => pageNumber(page)).toBe(2);
  await page.waitForTimeout(900);
  await page.reload();
  await ready(page);
  await expect.poll(() => pageNumber(page)).toBe(2);
  expect(errors).toEqual([]);
});

test('keeps a highlight in the same place at any zoom', async ({ page }) => {
  await openPdf(page);
  await selectText(page, 'shingle');
  await page.getByRole('button', { name: 'Sea', exact: true }).click();
  const mark = page.locator('.rdr-pdf-marks span');
  await expect(mark).toHaveCount(1);
  const share = async () => {
    const [m, p] = await Promise.all([mark.boundingBox(), page.locator('[data-page="1"]').boundingBox()]);
    return [(m!.x - p!.x) / p!.width, (m!.y - p!.y) / p!.height].map(n => n.toFixed(2));
  };
  // On the word itself, about halfway along its line.
  const [m, line] = await Promise.all([mark.boundingBox(), page.locator('.textLayer span', { hasText: 'shingle' }).boundingBox()]);
  expect(Math.abs(m!.y + m!.height / 2 - line!.y - line!.height / 2)).toBeLessThan(4);
  expect(m!.x).toBeGreaterThan(line!.x + line!.width * 0.4);
  expect(m!.x + m!.width).toBeLessThan(line!.x + line!.width * 0.9);
  const before = await share();
  await page.waitForTimeout(200);
  await page.reload();
  await ready(page);
  await page.keyboard.press('a');
  await page.getByRole('button', { name: 'Zoom: more' }).click();
  await expect.poll(share).toEqual(before);
  await page.keyboard.press('n');
  await expect(page.getByRole('dialog', { name: 'Notes' })).toContainText('shingle');
});

test('searches every page and shows where', async ({ page }) => {
  await openPdf(page);
  await page.keyboard.press('/');
  await page.getByRole('searchbox').fill('fog comes');
  await page.getByRole('button', { name: /Fog comes in/ }).click();
  await expect.poll(() => pageNumber(page)).toBe(3);
  await expect(page.locator('.rdr-pdf-hit')).toHaveCount(1);
});

test('scrolls through all pages', async ({ page }) => {
  await openPdf(page);
  await page.keyboard.press('a');
  await page.getByRole('radio', { name: 'Scroll' }).check({ force: true });
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-page]')).toHaveCount(3);
  await page.locator('.rdr-pdf').evaluate(el => el.scrollTo(0, el.scrollHeight));
  await expect(page.locator('.rdr-progress')).toContainText('Page 3 of 3');
});

test('scrolls by itself', async ({ page }) => {
  await openPdf(page);
  await page.keyboard.press('a');
  await page.getByRole('radio', { name: 'Scroll' }).check({ force: true });
  await page.getByRole('button', { name: 'Scroll by itself' }).click();
  const top = () => page.locator('.rdr-pdf').evaluate(el => el.scrollTop);
  const before = await top();
  await expect.poll(top).toBeGreaterThan(before + 5);
});

/** How much of the page has something drawn on it, from 0 to 1. */
const inked = (page: Page) => page.locator('[data-page="1"] canvas').evaluate((canvas: HTMLCanvasElement) => {
  const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
  let dark = 0;
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 0 && data[i] + data[i + 1] + data[i + 2] < 600) dark++;
  return dark / (data.length / 4);
});

for (const [what, make, least] of [['Japanese without its own font', japanesePdf, 0.001], ['a JPEG 2000 scan', scannedPdf, 0.2]] as const) {
  test(`draws ${what}, on the page and on the cover`, async ({ page }) => {
    await page.goto('/library');
    await page.setInputFiles('input[type=file]', { name: 'old.pdf', mimeType: 'application/pdf', buffer: make() });
    await ready(page);
    await expect.poll(() => inked(page)).toBeGreaterThan(least);
    await page.goto('/library');
    const cover = page.locator('.lib-now img').first();
    await expect(cover).toBeVisible();
    const ink = await cover.evaluate(async (img: HTMLImageElement) => {
      await img.decode();
      const canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = [img.naturalWidth, img.naturalHeight];
      const context = canvas.getContext('2d')!;
      context.drawImage(img, 0, 0);
      const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
      let dark = 0;
      for (let i = 0; i < data.length; i += 4) if (data[i] + data[i + 1] + data[i + 2] < 600) dark++;
      return dark / (data.length / 4);
    });
    expect(ink).toBeGreaterThan(least);
  });
}
