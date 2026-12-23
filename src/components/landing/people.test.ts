import { describe, expect, it } from 'vitest';
import { coverCrop, drifted, locate, type Person } from './people';

const look = { top: '', bottom: '', hair: '', skin: '' };
const bird: Person = { pose: 'bird', u: 0.4, v: 0.2, size: 0.05, seconds: 40, look };

describe('a bird', () => {
  it('sets off from where the sky was tapped', () => {
    expect(locate(bird, 0)).toMatchObject({ u: 0.4, v: 0.2, flip: false });
  });

  it('flies the way it faces', () => {
    expect(locate(bird, 4).u).toBeGreaterThan(0.45);
    expect(locate({ ...bird, flip: true }, 4).u).toBeLessThan(0.35);
  });

  it('leaves on one side, comes back on the other, and never sinks into the sea', () => {
    let returned = false;
    for (let t = 0, last = 0.4; t < 120; t += 0.25) {
      const { u, v } = locate({ ...bird, v: 0.33 }, t);
      if (u < last) returned = true;
      last = u;
      expect(u).toBeGreaterThanOrEqual(-0.2);
      expect(u).toBeLessThanOrEqual(1.2);
      expect(v).toBeLessThan(0.35);
      expect(v).toBeGreaterThan(0);
    }
    expect(returned).toBe(true);
  });
});

describe('drifted', () => {
  const crop = coverCrop(2000, 1302, 1440, 576, [0.5, 0.86]);

  it('leaves the painting alone in the middle of the screen', () => {
    expect(drifted(crop, 0)).toEqual(crop);
  });

  it('moves a little either way, and never past the edge of the painting', () => {
    expect(drifted(crop, 1).y).not.toBe(drifted(crop, -1).y);
    for (const focus of [0, 0.5, 1]) {
      for (const by of [-1, -0.4, 0.7, 1]) {
        const c = drifted(coverCrop(2000, 1302, 1440, 576, [0.5, focus]), by);
        expect(c.y).toBeGreaterThanOrEqual(0);
        expect(c.y + c.h).toBeLessThanOrEqual(1);
        expect(Math.abs(c.y - coverCrop(2000, 1302, 1440, 576, [0.5, focus]).y)).toBeLessThan(0.08);
      }
    }
  });
});
