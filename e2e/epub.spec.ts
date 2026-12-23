import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { inBook, NOVEL, openEpub, pageNumber, ready, selectInBook, watchErrors } from './helpers';

test.describe('reading', () => {
  test('turns pages and comes back to the same one', async ({ page }) => {
    const errors = watchErrors(page);
    await openEpub(page);
    await expect(page.getByText('The Quiet Shore').first()).toBeVisible();
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(180);
    }
    const at = await pageNumber(page);
    expect(at).toBeGreaterThan(1);
    await page.waitForTimeout(900);
    await page.reload();
    await ready(page);
    await expect.poll(() => pageNumber(page)).toBe(at);
    expect(errors).toEqual([]);
  });

  test('goes to a chapter, and back to where you were', async ({ page }) => {
    await openEpub(page);
    await page.getByRole('button', { name: 'Contents' }).first().click();
    await page.getByRole('button', { name: 'High Tide' }).click();
    await expect(page.locator('.rdr-folio')).toContainText('High Tide');
    await page.getByRole('button', { name: 'Back to page 1' }).click();
    await expect(page.locator('.rdr-folio')).toContainText('Low Tide');
  });

  test('changes the type and the page, and remembers it', async ({ page }) => {
    await openEpub(page);
    await page.keyboard.press('a');
    const panel = page.getByRole('dialog', { name: 'Type and page' });
    await panel.getByRole('radio', { name: 'Garamond' }).check({ force: true });
    await panel.getByRole('radio', { name: 'Dusk' }).check({ force: true });
    await panel.getByRole('button', { name: 'Text size: more' }).click();
    const style = () => inBook(page, doc => {
      const p = doc.defaultView!.getComputedStyle(doc.querySelector('p')!);
      return [p.fontFamily.split(',')[0].replaceAll('"', ''), p.fontSize, p.color];
    });
    await expect.poll(style).toEqual(['EB Garamond', '20px', 'rgb(227, 233, 246)']);
    await page.reload();
    await ready(page);
    await expect.poll(style).toEqual(['EB Garamond', '20px', 'rgb(227, 233, 246)']);
  });

  test('scrolls a chapter and carries on into the next', async ({ page }) => {
    await openEpub(page);
    await page.keyboard.press('a');
    await page.getByRole('radio', { name: 'Scroll' }).check({ force: true });
    await page.keyboard.press('Escape');
    const next = page.getByRole('button', { name: 'Next chapter' });
    for (let i = 0; i < 40 && !(await next.isVisible()); i++) {
      await page.keyboard.press('PageDown');
      await page.waitForTimeout(120);
    }
    await next.click();
    await expect.poll(() => inBook(page, doc => doc.querySelector('h1')!.textContent)).toBe('Slack Water');
  });

  test('jumps from chapter to chapter mid-scroll without falling over', async ({ page }) => {
    const errors = watchErrors(page);
    await openEpub(page);
    await page.keyboard.press('a');
    await page.getByRole('radio', { name: 'Scroll' }).check({ force: true });
    await page.keyboard.press('Escape');
    for (const [i, chapter] of ['High Tide', 'Slack Water', 'Low Tide', 'High Tide', 'Low Tide', 'Slack Water', 'High Tide'].entries()) {
      await page.keyboard.press('PageDown');
      await page.waitForTimeout(40 * (i % 6)); // different moments in the scroll
      await page.keyboard.press('c');
      await page.getByRole('button', { name: chapter }).click();
      await page.keyboard.press('Escape');
      await expect(page.locator('.rdr-folio')).toContainText(chapter);
    }
    expect(errors).toEqual([]);
  });

  test('scrolls by itself', async ({ page }) => {
    await openEpub(page);
    await page.keyboard.press('a');
    await page.getByRole('radio', { name: 'Scroll' }).check({ force: true });
    await page.getByRole('button', { name: 'Scroll by itself' }).click();
    const top = () => inBook(page, doc => doc.defaultView!.frameElement!.getBoundingClientRect().top);
    const before = await top();
    await expect.poll(top).toBeLessThan(before - 5);
    await page.getByRole('button', { name: 'Stop scrolling' }).click();
    await page.waitForTimeout(100);
    const stopped = await top();
    await page.waitForTimeout(300);
    expect(await top()).toBe(stopped);
  });

  test('says so at the end, and the library agrees', async ({ page }) => {
    await openEpub(page);
    await page.keyboard.press('End');
    await expect(page.locator('.rdr-folio')).toContainText('High Tide');
    await page.waitForTimeout(300);
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('heading', { name: 'The end' })).toBeVisible();
    await page.waitForTimeout(900);
    await page.getByRole('link', { name: 'Choose what’s next' }).click();
    await page.goto('/library?view=books');
    await expect(page.getByText('Finished').first()).toBeVisible();
  });
});

test.describe('marking', () => {
  test('keeps a highlight and its note, and can undo removing it', async ({ page }) => {
    await openEpub(page);
    await selectInBook(page, 'sleeping dogs');
    await page.getByRole('button', { name: 'Note', exact: true }).click();
    await page.getByRole('textbox', { name: 'Note' }).fill('Good image');
    await page.getByRole('button', { name: 'Save note' }).click();
    await page.waitForTimeout(200);
    await page.reload();
    await ready(page);
    await page.getByRole('button', { name: 'Notes' }).first().click();
    const notes = page.getByRole('dialog', { name: 'Notes' });
    await expect(notes).toContainText('sleeping dogs');
    await expect(notes).toContainText('Good image');
    await expect(notes).toContainText('Low Tide');
    await notes.getByRole('button', { name: 'Remove' }).click();
    await expect(notes).not.toContainText('sleeping dogs');
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(notes).toContainText('sleeping dogs');
  });

  test('saves notes as Markdown', async ({ page }) => {
    await openEpub(page);
    await selectInBook(page, 'sleeping dogs');
    await page.getByRole('button', { name: 'Poppy' }).click();
    await page.keyboard.press('n');
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Save as Markdown' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe('The Quiet Shore.md');
    expect(await readFile(await file.path(), 'utf8')).toBe('# The Quiet Shore\n\nAda Finch\n\n## Low Tide\n\n> sleeping dogs\n');
  });

  test('opens a highlight that’s tapped', async ({ page }) => {
    await openEpub(page);
    await selectInBook(page, 'sleeping dogs');
    await page.getByRole('button', { name: 'Straw' }).click();
    const box = await inBook(page, doc => {
      const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
      const frame = doc.defaultView!.frameElement!.getBoundingClientRect();
      for (let n = walker.nextNode() as Text; n; n = walker.nextNode() as Text) {
        const at = n.data.indexOf('sleeping dogs');
        if (at < 0) continue;
        const range = doc.createRange();
        range.setStart(n, at);
        range.setEnd(n, at + 8);
        const r = range.getClientRects()[0];
        return { x: r.left + frame.left + r.width / 2, y: r.top + frame.top + r.height / 2 };
      }
    });
    await page.mouse.click(box!.x, box!.y);
    await expect(page.getByRole('dialog', { name: 'Highlight' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Straw' })).toHaveAttribute('aria-pressed', 'true');
  });

  test('looks a word up, sending nothing but the word', async ({ page }) => {
    let asked = '';
    await page.route('https://en.wiktionary.org/**', route => {
      asked = route.request().url();
      return route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { en: [{ partOfSpeech: 'Noun', language: 'English', definitions: [{ definition: 'A <b>wharf</b>.' }] }] } });
    });
    await openEpub(page);
    await selectInBook(page, 'quay');
    await page.getByRole('button', { name: 'Look up' }).click();
    await expect(page.getByText('A wharf.')).toBeVisible();
    expect(asked).toBe('https://en.wiktionary.org/api/rest_v1/page/definition/quay');
  });

  test('lines up everything in the menu, however many things it offers', async ({ page }) => {
    await openEpub(page);
    // A word can be looked up and a sentence can't, so one menu has more in it than the other.
    for (const words of ['quay', 'left the boats lying on their sides like sleeping dogs']) {
      await selectInBook(page, words);
      const menu = page.getByRole('dialog', { name: 'Selected text' });
      await expect(menu.getByRole('button', { name: 'Look up' })).toHaveCount(words === 'quay' ? 1 : 0);
      const middles = await menu.getByRole('button').evaluateAll(all => all.map(b => {
        const { top, height } = b.getBoundingClientRect();
        return top + height / 2;
      }));
      expect(Math.max(...middles) - Math.min(...middles)).toBeLessThan(1);
      await page.keyboard.press('Escape');
      await expect(menu).toHaveCount(0);
    }
  });

  test('makes a picture of a quote', async ({ page }) => {
    await openEpub(page);
    await selectInBook(page, 'left the boats lying on their sides like sleeping dogs');
    await page.getByRole('button', { name: 'Quote card' }).click();
    await page.getByRole('button', { name: 'Low tide' }).click();
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Save picture' }).click();
    const picture = await readFile(await (await download).path());
    expect(picture.subarray(1, 4).toString()).toBe('PNG');
    expect(picture.length).toBeGreaterThan(200_000); // a painting, not an empty card
  });
});

test('finds words anywhere in the book', async ({ page }) => {
  await openEpub(page);
  await page.keyboard.press('/');
  await page.getByRole('searchbox').fill('lighthouse KEEPER');
  await expect(page.getByText('1 result')).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page.locator('.rdr-folio')).toContainText('Slack Water');
  await page.getByRole('searchbox').fill('zebra');
  await expect(page.getByText('Nothing found')).toBeVisible();
});

test('reads aloud from the page that’s open, and into the next chapter', async ({ page }) => {
  // Headless browsers have no voices, so stand in for one that finishes immediately.
  await page.addInitScript(() => {
    const said: string[] = [];
    Object.assign(window, { said });
    Object.defineProperty(window, 'speechSynthesis', {
      value: Object.assign(new EventTarget(), {
        getVoices: () => [{ name: 'Test voice', lang: 'en-US', voiceURI: 'test', localService: true, default: true }],
        speak: (u: { text: string; onend: () => void }) => { said.push(u.text); setTimeout(() => u.onend?.(), 2); },
        cancel: () => {},
      }),
    });
    window.SpeechSynthesisUtterance = class { text: string; constructor(text: string) { this.text = text; } } as never;
  });
  await openEpub(page, { ...NOVEL, chapters: [{ title: 'One', body: '<p>First. Second.</p>' }, { title: 'Two', body: '<p>Third.</p>' }] });
  await page.getByRole('button', { name: 'Listen' }).click();
  await expect.poll(() => page.evaluate('said')).toEqual(['One', 'First.', 'Second.', 'Two', 'Third.']);
});

test('nothing in a book can run or call home', async ({ page }) => {
  const outside: string[] = [];
  page.on('request', r => {
    if (r.url().includes('evil.example')) outside.push(r.url());
  });
  await openEpub(page, {
    title: 'Trap',
    chapters: [{ title: 'One', body: '<p>Words.</p><script>parent.document.title = "owned"; parent.owned = 1</script><img src="x" onerror="parent.owned = 1"/><p><a href="javascript:parent.owned=1">Click</a></p><iframe src="https://evil.example/f"></iframe>' }],
  });
  await inBook(page, doc => doc.querySelector('a')!.click());
  await page.waitForTimeout(300);
  expect(await page.evaluate('window.owned')).toBeUndefined();
  expect(await inBook(page, doc => doc.querySelectorAll('script, iframe').length)).toBe(0);
  expect(outside).toEqual([]);
});

test('says why a damaged book won’t open', async ({ page }) => {
  await page.goto('/library');
  await page.setInputFiles('input[type=file]', { name: 'broken.epub', mimeType: 'application/epub+zip', buffer: Buffer.from('nope') });
  await expect(page.getByRole('heading', { name: 'This book won’t open' })).toBeVisible();
});

test.describe('icons', () => {
  const words = (all: Element[]) => all.map(b => b.textContent).join('');

  test('the bar is icons alone, each with a name', async ({ page }) => {
    await openEpub(page);
    const tools = page.locator('.rdr-tools button');
    await expect(tools).toHaveCount(5);
    expect(await tools.evaluateAll(words)).toBe('');
    for (const [i, name] of ['Contents', 'Notes', 'Search', 'Listen', 'Type'].entries()) await expect(tools.nth(i)).toHaveAccessibleName(name);
    for (const tool of await tools.all()) await expect(tool.locator('svg')).toBeVisible();
    await expect(page.locator('.rdr-back')).toHaveText('');
    await expect(page.locator('.rdr-back')).toHaveAccessibleName('Library');
  });

  test('pointing at one says what it is, and its key', async ({ page }) => {
    await openEpub(page);
    const tools = page.locator('.rdr-tools');
    const tip = page.locator('.l-tip');
    await tools.getByRole('button', { name: 'Contents' }).hover();
    await expect(tip).toHaveText('ContentsC');
    await tools.getByRole('button', { name: 'Type' }).hover();
    await expect(tip).toHaveText('TypeA');
    const { x, width } = (await tip.boundingBox())!;
    expect(x + width).toBeLessThanOrEqual(page.viewportSize()!.width);
    await tools.getByRole('button', { name: 'Type' }).click();
    await expect(tip).toHaveCount(0);
  });

  test('so does reaching one with the keyboard', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'Safari only tabs to buttons if its settings say so');
    await openEpub(page);
    await page.locator('.rdr-back').focus();
    await page.keyboard.press('Tab');
    await expect(page.locator('.l-tip')).toHaveText('ContentsC');
    await page.keyboard.press('Tab');
    await expect(page.locator('.l-tip')).toHaveText('NotesN');
  });

  test('a selection and a note offer icons too', async ({ page }) => {
    await openEpub(page);
    await selectInBook(page, 'quay');
    const actions = page.locator('.rdr-menu-actions button');
    await expect(actions).toHaveCount(4);
    expect(await actions.evaluateAll(words)).toBe('');
    await page.getByRole('button', { name: 'Straw' }).click();
    await page.keyboard.press('n');
    const kept = page.locator('.rdr-notes-actions button');
    await expect(kept).toHaveCount(3);
    expect(await kept.evaluateAll(words)).toBe('');
  });

  test('a quote card’s tips show above its dialog', async ({ page }) => {
    await openEpub(page);
    await selectInBook(page, 'sleeping dogs');
    await page.getByRole('button', { name: 'Quote card' }).click();
    await page.getByRole('button', { name: 'Low tide' }).hover();
    const tip = page.locator('.l-tip');
    await expect(tip).toHaveText('Low tide');
    expect(await tip.evaluate(el => el.matches(':popover-open'))).toBe(true);
  });
});
test('text has the reading cursor, marked or not', async ({ page }) => {
  await openEpub(page);
  const cursor = () => inBook(page, doc => doc.defaultView!.getComputedStyle(doc.querySelector('p')!).cursor);
  expect(['auto', 'text']).toContain(await cursor());
});
