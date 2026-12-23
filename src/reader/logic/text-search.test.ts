import { describe, expect, it } from 'vitest';
import { findAll, findInText } from './text-search';

describe('findAll', () => {
  it('ignores case and accents and reports where in the original', () => {
    const text = 'Café society. CAFE noir.';
    expect(findAll(text, 'cafe').map(([a, b]) => text.slice(a, b))).toEqual(['Café', 'CAFE']);
  });
  it('sees through line breaks and hyphenation', () => {
    const text = 'the rec-\nognition of\nspeech';
    expect(findAll(text, 'recognition of speech').map(([a, b]) => text.slice(a, b))).toEqual(['rec-\nognition of\nspeech']);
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
