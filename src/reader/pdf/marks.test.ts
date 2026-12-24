import { describe, expect, it } from 'vitest';
import { joinItems, toPlaces } from './marks';

const box = (left: number, top: number, width: number, height: number) => ({ left, top, width, height });

describe('toPlaces', () => {
  const pages = [{ page: 1, box: box(100, 0, 500, 1000) }, { page: 2, box: box(100, 1020, 500, 1000) }];
  it('stores boxes as fractions of the page, so zooming doesn’t move them', () => {
    expect(toPlaces([box(150, 100, 250, 20)], pages)).toEqual([{ page: 1, rects: [[0.1, 0.1, 0.5, 0.02]] }]);
  });
  it('joins pieces of the same line', () => {
    const [{ rects }] = toPlaces([box(150, 100, 50, 20), box(202, 101, 48, 19), box(150, 130, 50, 20)], pages);
    expect(rects).toHaveLength(2);
    expect(rects[0][2]).toBeCloseTo(0.2);
  });
  it('splits a selection that runs over two pages', () => {
    expect(toPlaces([box(150, 980, 50, 15), box(150, 1030, 50, 15)], pages).map(p => p.page)).toEqual([1, 2]);
  });
  it('takes the boxes a browser gives, whose sides can’t be copied by spreading', () => {
    class Rect {
      get left() { return 150; }
      get top() { return 100; }
      get width() { return 250; }
      get height() { return 20; }
    }
    expect(toPlaces([new Rect()], pages)).toEqual([{ page: 1, rects: [[0.1, 0.1, 0.5, 0.02]] }]);
  });
  it('ignores empty boxes and ones outside every page', () => {
    expect(toPlaces([box(150, 100, 0, 20), box(0, 5000, 10, 10)], pages)).toEqual([]);
  });
});

describe('joinItems', () => {
  it('puts line breaks where the PDF does', () => {
    expect(joinItems([{ str: 'One', hasEOL: true }, { str: 'two ', hasEOL: false }, { str: 'three', hasEOL: false }])).toBe('One\ntwo three');
  });
});
