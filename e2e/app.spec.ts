import { expect, test, type Page } from '@playwright/test';
import { inBook, openEpub, ready, watchErrors } from './helpers';

/** Drags the mouse across some words, the way anyone would. */
async function dragAcross(page: Page, words: string) {
  await page.locator('.rd-text').scrollIntoViewIfNeeded();
  await expect(page.locator('.l-demo [data-arrive]').last()).toHaveCSS('opacity', '1');
  const [from, to] = await page.evaluate(wanted => {
    const walker = document.createTreeWalker(document.querySelector('.rd-text')!, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode() as Text; node; node = walker.nextNode() as Text) {
      const at = node.data.indexOf(wanted);
      if (at < 0) continue;
      const range = document.createRange();
      range.setStart(node, at);
      range.setEnd(node, at + wanted.length);
      const boxes = [...range.getClientRects()].filter(r => r.width > 1);
      const [first, last] = [boxes[0], boxes.at(-1)!];
      return [[first.left + 1, first.top + first.height / 2], [last.right - 1, last.top + last.height / 2]];
    }
    throw new Error(`“${wanted}” isn’t in the demo`);
  }, words);
  await page.mouse.move(from[0], from[1]);
  await page.mouse.down();
  await page.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2);
  await page.mouse.move(to[0], to[1]);
  await page.mouse.up();
}

test('the landing page loads without errors and its demo makes the quote card', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Read your books in peace.' })).toBeVisible();
  await dragAcross(page, 'living is so dear');
  await page.getByRole('group', { name: 'Highlight color' }).getByRole('button', { name: 'Sea' }).click();
  await expect(page.locator('.rd-mark').first()).toHaveText('living is so dear');
  await expect(page.locator('.l-notes li').first()).toHaveText('living is so dear');
  await page.locator('.l-send').scrollIntoViewIfNeeded();
  // Painting the cards takes a few seconds on a busy computer.
  await expect(page.locator('.l-send-cards')).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
  await expect(page.locator('.l-send-cards')).toHaveAttribute('aria-label', /living is so dear/);
  expect(errors).toEqual([]);
});

test('the demo’s text is for reading: a click marks nothing, and a highlight can be opened and removed', async ({ page }) => {
  await page.goto('/');
  const words = page.locator('.rd-text p').first();
  await words.scrollIntoViewIfNeeded();
  await expect(words).toHaveCSS('cursor', 'text');
  const before = await page.locator('.rd-mark').count();
  await words.click();
  await page.waitForTimeout(500);
  expect(await page.locator('.rd-mark').count()).toBe(before);
  await expect(page.locator('.rd-menu')).toHaveCount(0);

  await dragAcross(page, 'essential facts');
  await page.locator('.rd-menu').getByRole('button', { name: 'Straw' }).click();
  const made = page.locator('.rd-mark', { hasText: 'essential facts' });
  await expect(made).toHaveCSS('cursor', 'text');
  await made.click();
  await page.getByRole('button', { name: 'Remove highlight' }).click();
  await expect(made).toHaveCount(0);
});

test('questions open and close smoothly, one at a time', async ({ page }) => {
  await page.goto('/');
  const first = page.getByRole('button', { name: 'Which books can I open?' });
  const second = page.getByRole('button', { name: 'Where are my books kept?' });
  const answer = page.locator('.l-questions .l-fold').first();
  const height = () => answer.evaluate(el => el.getBoundingClientRect().height);
  await first.scrollIntoViewIfNeeded();
  await expect(first).toHaveAttribute('aria-expanded', 'false');
  expect(await height()).toBe(0);
  const moving = await page.evaluate(async () => {
    document.querySelector<HTMLElement>('.l-questions button')!.click();
    await new Promise(requestAnimationFrame);
    return document.querySelector('.l-questions .l-fold')!.getAnimations().map(a => (a as CSSTransition).transitionProperty);
  });
  expect(moving).toContain('grid-template-rows');
  await expect.poll(height).toBeGreaterThan(40);
  await expect(page.getByText('as long as they have no DRM')).toBeVisible();
  await second.press('Enter');
  await expect(second).toHaveAttribute('aria-expanded', 'true');
  await expect(first).toHaveAttribute('aria-expanded', 'false');
  await expect.poll(height).toBe(0);
  await expect(page.getByText('as long as they have no DRM')).toBeHidden();
});

test('a tap on the sky sends a bird flying', async ({ page }) => {
  await page.goto('/');
  const scene = page.locator('.l-close-tap');
  await scene.evaluate(el => scrollTo({ top: el.getBoundingClientRect().top + scrollY - 100, behavior: 'instant' }));
  // Where the painted pixels of the birds are, from left to right.
  const middle = () => page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('.l-close .lp-air')!;
    const { data, width } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
    let sum = 0;
    let n = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 60) { sum += ((i - 3) / 4) % width; n++; }
    return n ? sum / n : null;
  });
  await expect(page.locator('.l-close .lp')).toHaveAttribute('data-ready', '');
  expect(await middle()).toBeNull();
  await scene.click({ position: { x: 300, y: 60 } });
  await expect.poll(middle).not.toBeNull();
  const start = (await middle())!;
  await expect.poll(async () => Math.abs((await middle())! - start)).toBeGreaterThan(15);
});

test('everything on the landing page has arrived once it’s been scrolled past', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Read your books in peace.' })).toBeVisible();
  const waiting = () => page.locator('[data-arrive]:not([data-arrived])').count();
  expect(await waiting()).toBeGreaterThan(5);
  const tall = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y <= tall; y += 500) {
    await page.evaluate(to => scrollTo({ top: to, behavior: 'instant' }), y);
    await page.waitForTimeout(40);
  }
  await expect.poll(waiting).toBe(0);
});

test('nothing moves or hides for people who asked for less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('h1')).toHaveCSS('opacity', '1');
  const hidden = await page.locator('[data-arrive]').evaluateAll(all => all.filter(el => getComputedStyle(el).opacity !== '1').length);
  expect(hidden).toBe(0);
});

test('says so when a book isn’t there', async ({ page }) => {
  await page.goto('/read/nothing');
  await expect(page.getByRole('heading', { name: 'That book isn’t here' })).toBeVisible();
  await page.getByRole('link', { name: 'Back to library' }).click();
  await expect(page).toHaveURL(/\/library/);
});

test('works with no connection once it’s been opened', async ({ page, context, baseURL }) => {
  test.skip(baseURL!.includes('5173'), 'The dev server has no service worker');
  await openEpub(page);
  await page.waitForTimeout(900);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(async () => {
    const names = await caches.keys();
    const sizes = await Promise.all(names.map(async n => (await (await caches.open(n)).keys()).length));
    return sizes.reduce((a, b) => a + b, 0);
  }), { timeout: 15_000 }).toBeGreaterThan(50);
  await context.setOffline(true);
  await page.reload();
  await ready(page);
  await expect.poll(() => inBook(page, d => d.querySelector('h1')?.textContent)).toBe('Low Tide');
  await expect.poll(() => inBook(page, d => [...d.fonts].some(f => f.status === 'loaded'))).toBe(true);
  await page.getByRole('link', { name: 'Library' }).click();
  await expect(page.locator('.lib-now h1')).toHaveText('The Quiet Shore');
});

test('the dark theme is there before the first paint and sticks', async ({ page }) => {
  await page.goto('/library');
  await page.getByRole('button', { name: 'Switch to night' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);
});
