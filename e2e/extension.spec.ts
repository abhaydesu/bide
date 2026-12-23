import { mkdtemp } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { chromium, expect, test } from '@playwright/test';
import { buildExtension } from '../extension/build.mjs';
import { makeEpub } from '../src/test/make-epub';

test('the extension opens a linked book in bide', async ({ baseURL }) => {
  // A book site that, like most, doesn't let other websites fetch from it.
  const site = createServer((request, response) => {
    if (request.url === '/waves') response.writeHead(200, { 'content-disposition': 'attachment; filename="waves.epub"' }).end(makeEpub({ title: 'The Waves', author: 'Virginia Woolf' }));
    else response.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><p>Please sign in</p>');
  });
  await new Promise<void>(ready => { site.listen(0, '127.0.0.1', ready); });
  const books = `http://127.0.0.1:${(site.address() as AddressInfo).port}`;

  const folder = await mkdtemp(`${tmpdir()}/bide-extension-`);
  await buildExtension(baseURL!, `${folder}/extension`, ['http://127.0.0.1/*']);
  const context = await chromium.launchPersistentContext(`${folder}/profile`, {
    channel: 'chromium',
    args: [`--disable-extensions-except=${folder}/extension`, `--load-extension=${folder}/extension`],
  });
  try {
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
    const open = async (path: string) => {
      const opened = context.waitForEvent('page');
      await worker.evaluate(url => (globalThis as unknown as { openInBide: (u: string) => void }).openInBide(url), books + path);
      return opened;
    };
    const page = await open('/waves');
    await expect(page.locator('.rdr[data-open]')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('.rdr-top')).toContainText('The Waves');
    await expect((await open('/sign-in')).getByRole('heading', { name: 'That didn’t open' })).toBeVisible();
  } finally {
    await context.close();
    site.close();
  }
});
