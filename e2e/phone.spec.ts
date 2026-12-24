import { expect, test, type Page } from '@playwright/test';
import { ARABIC, howFar, openEpub, pageNumber, placeOf, selectInBook, VERTICAL, watchErrors } from './helpers';

test('a tap at the side turns the page and a tap in the middle brings the controls', async ({ page }) => {
  const errors = watchErrors(page);
  await openEpub(page);
  const { width, height } = page.viewportSize()!;
  await page.touchscreen.tap(width * 0.9, height / 2);
  await expect.poll(() => pageNumber(page)).toBeGreaterThanOrEqual(1);
  await expect(page.locator('.rdr')).not.toHaveAttribute('data-controls');
  const before = await page.evaluate('document.querySelector("foliate-view").renderer.start');
  await page.touchscreen.tap(width * 0.9, height / 2);
  await expect.poll(() => page.evaluate('document.querySelector("foliate-view").renderer.start')).toBeGreaterThan(before as number);
  await page.touchscreen.tap(width / 2, height / 2);
  await expect(page.locator('.rdr')).toHaveAttribute('data-controls', 'true');
  expect(errors).toEqual([]);
});

test('restyles a chapter that’s still loading without falling over', async ({ page }) => {
  const errors = watchErrors(page);
  await openEpub(page);
  await page.getByRole('button', { name: 'Type' }).click();
  for (const layout of ['Scroll', 'Pages', 'Scroll', 'Pages']) {
    await page.getByRole('radio', { name: layout }).check();
    await page.keyboard.press('End');
    await page.keyboard.press('Home');
  }
  await expect(page.getByRole('radio', { name: 'Two pages' })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('each setting is on one line with its name', async ({ page }) => {
  await openEpub(page);
  await page.getByRole('button', { name: 'Type' }).click();
  for (const name of ['Line spacing', 'Edges', 'Layout']) {
    const middles = await page.getByRole('radiogroup', { name }).evaluate(group => [...group.children].map(el => {
      const { top, height } = el.getBoundingClientRect();
      return top + height / 2;
    }));
    expect(Math.abs(middles[0] - middles[1])).toBeLessThan(2);
  }
});

test('nothing is wider than the screen', async ({ page }) => {
  await openEpub(page);
  for (const name of ['Contents', 'Notes', 'Search', 'Type']) {
    await page.locator('.rdr-bar').getByRole('button', { name }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.keyboard.press('Escape');
  }
});

test('the landing page’s demo keeps all its controls within reach', async ({ page }) => {
  for (const width of [390, 340]) {
    await page.setViewportSize({ width, height: 760 });
    await page.goto('/');
    await expect(page.locator('.rd-tools button').first()).toBeVisible();
    const over = await page.locator('.rd-tools button').evaluateAll(all => {
      const edge = document.querySelector('.rd')!.getBoundingClientRect().right;
      return Math.max(...all.map(b => b.getBoundingClientRect().right)) - edge;
    });
    expect(over).toBeLessThanOrEqual(0);
  }
});

test('home fits the current book and the start of the stats on the first screen', async ({ page }) => {
  await openEpub(page);
  await page.goto('/library');
  const stats = page.locator('.lib-lately');
  await expect(stats).toBeVisible();
  const box = (await stats.boundingBox())!;
  expect(box.y + 120).toBeLessThan(page.viewportSize()!.height);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('holding an icon says what it is without pressing it', async ({ page }) => {
  await openEpub(page);
  const button = page.locator('.rdr-bar').getByRole('button', { name: 'Notes' });
  expect((await page.locator('.rdr-bar').innerText()).trim()).toBe('');
  const box = (await button.boundingBox())!;
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  const touch = { pointerType: 'touch', bubbles: true, isPrimary: true };
  await button.dispatchEvent('pointerdown', touch);
  await expect(page.locator('.l-tip')).toHaveText('Notes');
  await button.dispatchEvent('pointerup', touch);
  await button.dispatchEvent('click');
  await expect(page.getByRole('dialog', { name: 'Notes' })).toHaveCount(0);
  await button.tap();
  await expect(page.getByRole('dialog', { name: 'Notes' })).toBeVisible();
  await expect(page.locator('.l-tip')).toHaveCount(0);
});

test('a page can be bookmarked with a thumb', async ({ page }) => {
  await openEpub(page);
  const { width, height } = page.viewportSize()!;
  if (!(await page.locator('.rdr').getAttribute('data-controls'))) await page.touchscreen.tap(width / 2, height / 2);
  await expect(page.locator('.rdr')).toHaveAttribute('data-controls', 'true');
  await page.locator('.rdr-bookmark').tap();
  await expect(page.locator('.rdr-bookmark')).toHaveAttribute('aria-pressed', 'true');
});

/** Moves one finger across the screen. */
async function swipe(page: Page, from: [number, number], to: [number, number]) {
  const finger = await page.context().newCDPSession(page);
  const at = (i: number) => [{ x: from[0] + (to[0] - from[0]) * i, y: from[1] + (to[1] - from[1]) * i }];
  await finger.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
  for (let i = 1; i <= 8; i++) {
    await finger.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(i / 8) });
    await page.waitForTimeout(16);
  }
  await finger.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

for (const [what, book] of [['Arabic', ARABIC], ['vertical Japanese', VERTICAL]] as const) {
  test(`${what} turns the way it’s read, with a tap or a swipe`, async ({ page, browserName }) => {
    await openEpub(page, book);
    const { width, height } = page.viewportSize()!;
    await page.touchscreen.tap(width * 0.1, height / 2);
    await expect.poll(() => howFar(page)).toBeGreaterThan(0.02);
    await page.waitForTimeout(600);
    const after = await howFar(page);
    await page.touchscreen.tap(width * 0.9, height / 2);
    await expect.poll(() => howFar(page)).toBeLessThan(after);
    if (browserName !== 'chromium') return; // no way to swipe in the others
    await page.waitForTimeout(600);
    const before = await howFar(page);
    await swipe(page, [width * 0.25, height / 2], [width * 0.8, height / 2]);
    await expect.poll(() => howFar(page)).toBeGreaterThan(before);
    await page.waitForTimeout(600);
    await swipe(page, [width * 0.8, height / 2], [width * 0.25, height / 2]);
    await expect.poll(() => howFar(page)).toBeCloseTo(before, 3);
  });
}

test('a highlight can be made longer with a finger', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'no way to drag a finger in the others');
  await openEpub(page);
  await selectInBook(page, 'boats lying');
  await page.getByRole('button', { name: 'Straw' }).tap();
  const { x, y } = await placeOf(page, 'boats');
  await page.touchscreen.tap(x, y);
  const handle = page.getByRole('button', { name: 'End of highlight' });
  const box = (await handle.boundingBox())!;
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(32);
  const from: [number, number] = [box.x + box.width / 2, box.y + box.height / 2];
  const line = (await page.locator('.rdr-end[data-end=end]').boundingBox())!;
  const to = await placeOf(page, 'Nobody');
  const before = await page.evaluate('document.querySelector("foliate-view").renderer.start');
  await swipe(page, from, [from[0] + to.x - line.x, from[1] + to.y - line.y - line.height / 2]);
  await expect(page.getByRole('dialog', { name: 'Highlight' })).toBeVisible();
  expect(await page.evaluate('document.querySelector("foliate-view").renderer.start')).toBe(before);
  await page.keyboard.press('Escape');
  await page.keyboard.press('n');
  await expect(page.locator('.rdr-quote')).toHaveText('boats lying on their sides like sleeping dogs. Nobody');
});
