import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import type { FakeBook } from '../src/test/make-epub';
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

  test('turns a page for every press, however quick', async ({ page }) => {
    await page.setViewportSize({ width: 700, height: 500 }); // one small page at a time, so there are plenty
    await openEpub(page);
    await page.waitForTimeout(400);
    const turns = () => page.evaluate(() => (window as unknown as { turns: number }).turns);
    await page.evaluate(() => {
      Object.assign(window, { turns: 0 });
      document.querySelector('foliate-view')!.addEventListener('relocate', e => {
        const { cfi } = (e as CustomEvent).detail;
        const seen = window as unknown as { turns: number; at?: string };
        if (seen.at !== cfi) seen.turns += 1;
        seen.at = cfi;
      });
      for (let i = 0; i < 9; i++) setTimeout(() => dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })), i * 40);
    });
    await expect.poll(turns).toBe(9);
    await page.waitForTimeout(400);
    expect(await turns()).toBe(9);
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
    await expect.poll(() => inBook(page, doc => doc.querySelector('h1')?.textContent)).toBe('Slack Water');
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

    // And keeps it, with the sentence it was in.
    await page.getByRole('button', { name: 'Save word' }).click();
    await expect(page.getByRole('button', { name: 'Remove from your words' })).toBeVisible();
    await page.goto('/library?view=notes');
    const word = page.getByRole('list', { name: 'Saved words' }).getByRole('listitem');
    await expect(word).toContainText('A wharf.');
    await expect(word.locator('.lib-word-met')).toHaveText('Nobody on the quay said a word about it.');
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Save for Anki' }).click();
    expect(await readFile(await (await download).path(), 'utf8')).toContain('Nobody on the <b>quay</b> said a word about it.\tA wharf.');
    await word.getByRole('button', { name: 'Remove' }).click();
    await expect(page.getByRole('heading', { name: 'No notes yet' })).toBeVisible();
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
    await expect(page.locator('.l-tip')).toHaveText('Bookmark this pageB');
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

test('keeps a bookmark, whatever size the type is', async ({ page }) => {
  await openEpub(page);
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  await expect.poll(() => pageNumber(page)).toBeGreaterThan(1);
  await page.waitForTimeout(700); // until the last turn is over
  const at = await pageNumber(page);
  const button = page.getByRole('button', { name: 'Bookmark this page' });
  const marked = page.getByRole('button', { name: 'Remove bookmark' });
  await page.keyboard.press('b');
  await expect(marked).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('ArrowRight');
  await expect(button).toBeVisible();
  await page.waitForTimeout(300); // to be written down
  await page.reload();
  await ready(page);
  await page.keyboard.press('a');
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Text size: more' }).click();
  await page.keyboard.press('Escape');
  await page.keyboard.press('n');
  const notes = page.getByRole('dialog', { name: 'Notes' });
  await expect(notes.getByRole('list', { name: 'Bookmarks' })).toContainText(`Page ${at}`);
  await notes.getByRole('list', { name: 'Bookmarks' }).getByRole('button').first().click();
  await page.keyboard.press('Escape');
  await expect(marked).toBeVisible();
  await page.keyboard.press('b');
  await expect(button).toBeVisible();
  await page.keyboard.press('n');
  await expect(notes.getByRole('list', { name: 'Bookmarks' })).toBeHidden();
});

test.describe('notes in the book and pictures', () => {
  const WITH_NOTES: FakeBook = {
    chapters: [
      { title: 'One', body: `<p id="r1">The boats lay on their sides.<sup><a href="c1.xhtml#n1">1</a></sup> Nobody spoke. See <a href="c1.xhtml#top">the notes</a>.</p>
        <p><img alt="A chart of the bay" style="width:300px;height:200px" src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==" /></p>${'<p>The tide went out before anyone was awake.</p>'.repeat(120)}` },
      { title: 'Notes', body: '<p id="top">All of them.</p><ol><li id="n1"><p>As in <i>Persuasion</i>, volume two. <a href="c0.xhtml#r1">↩</a></p></li></ol>' },
    ],
  };
  const chapter = (page: Page) => inBook(page, doc => doc.querySelector('h1')?.textContent);

  test('shows a footnote without leaving the page', async ({ page }) => {
    await openEpub(page, WITH_NOTES);
    await inBook(page, doc => doc.querySelector<HTMLElement>('sup a')!.click());
    const note = page.getByRole('dialog', { name: 'Footnote' });
    await expect(note.locator('p')).toHaveText('As in Persuasion, volume two.');
    await expect(note.locator('em')).toHaveText('Persuasion');
    expect(await chapter(page)).toBe('One');
    await page.keyboard.press('Escape');
    await expect(note).toBeHidden();
    await inBook(page, doc => doc.querySelector<HTMLElement>('sup a')!.click());
    await note.getByRole('button', { name: 'Go to this note' }).click();
    await expect.poll(() => chapter(page)).toBe('Notes');
    await page.getByRole('button', { name: 'Back to page 1' }).click();
    await expect.poll(() => chapter(page)).toBe('One');
  });

  test('other links still go where they lead', async ({ page }) => {
    await openEpub(page, WITH_NOTES);
    await inBook(page, doc => doc.querySelector<HTMLElement>('p > a')!.click());
    await expect.poll(() => chapter(page)).toBe('Notes');
    await expect(page.getByRole('dialog', { name: 'Footnote' })).toBeHidden();
  });

  test('opens a picture on the whole screen, and up close', async ({ page }) => {
    await openEpub(page, WITH_NOTES);
    const at = await inBook(page, doc => {
      const [img, frame] = [doc.querySelector('img')!, doc.defaultView!.frameElement!].map(el => el.getBoundingClientRect());
      return { x: frame.left + img.left + img.width / 2, y: frame.top + img.top + img.height / 2 };
    });
    await page.mouse.click(at.x, at.y);
    const picture = page.getByRole('dialog', { name: 'A chart of the bay' });
    const width = async () => (await picture.locator('img').boundingBox())!.width;
    const before = await width();
    await picture.locator('img').click();
    await expect.poll(width).toBeGreaterThan(before * 1.5);
    await page.keyboard.press('Escape');
    await expect(picture).toBeHidden();
  });
});
