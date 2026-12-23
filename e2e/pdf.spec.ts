import { expect, test, type Page } from '@playwright/test';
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
