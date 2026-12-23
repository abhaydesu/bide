import { expect, test } from '@playwright/test';
import { openEpub, pageNumber, watchErrors } from './helpers';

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
