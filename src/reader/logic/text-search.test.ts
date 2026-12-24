import { describe, expect, it } from 'vitest';
import { findAll, findInText, locate, searchable } from './text-search';

describe('findAll', () => {
  it('ignores case and accents and reports where in the original', () => {
    const text = 'Café society. CAFE noir.';
    expect(findAll(text, 'cafe').map(([a, b]) => text.slice(a, b))).toEqual(['Café', 'CAFE']);
  });
  it('sees through line breaks and hyphenation', () => {
    const text = 'the rec-\nognition of\nspeech';
    expect(findAll(text, 'recognition of speech').map(([a, b]) => text.slice(a, b))).toEqual(['rec-\nognition of\nspeech']);
  });
  it('doesn’t slow down more and more in long chapters', () => {
    const text = 'the whale went down to the sea '.repeat(30_000); // about 900,000 letters
    const began = performance.now();
    expect(findAll(text, 'zebra')).toEqual([]);
    expect(performance.now() - began).toBeLessThan(1500);
  });
  it('finds nothing for an empty search', () => expect(findAll('abc', '  ')).toEqual([]));
});

describe('findInText', () => {
  it('gives a little context either side, cut at words', () => {
    const [hit] = findInText(`${'before '.repeat(20)}whale ${'after '.repeat(20)}`, 'whale');
    expect(hit.match).toBe('whale');
    expect(hit.before.length).toBeLessThan(60);
    expect(hit.before).toMatch(/^before/);
    expect(hit.after).toMatch(/after$/);
  });
});

describe('locate', () => {
  const text = 'It began. The water went out before anyone was awake, and left the boats lying on their sides like sleeping dogs. Nobody spoke.';
  const place = (passage: string) => {
    const at = locate(searchable(text), passage);
    return at && text.slice(...at);
  };
  it('finds a passage however its quotes and lines are written', () => expect(place('The water  went out\nBefore anyone')).toBe('The water went out before anyone'));
  it('and one with a word that differs in the middle', () => {
    expect(place('The water went out before anyone was awake, and left the yachts lying on their sides like sleeping dogs.')).toMatch(/^The water.*dogs\.$/);
  });
  it('but doesn’t guess', () => {
    expect(place('The water went in')).toBeNull();
    expect(place('A different book altogether, which says nothing about boats or dogs, and goes on for some time after that.')).toBeNull();
  });
});
