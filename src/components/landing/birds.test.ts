import { describe, expect, it } from 'vitest';
import { drawBird } from './birds';

describe('a painted bird', () => {
  /** The color of every stroke, in the order they're laid down. */
  const strokes = (t: number, seed = 1) => {
    const colors: string[] = [];
    const canvas = new Proxy({} as Record<string, unknown>, {
      get: (self, key: string) => (key === 'stroke' ? () => { colors.push(String(self.strokeStyle)); } : self[key] ?? (() => {})),
      set: (self, key: string, value) => { self[key] = value; return true; },
    });
    drawBird(canvas as unknown as CanvasRenderingContext2D, { top: '#f3ead6', bottom: '#8a9bb5', hair: '#3a4763', skin: '' }, t, seed);
    return colors;
  };

  it('is made of many strokes in broken color', () => {
    expect(strokes(1).length).toBeGreaterThan(40);
    expect(new Set(strokes(1)).size).toBeGreaterThan(20);
  });

  it('keeps every stroke’s color as it moves, so it doesn’t flicker', () => {
    expect(strokes(1.4)).toEqual(strokes(1));
  });

  it('isn’t painted the same way twice', () => {
    expect(strokes(1, 2)).not.toEqual(strokes(1, 1));
  });
});
