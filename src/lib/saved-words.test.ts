import { describe, expect, it } from 'vitest';
import { mergeWords, toAnki, wordId } from './saved-words';
import type { SavedWord } from './storage';

const word = (text: string, more: Partial<SavedWord> = {}): SavedWord =>
  ({ id: wordId(text, 'en'), word: text, language: 'en', meaning: 'A wharf.', created_at: '2026-12-01T00:00:00.000Z', ...more });

it('counts the same word once, but not across languages', () => {
  expect(wordId('Quay', 'en')).toBe(wordId('quay', 'en'));
  expect(wordId('chat', 'fr')).not.toBe(wordId('chat', 'en'));
});

describe('toAnki', () => {
  const cards = (words: SavedWord[]) => toAnki(words).split('\n').filter(l => l && !l.startsWith('#')).map(l => l.split('\t'));
  it('puts the word and its sentence on the front, and what it means on the back', () => {
    const [[front, back]] = cards([word('quay', { sentence: 'Nobody on the quay said a word.', title: 'The Quiet Shore' })]);
    expect(front).toBe('<b>quay</b><br><br>Nobody on the <b>quay</b> said a word.');
    expect(back).toBe('A wharf.<br><br><i>The Quiet Shore</i>');
  });
  it('tells Anki how to read it', () => expect(toAnki([])).toMatch(/^#separator:tab\n#html:true\n/));
  it('keeps every card on one line, and code out of it', () => {
    const [[front, back], ...more] = cards([word('a<b', { sentence: 'One\ttab\nand a line', meaning: '1 & 2\n3' })]);
    expect(more).toEqual([]);
    expect(front).toBe('<b>a&lt;b</b><br><br>One tab and a line');
    expect(back).toBe('1 &amp; 2<br>3');
  });
});

it('merges two lists, minding what was removed since', () => {
  const [a, b] = [word('quay'), word('tide')];
  expect(mergeWords([a], [b, a]).map(w => w.word)).toEqual(['quay', 'tide']);
  expect(mergeWords([a], [b], { [`word:${b.id}`]: Date.now() })).toEqual([a]);
  const again = { ...b, created_at: new Date(Date.now() + 1000).toISOString() };
  expect(mergeWords([a], [again], { [`word:${b.id}`]: Date.now() })).toHaveLength(2);
});
