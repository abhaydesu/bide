import { describe, expect, it, vi } from 'vitest';
import { languageCode, lookUp, wordFrom } from './dictionary';

const entry = (...definitions: string[]) => ({ en: [{ partOfSpeech: 'Noun', language: 'English', definitions: definitions.map(definition => ({ definition })) }] });
const server = (pages: Record<string, unknown>) =>
  vi.fn(async (url: string) => {
    const word = decodeURIComponent(url.split('/').pop()!);
    return new Response(JSON.stringify(pages[word] ?? {}), { status: word in pages ? 200 : 404 });
  });

describe('wordFrom', () => {
  it.each([['“boats,”', 'boats'], ['  Ishmael’s ', 'Ishmael'], ['well-known', 'well-known'], ['ice cream', 'ice cream']])('%s', (a, b) => expect(wordFrom(a)).toBe(b));
  it.each(['', '...', 'a whole sentence that nobody would look up here'])('turns down “%s”', t => expect(wordFrom(t)).toBeNull());
});

describe('lookUp', () => {
  it('gives plain-text meanings', async () => {
    const get = server({ tide: entry('The <a href="/wiki/x">rise</a> &amp; fall of the sea.', '', '<style>x</style>A stream.') });
    expect(await lookUp('tide', 'en', get)).toEqual({ word: 'tide', language: 'English', parts: [{ part: 'Noun', meanings: ['The rise & fall of the sea.', 'A stream.'] }] });
  });
  it('tries lowercase for a word that starts a sentence', async () => {
    expect((await lookUp('Tide', 'en', server({ tide: entry('The sea.') })))?.word).toBe('tide');
  });
  it('goes from an inflected form to the word itself', async () => {
    const found = await lookUp('boats', 'en', server({ boats: entry('plural of <a>boat</a>'), boat: entry('A small ship.') }));
    expect(found).toMatchObject({ word: 'boat', parts: [{ meanings: ['A small ship.'] }] });
  });
  it('goes by the language of the book, then English', async () => {
    const pages = { chat: { ...entry('A talk.'), fr: [{ partOfSpeech: 'Noun', language: 'French', definitions: [{ definition: 'cat' }] }] }, tide: entry('The sea.') };
    expect(await lookUp('chat', 'fr', server(pages))).toMatchObject({ language: 'French', parts: [{ meanings: ['cat'] }] });
    expect(await lookUp('chat', 'en', server(pages))).toMatchObject({ language: 'English', parts: [{ meanings: ['A talk.'] }] });
    expect(await lookUp('tide', 'fr', server(pages))).toMatchObject({ language: 'English' });
    expect(['fr-CA', 'pt_BR', 'EN', undefined, ''].map(languageCode)).toEqual(['fr', 'pt', 'en', 'en', 'en']);
  });
  it('answers null when there’s no such word, and fails when offline', async () => {
    expect(await lookUp('xyzzyq', 'en', server({}))).toBeNull();
    await expect(lookUp('tide', 'en', vi.fn().mockRejectedValue(new TypeError('offline')))).rejects.toThrow();
  });
});
