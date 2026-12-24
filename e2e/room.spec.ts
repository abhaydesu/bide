import { randomBytes } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { unzipSync, zipSync } from 'fflate';
import { makeEpub } from '../src/test/make-epub';

test.use({ serviceWorkers: 'block' });

/** A book with a few megabytes of something that can't be squeezed. */
const heavy = (title: string, megabytes: number) => ({
  name: `${title}.epub`,
  mimeType: 'application/epub+zip',
  buffer: Buffer.from(zipSync({ ...unzipSync(makeEpub({ title })), 'OEBPS/film.bin': new Uint8Array(randomBytes(megabytes * 1e6)) }, { level: 0 })),
});

test('says when there’s no room, and helps make some', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'only Chromium can be told to have little room');
  await page.goto('/library');
  // Before anything is saved, because Chromium remembers how much room there was.
  const devtools = await page.context().newCDPSession(page);
  const { origin } = new URL(page.url());
  await devtools.send('Storage.overrideQuotaForOrigin', { origin, quotaSize: 25e6 });
  await page.setInputFiles('input[type=file]', [heavy('Small', 1), heavy('Large', 12)]);
  await expect(page.locator('.lib-grid li')).toHaveCount(2);

  await page.locator('input[type=file]').first().setInputFiles(heavy('Newcomer', 20));
  const dialog = page.getByRole('dialog', { name: 'There’s no room left' });
  await expect(dialog).toContainText('“Newcomer.epub” needs 20 MB');
  const offered = () => dialog.getByRole('button', { name: /^Delete/ }).evaluateAll(all => all.map(b => b.getAttribute('aria-label')));
  await expect.poll(offered).toEqual(['Delete Large', 'Delete Small']);
  await expect(page.getByText('damaged')).toHaveCount(0);

  await expect(dialog.getByRole('button', { name: 'Try again' })).toBeFocused();

  // Nothing half-saved is left on the shelf.
  await page.keyboard.press('Escape');
  await expect(page.locator('.lib-grid li')).toHaveCount(2);

  await page.locator('input[type=file]').first().setInputFiles(heavy('Newcomer', 20));
  await dialog.getByRole('button', { name: 'Delete Large' }).click();
  await page.getByRole('button', { name: 'Delete book' }).click();
  await expect.poll(offered).toEqual(['Delete Small']);
  await devtools.send('Storage.overrideQuotaForOrigin', { origin });
  await dialog.getByRole('button', { name: 'Try again' }).click();
  await page.waitForURL(/\/read\//);
  await page.goto('/library?view=books');
  await expect(page.locator('.lib-grid h3')).toHaveText(['Newcomer', 'Small']);
});
