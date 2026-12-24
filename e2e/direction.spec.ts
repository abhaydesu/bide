import { expect, test } from '@playwright/test';
import { ARABIC, howFar, openEpub, VERTICAL, watchErrors } from './helpers';

for (const [what, book] of [['Arabic', ARABIC], ['vertical Japanese', VERTICAL]] as const) {
  test.describe(what, () => {
    test('turns to the left, with keys, buttons and the edges of the page', async ({ page }) => {
      const errors = watchErrors(page);
      await openEpub(page, book);
      const { width, height } = page.viewportSize()!;
      const ways: Record<string, [on: () => Promise<void>, back: () => Promise<void>]> = {
        keys: [() => page.keyboard.press('ArrowLeft'), () => page.keyboard.press('ArrowRight')],
        buttons: [() => page.locator('.rdr-turn[data-side=left]').click(), () => page.locator('.rdr-turn[data-side=right]').click()],
        edges: [() => page.mouse.click(width * 0.09, height / 2), () => page.mouse.click(width * 0.91, height / 2)],
        wheel: [() => page.mouse.wheel(-120, 0), () => page.mouse.wheel(120, 0)],
      };
      for (const [name, [on, back]] of Object.entries(ways)) {
        const before = await howFar(page);
        await on();
        await expect.poll(() => howFar(page), name).toBeGreaterThan(before);
        await page.waitForTimeout(700);
        await back();
        await expect.poll(() => howFar(page), name).toBeCloseTo(before, 3);
        await page.waitForTimeout(700);
      }
      // Space and Page Down don't point anywhere, so they still go on.
      const before = await howFar(page);
      await page.keyboard.press('PageDown');
      await expect.poll(() => howFar(page)).toBeGreaterThan(before);
      expect(errors).toEqual([]);
    });

    test('fills the bar from the right', async ({ page }) => {
      await openEpub(page, book);
      const track = (await page.locator('.rdr-track input').boundingBox())!;
      await page.mouse.click(track.x + track.width * 0.25, track.y + track.height / 2);
      await expect.poll(() => howFar(page)).toBeGreaterThan(0.6);
      await page.mouse.click(track.x + track.width * 0.75, track.y + track.height / 2);
      await expect.poll(() => howFar(page)).toBeLessThan(0.4);
    });
  });
}
