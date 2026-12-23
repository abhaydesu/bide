import { describe, expect, it } from 'vitest';
import { fitQuote } from './quote-card';

/** Every letter half as wide as it is tall. */
const measure = (text: string, size: number) => text.length * size * 0.5;

describe('fitQuote', () => {
  const box = { width: 800, height: 600 };
  it('sets a short line large', () => {
    const { size, lines } = fitQuote('Time is but the stream', box, measure);
    expect(size).toBe(84);
    expect(lines.join(' ')).toBe('Time is but the stream');
  });
  it('makes longer passages smaller until they fit', () => {
    const { size, lines, lineHeight, cut } = fitQuote('word '.repeat(90).trim(), box, measure);
    expect(size).toBeLessThan(60);
    expect(lines.length * lineHeight).toBeLessThanOrEqual(600);
    expect(Math.max(...lines.map(l => measure(l, size)))).toBeLessThanOrEqual(800);
    expect(cut).toBe(false);
  });
  it('ends with … when even the smallest type won’t fit', () => {
    const { lines, cut, size } = fitQuote('word '.repeat(2000).trim(), box, measure);
    expect(cut).toBe(true);
    expect(size).toBe(30);
    expect(lines.at(-1)).toMatch(/\S…$/);
  });
  it('doesn’t leave one word alone on the last line', () => {
    const { lines } = fitQuote('aaaa bbbb cccc dddd eeee ffff gggg', { width: 800, height: 600 }, measure);
    expect(lines.at(-1)!.split(' ').length).toBeGreaterThan(1);
  });
});
