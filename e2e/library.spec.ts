import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { makeEpub } from '../src/test/make-epub';
import { inBook, NOVEL, openEpub, pageNumber, ready, selectInBook, watchErrors } from './helpers';

// So a plain file can be opened to clear storage from, without the app in the way.
test.use({ serviceWorkers: 'block' });

const file = (title: string, author: string) =>
  ({ name: `${title}.epub`, mimeType: 'application/epub+zip', buffer: Buffer.from(makeEpub({ ...NOVEL, title, author })) });
const shown = (page: Page) => page.locator('.lib-grid h3').allTextContents();

async function addThree(page: Page) {
  await page.goto('/library');
  await page.setInputFiles('input[type=file]', [file('The Waves', 'Virginia Woolf'), file('Emma', 'Jane Austen'), file('Zadig', 'Voltaire')]);
  await expect(page.locator('.lib-grid li')).toHaveCount(3);
}

test('finds, filters and sorts books, and keeps that in the address', async ({ page }) => {
  const errors = watchErrors(page);
  await addThree(page);
  await page.getByLabel('Sort by').selectOption('Author');
  await expect.poll(() => shown(page)).toEqual(['Emma', 'Zadig', 'The Waves']);
  await page.getByRole('searchbox', { name: 'Search books' }).fill('woolf');
  await expect.poll(() => shown(page)).toEqual(['The Waves']);
  await page.getByRole('searchbox', { name: 'Search books' }).fill('tolstoy');
  await expect(page.getByText('No books match “tolstoy”.')).toBeVisible();
  await page.getByRole('button', { name: 'Show all books' }).click();
  await page.getByRole('button', { name: 'Options for Emma' }).click();
  await page.getByRole('button', { name: 'Finished', exact: true }).click();
  await page.getByRole('button', { name: /^Finished 1/ }).click();
  await expect.poll(() => shown(page)).toEqual(['Emma']);
  await page.reload();
  await expect.poll(() => shown(page)).toEqual(['Emma']);
  expect(errors).toEqual([]);
});

test('home shows the current book, the others and the year', async ({ page }) => {
  await addThree(page);
  await page.goto('/library');
  await expect(page.locator('.lib-now h1')).toBeVisible();
  await expect(page.locator('.lib-others li')).toHaveCount(2);
  await page.getByRole('button', { name: 'Set a goal for the year' }).click();
  await page.getByLabel('Books this year').fill('20');
  await page.getByLabel('Finished so far').fill('4');
  await page.getByRole('button', { name: 'Save goal' }).click();
  await expect(page.getByText('4 of 20 books')).toBeVisible();
  await page.reload();
  await expect(page.getByText('4 of 20 books')).toBeVisible();
});

test('reading adds to the stats on home', async ({ page }) => {
  const errors = watchErrors(page);
  await openEpub(page);
  // The words in the book are counted a little after it opens.
  await page.waitForTimeout(3500);
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(900);
  }
  await page.getByRole('link', { name: 'Library' }).click();
  await expect(page.locator('.lib-figures')).toContainText('words today');
  await page.getByRole('button', { name: 'This year' }).click();
  await expect(page.getByRole('heading', { name: 'This year' })).toBeInViewport();
  const words = Number(await page.locator('.yr-figures li', { hasText: 'words' }).locator('strong').innerText());
  // Six seconds is time to read something, but not three whole pages.
  expect(words).toBeGreaterThan(20);
  expect(words).toBeLessThan(400);
  await expect(page.locator('.yr-more ol')).toContainText('The Quiet Shore');
  await page.locator('.lib-lately [data-tip^="Today"]').hover();
  await expect(page.locator('.l-tip')).toContainText('Today, 1 min');
  expect(errors).toEqual([]);
});

test('the library’s tabs fit beside everything else in the header', async ({ page }) => {
  await openEpub(page);
  await page.goto('/library');
  for (const width of [768, 820, 900, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    const [tabs, mark, tools] = await Promise.all(['.lib-tabs', '.l-mark', '.lib-tools'].map(async s => (await page.locator(s).boundingBox())!));
    expect(tabs.x).toBeGreaterThanOrEqual(mark.x + mark.width);
    expect(tabs.x + tabs.width).toBeLessThanOrEqual(tools.x + 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
});

test('home puts the year beside the current book and the others right below', async ({ page }) => {
  await addThree(page);
  for (const [width, height] of [[1440, 900], [1280, 720], [1100, 800]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/library');
    const [now, year, others] = await Promise.all(['.lib-now', '.lib-lately', '.lib-others .lib-cover'].map(async s => (await page.locator(s).first().boundingBox())!));
    expect(year.x).toBeGreaterThanOrEqual(now.x + now.width);
    expect(Math.abs(year.y - now.y)).toBeLessThan(40);
    expect(others.y).toBeGreaterThan(year.y + year.height);
    expect(others.y).toBeLessThan(height);
  }
});

test('a book’s menu on home stays on the screen', async ({ page }) => {
  await page.goto('/library');
  await page.setInputFiles('input[type=file]', ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'].map(t => file(t, 'Someone')));
  await expect(page.locator('.lib-grid li')).toHaveCount(9);
  for (const width of [1100, 820, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/library');
    for (const button of await page.locator('.lib-others .lib-menu-btn').all()) {
      await button.click();
      const { x, width: wide } = (await page.locator('.lib-menu-list').boundingBox())!;
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x + wide).toBeLessThanOrEqual(width);
      await page.keyboard.press('Escape');
    }
  }
});

test('narrows down the other books without leaving home', async ({ page }) => {
  await addThree(page);
  await page.getByRole('button', { name: 'Options for Emma' }).click();
  await page.getByRole('button', { name: 'Finished', exact: true }).click();
  await expect(page.locator('.lib-book', { hasText: 'Emma' }).locator('.lib-book-status')).toHaveText('Finished');
  await page.goto('/library');
  const others = page.locator('.lib-others');
  await others.getByRole('button', { name: /^Finished 1/ }).click();
  await expect(others.locator('h3')).toHaveText(['Emma']);
  await others.getByRole('button', { name: /^All/ }).click();
  await others.getByRole('searchbox').fill('emma');
  await expect(others.locator('h3')).toHaveText(['Emma']);
  await others.getByRole('searchbox').fill('tolstoy');
  await expect(others).toContainText('No other books match “tolstoy”.');
  await others.getByRole('button', { name: 'See all books' }).click();
  await expect(page.locator('.lib-grid li')).toHaveCount(3);
});

test('shows covers whole, whatever their shape', async ({ page }) => {
  await page.goto('/library');
  const covers: [string, [number, number]][] = [['Wide', [600, 780]], ['Tall', [400, 700]], ['Usual', [400, 600]]];
  await page.setInputFiles('input[type=file]', covers.map(([title, cover]) => ({
    name: `${title}.epub`, mimeType: 'application/epub+zip', buffer: Buffer.from(makeEpub({ ...NOVEL, title, cover })),
  })));
  await expect(page.locator('.lib-grid li')).toHaveCount(3);
  /** How far each cover on screen is from the shape it should be. */
  const stretch = (within: string) => page.locator(`${within} .lib-cover img`).evaluateAll(all => all.map(img => {
    const { width, height } = img.getBoundingClientRect();
    const { naturalWidth, naturalHeight } = img as HTMLImageElement;
    return Math.abs(width / height / (naturalWidth / naturalHeight) - 1);
  }));
  await expect.poll(async () => Math.max(...await stretch('.lib-grid'))).toBeLessThan(0.02);
  const feet = await page.locator('.lib-grid .lib-cover').evaluateAll(all => all.map(el => Math.round(el.getBoundingClientRect().bottom)));
  expect(new Set(feet).size).toBe(1);

  await page.goto('/library');
  await expect.poll(async () => Math.max(...await stretch('.lib-now'))).toBeLessThan(0.02);
});

test('gathers notes from every book, and opening one doesn’t lose your place', async ({ page }) => {
  await openEpub(page);
  await selectInBook(page, 'sleeping dogs');
  await page.getByRole('button', { name: 'Straw' }).click();
  await page.getByRole('button', { name: 'Contents' }).first().click();
  await page.getByRole('button', { name: 'High Tide' }).click();
  await expect(page.locator('.rdr-folio')).toContainText('High Tide');
  const place = await pageNumber(page);
  await page.waitForTimeout(900);

  await page.goto('/library?view=notes');
  await page.getByRole('searchbox').fill('dogs');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save as Markdown' }).click();
  expect(await readFile(await (await download).path(), 'utf8')).toContain('> sleeping dogs');

  await page.getByRole('link', { name: 'sleeping dogs' }).click();
  await ready(page);
  await expect(page.locator('.rdr-folio')).toContainText('Low Tide');
  await page.waitForTimeout(900);
  await page.getByRole('link', { name: 'Library' }).click();
  await page.getByRole('link', { name: 'Keep reading' }).click();
  await ready(page);
  await expect.poll(() => pageNumber(page)).toBe(place);
  await expect.poll(() => inBook(page, d => d.querySelector('h1')?.textContent)).toBe('High Tide');
});

test('a backup restores everything', async ({ page }) => {
  await openEpub(page);
  await selectInBook(page, 'sleeping dogs');
  await page.getByRole('button', { name: 'Straw' }).click();
  await page.waitForTimeout(900);
  await page.goto('/library');
  await page.getByRole('button', { name: 'Backup' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Back up everything' }).click();
  const backup = await readFile(await (await download).path());
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Options for The Quiet Shore' }).click();
  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('button', { name: 'Delete book' }).click();
  await expect(page.getByRole('heading', { name: 'Your shelf is empty' })).toBeVisible();

  await page.getByRole('button', { name: 'Sync or restore' }).click();
  await page.locator('dialog input[type=file]').setInputFiles({ name: 'backup.zip', mimeType: 'application/zip', buffer: backup });
  await expect(page.getByText('1 book added, 1 highlight restored.')).toBeVisible();
});

test('two computers sharing a folder end up with the same library', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chrome and Edge can open folders');
  // The browser's private file system stands in for a folder in iCloud Drive or Dropbox.
  await page.addInitScript(() => {
    window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('Shared', { create: true });
  });
  const connect = async () => {
    await page.getByRole('button', { name: /Backup/ }).first().click();
    await page.getByRole('button', { name: 'Keep a folder in sync' }).click();
    await expect(page.getByText('In sync with “Shared”')).toBeVisible();
    await expect(page.getByText(/Up to date/)).toBeVisible();
    await page.keyboard.press('Escape');
  };
  await openEpub(page);
  await selectInBook(page, 'sleeping dogs');
  await page.getByRole('button', { name: 'Straw' }).click();
  await page.waitForTimeout(900);
  await page.goto('/library');
  await connect();

  // Another computer: nothing in the browser, but the same folder.
  await page.goto('/icons/favicon-32.png');
  await page.evaluate(async () => {
    localStorage.clear();
    for (const { name } of await indexedDB.databases()) await new Promise(done => { indexedDB.deleteDatabase(name!).onsuccess = done; });
  });
  await page.goto('/library');
  await expect(page.getByRole('heading', { name: 'Your shelf is empty' })).toBeVisible();
  await page.getByRole('button', { name: 'Sync or restore' }).click();
  await page.getByRole('button', { name: 'Keep a folder in sync' }).click();
  await expect(page.getByText(/Up to date/)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.lib-now h1')).toHaveText('The Quiet Shore');
  await page.goto('/library?view=notes');
  await expect(page.getByText('sleeping dogs')).toBeVisible();
});

test('says where folder sync works, in browsers that can’t', async ({ page, browserName }) => {
  test.skip(browserName === 'chromium', 'Chrome can open folders');
  await page.goto('/library');
  await page.getByRole('button', { name: 'Sync or restore' }).click();
  await expect(page.getByText('In Chrome or Edge on a computer')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Keep a folder in sync' })).toHaveCount(0);
});

test('a library from when bide was called lexiq is still there', async ({ page }) => {
  await openEpub(page);
  await selectInBook(page, 'sleeping dogs');
  await page.getByRole('button', { name: 'Straw' }).click();
  await page.waitForTimeout(900);
  // Any page of the site will do, as long as the app isn't running on it.
  await page.goto('/icons/favicon-32.png');
  await page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>(done => { const open = indexedDB.open('localforage'); open.onsuccess = () => done(open.result); });
    const change = database.transaction('keyvaluepairs', 'readwrite');
    const saved = change.objectStore('keyvaluepairs');
    const walk = saved.openCursor();
    walk.onsuccess = () => {
      const at = walk.result;
      if (!at) return;
      if (String(at.key).startsWith('bide_')) {
        saved.put(at.value, String(at.key).replace('bide_', 'lexiq_'));
        at.delete();
      }
      at.continue();
    };
    await new Promise(done => { change.oncomplete = done; });
    database.close();
    localStorage.clear();
    localStorage.setItem('lexiq-app-theme', 'dark');
  });
  await page.goto('/library');
  await expect(page.locator('.lib-now h1')).toHaveText('The Quiet Shore');
  await expect(page.locator('html')).toHaveClass('dark');
  await page.goto('/library?view=notes');
  await expect(page.getByText('sleeping dogs')).toBeVisible();
});

test('a book added in one tab shows up in another', async ({ page, context }) => {
  await addThree(page);
  const other = await context.newPage();
  await other.goto('/library');
  await other.setInputFiles('input[type=file]', file('Middlemarch', 'George Eliot'));
  await ready(other);
  await page.bringToFront();
  await expect(page.locator('.lib-grid li')).toHaveCount(4);
});

test('thousands of notes only draw the ones near the screen', async ({ page }) => {
  await addThree(page);
  await page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>(done => { const open = indexedDB.open('localforage'); open.onsuccess = () => done(open.result); });
    const change = database.transaction('keyvaluepairs', 'readwrite');
    const saved = change.objectStore('keyvaluepairs');
    const list = saved.get('bide_library_metadata');
    list.onsuccess = () => {
      for (const { id } of list.result as { id: string }[]) {
        saved.put(Array.from({ length: 700 }, (_, i) => ({
          id: `${id}-${i}`, book_id: id, cfi_range: `epubcfi(/6/2!/4/${i * 2 + 2}/1:0)`, text: `Line ${i} of this book`, color: '#f6cf57', created_at: '2026-01-01T00:00:00.000Z',
        })), `bide_highlights_${id}`);
      }
    };
    await new Promise(done => { change.oncomplete = done; });
    database.close();
  });
  await page.goto('/library?view=notes');
  const notes = page.locator('.rdr-notes li');
  await expect(notes.first()).toBeVisible();
  const atFirst = await notes.count();
  expect(atFirst).toBeLessThan(200);
  await notes.last().scrollIntoViewIfNeeded();
  await expect.poll(() => notes.count()).toBeGreaterThan(atFirst);
  // One from the very end can still be found.
  await page.getByRole('searchbox').fill('line 699');
  await expect(notes).toHaveCount(3);
});
