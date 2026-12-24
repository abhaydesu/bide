import { expect, test, type Page } from '@playwright/test';
import { FakeDropbox } from '../src/test/fake-dropbox';
import { inBook, openEpub, ready, selectInBook, watchErrors } from './helpers';

// So a plain file can be opened to clear storage from, and every request can be answered here.
test.use({ serviceWorkers: 'block' });

const CLIPPINGS = `\uFEFFThe Quiet Shore (Finch, Ada)\r
- Your Highlight on Location 12-13 | Added on Monday, April 3, 2023 10:11:12 PM\r
\r
A lighthouse keeper called Ingrid waved.\r
==========\r
A Book That Isn’t Here (Someone Else)\r
- Your Highlight on page 4 | Location 40-41 | Added on Monday, April 3, 2023 10:12:12 PM\r
\r
Only the words came along.\r
==========\r
`;
const kindle = { name: 'My Clippings.txt', mimeType: 'text/plain', buffer: Buffer.from(CLIPPINGS) };

const highlight = async (page: Page) => {
  await openEpub(page);
  await selectInBook(page, 'sleeping dogs');
  await page.getByRole('button', { name: 'Straw' }).click();
  await page.waitForTimeout(900);
};
const newDevice = async (page: Page) => {
  await page.goto('/icons/favicon-32.png');
  await page.evaluate(async () => {
    localStorage.clear();
    for (const { name } of await indexedDB.databases()) await new Promise(done => { indexedDB.deleteDatabase(name!).onsuccess = done; });
  });
};

test('Kindle highlights come in, and find their place once the book is here', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/library?view=notes');
  await expect(page.getByRole('heading', { name: 'Your shelf is empty' })).toBeVisible();
  // Dropped anywhere on the page, like a book.
  await page.evaluate(text => {
    const data = new DataTransfer();
    data.items.add(new File([text], 'My Clippings.txt', { type: 'text/plain' }));
    document.querySelector('.lib')!.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: data }));
  }, CLIPPINGS);
  await expect(page.getByText('Only the words came along.')).toBeVisible();
  await expect(page.locator('.lib-notes-book a')).toHaveCount(0);

  // A book that's only notes isn't on the shelf.
  await page.locator('.lib-tabs').getByRole('button', { name: 'Home' }).click();
  await expect(page.getByRole('heading', { name: 'Your shelf is empty' })).toBeVisible();

  await openEpub(page);
  await page.waitForTimeout(1500);
  await page.goto('/library?view=notes');
  await page.getByRole('link', { name: 'A lighthouse keeper called Ingrid waved.' }).click();
  await ready(page);
  await expect.poll(() => inBook(page, d => d.querySelector('h1')?.textContent)).toBe('Slack Water');
  await page.getByRole('button', { name: 'Notes' }).first().click();
  await expect(page.locator('.rdr-notes li')).toHaveCount(1);

  // Again, from the dialog. Nothing's added twice.
  await page.goto('/library?view=notes');
  await page.getByRole('button', { name: 'Notes in other apps' }).click();
  await page.getByLabel('My Clippings.txt').setInputFiles({ ...kindle, buffer: Buffer.from('just some text') });
  await expect(page.getByText('That isn’t a Kindle’s list')).toBeVisible();
  await page.getByLabel('My Clippings.txt').setInputFiles(kindle);
  await expect(page.getByText('All of these are already here.')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.lib-notes-book li')).toHaveCount(2);
  expect(errors).toEqual([]);
});

test('highlights go to Readwise, once', async ({ page }) => {
  const sent: unknown[] = [];
  await page.route('https://readwise.io/**', route => {
    const request = route.request();
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } });
    const good = request.headers().authorization === 'Token good';
    if (good && request.method() === 'POST') sent.push(...request.postDataJSON().highlights);
    return route.fulfill({ status: good ? 200 : 401, headers: { 'access-control-allow-origin': '*' }, json: [] });
  });
  await highlight(page);
  await page.goto('/library?view=notes');
  await page.getByRole('button', { name: 'Notes in other apps' }).click();
  await page.getByRole('button', { name: 'Send them to Readwise' }).click();
  await page.getByLabel('Token').fill('bad');
  await page.getByRole('button', { name: 'Connect', exact: true }).click();
  await expect(page.getByText('Readwise doesn’t know this token.')).toBeVisible();
  await page.getByLabel('Token').fill('good');
  await page.getByRole('button', { name: 'Connect', exact: true }).click();
  await expect(page.getByText('Up to date')).toBeVisible();
  expect(sent).toMatchObject([{ text: 'sleeping dogs', title: 'The Quiet Shore', author: 'Ada Finch' }]);

  await page.reload();
  await page.getByRole('button', { name: 'Notes in other apps' }).click();
  await expect(page.getByText('Up to date')).toBeVisible();
  expect(sent).toHaveLength(1);
  await page.getByRole('button', { name: 'Stop' }).click();
  await expect(page.getByRole('button', { name: 'Send them to Readwise' })).toBeVisible();
});

test('keeps a folder of Markdown, and doesn’t touch what people write in it', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chrome and Edge can open folders');
  await page.addInitScript(() => {
    window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('Vault', { create: true });
  });
  const inFolder = (write?: string) => page.evaluate(async more => {
    const file = await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Vault')).getFileHandle('The Quiet Shore.md');
    const text = await (await file.getFile()).text();
    if (more) {
      const writer = await file.createWritable();
      await writer.write(text + more);
      await writer.close();
    }
    return text;
  }, write);
  await highlight(page);
  await page.goto('/library?view=notes');
  await page.getByRole('button', { name: 'Notes in other apps' }).click();
  await page.getByRole('button', { name: 'Keep them in a folder' }).click();
  await expect(page.getByText('Kept in “Vault”')).toBeVisible();
  await expect(page.getByText('Up to date')).toBeVisible();
  expect(await inFolder('\nMy own thoughts.\n')).toContain('> sleeping dogs');

  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Add note' }).first().click();
  await page.locator('.rdr-notes textarea').fill('Like the ones at home');
  await page.keyboard.press('ControlOrMeta+Enter');
  await page.waitForTimeout(400);
  await page.reload();
  await expect.poll(() => inFolder()).toContain('Like the ones at home');
  expect(await inFolder()).toContain('My own thoughts.');
});

test('finds free books, and only asks when told to', async ({ page }) => {
  const asked: string[] = [];
  await page.route('https://www.gutenberg.org/**', route => {
    asked.push(new URL(route.request().url()).searchParams.get('query')!);
    return route.fulfill({
      headers: { 'access-control-allow-origin': '*', 'content-type': 'application/atom+xml' },
      body: '<feed xmlns="http://www.w3.org/2005/Atom"><entry><id>https://www.gutenberg.org/ebooks/1260.opds</id><title>Jane Eyre: An Autobiography</title><content type="text">Charlotte Brontë</content></entry></feed>',
    });
  });
  await openEpub(page);
  await page.goto('/library?view=books');
  await page.getByRole('searchbox', { name: 'Search books' }).fill('jane eyre');
  await expect(page.getByText('No books match “jane eyre”.')).toBeVisible();
  expect(asked).toEqual([]);
  await expect(page.getByRole('searchbox', { name: 'Search Project Gutenberg' })).toHaveValue('jane eyre');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Download Jane Eyre: An Autobiography by Charlotte Brontë' })).toHaveAttribute('href', 'https://www.gutenberg.org/ebooks/1260.epub3.images');
  expect(asked).toEqual(['jane eyre']);
});

test('two devices share a library through Dropbox', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Playwright can’t see the files Safari sends, so there’s nothing to answer with');
  test.skip(!process.env.VITE_DROPBOX_APP_KEY, 'Needs a build with an app key. Any key will do, as Dropbox is played by a stand-in.');
  const box = new FakeDropbox();
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, authorization, content-type, dropbox-api-arg' };
  await page.route(/https:\/\/(api|content)\.dropboxapi\.com\//, async route => {
    const request = route.request();
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const body = request.postDataBuffer();
    const binary = request.headers()['content-type'] === 'application/octet-stream';
    const answer = await box.fetch(request.url(), { headers: request.headers(), body: body && (binary ? new Blob([new Uint8Array(body)]) : body.toString()) });
    return route.fulfill({ status: answer.status, headers: { ...cors, ...Object.fromEntries(answer.headers) }, body: Buffer.from(await answer.arrayBuffer()) });
  });
  await page.route('https://www.dropbox.com/**', route => {
    const asked = new URL(route.request().url()).searchParams;
    return route.fulfill({ contentType: 'text/html', body: `<script>location.replace(${JSON.stringify(`${asked.get('redirect_uri')}?code=good-code&state=${asked.get('state')}`)})</script>` });
  });
  const connect = async () => {
    await page.getByRole('button', { name: /Backup|Sync or restore/ }).first().click();
    await page.getByRole('button', { name: 'Sync through Dropbox' }).click();
    await expect(page.getByText('In sync through Dropbox')).toBeVisible();
    await expect(page.getByText(/Up to date/)).toBeVisible();
    await expect(page).toHaveURL('/library');
    await page.keyboard.press('Escape');
  };
  await highlight(page);
  await page.goto('/library');
  await connect();
  await newDevice(page);
  await page.goto('/library');
  await connect();
  await expect(page.locator('.lib-now h1')).toHaveText('The Quiet Shore');
  await page.goto('/library?view=notes');
  await expect(page.getByText('sleeping dogs')).toBeVisible();
});
