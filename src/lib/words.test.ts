import { describe, expect, it } from 'vitest';
import { countWords, WordMeter } from './words';

const min = 60_000;

describe('counting words', () => {
  it('counts words, not punctuation', () => {
    expect(countWords('“Well!” thought Alice — it’s 3 o’clock.')).toBe(6);
    expect(countWords('a well-worn path')).toBe(3);
    expect(countWords(' … — * * * ')).toBe(0);
  });
  it('sees through soft hyphens and accents', () => {
    expect(countWords('extra\u00adordinary cafe\u0301')).toBe(2);
  });
  it('counts words in writing that doesn’t put spaces between them', () => {
    const n = countWords('吾輩は猫である。名前はまだ無い。');
    expect(n).toBeGreaterThan(5);
    expect(n).toBeLessThan(14);
  });
});

describe('WordMeter', () => {
  const reading = (total: number | null = 100_000) => {
    const meter = new WordMeter(0);
    meter.moved(0.1, 0);
    return { meter, take: () => meter.take(total) };
  };

  it('counts what was read between one place and the next', () => {
    const { meter, take } = reading();
    meter.moved(0.103, 1 * min);
    meter.moved(0.106, 2 * min);
    expect(take()).toBeCloseTo(600);
    expect(take()).toBe(0);
  });
  it('doesn’t count opening a book in the middle', () => {
    expect(reading().take()).toBe(0);
  });
  it('doesn’t count pages that were only flicked past', () => {
    const { meter, take } = reading();
    for (let i = 1; i <= 50; i++) meter.moved(0.1 + i * 0.003, i * 200);
    // Ten seconds, so no more than anyone could read in that time.
    expect(take()).toBeLessThan(150);
  });
  it('counts a slow page and then a scroll in many small steps', () => {
    const { meter, take } = reading();
    for (let i = 1; i <= 10; i++) meter.moved(0.1 + i * 0.0003, 1 * min + i * 16);
    expect(take()).toBeCloseTo(300);
  });
  it('doesn’t count a jump, and carries on from where it landed', () => {
    const { meter, take } = reading();
    meter.jump();
    meter.moved(0.5, 1 * min);
    expect(take()).toBe(0);
    meter.moved(0.503, 2 * min);
    expect(take()).toBeCloseTo(300);
  });
  it('doesn’t count a page twice when someone looks back', () => {
    const { meter, take } = reading();
    meter.moved(0.103, 1 * min);
    meter.moved(0.1, 2 * min);
    meter.moved(0.103, 3 * min);
    expect(take()).toBeCloseTo(300);
  });
  it('doesn’t save up hours for one huge step', () => {
    const { meter, take } = reading();
    meter.moved(0.9, 600 * min);
    expect(take()).toBeLessThanOrEqual(1500);
  });
  it('ignores a place that isn’t anywhere yet', () => {
    const { meter, take } = reading();
    meter.moved(NaN, 1000);
    meter.moved(0.103, 1 * min);
    expect(take()).toBeCloseTo(300);
  });
  it('holds on to what was read until it knows how long the book is', () => {
    const { meter } = reading();
    meter.moved(0.103, 1 * min);
    expect(meter.take(null)).toBe(0);
    expect(meter.take(100_000)).toBeCloseTo(300);
  });
});
