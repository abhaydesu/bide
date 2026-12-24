import { afterEach, describe, expect, it, vi } from 'vitest';
import { CARD_STYLES, drawQuoteCard, fitQuote } from './quote-card';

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

describe('drawQuoteCard', () => {
  afterEach(() => vi.unstubAllGlobals());

  /** A canvas that only remembers which filter was on for everything drawn. */
  const fakeCanvas = (drawn: { op: string; filter: string }[]) => {
    const context: Record<string, unknown> = {
      filter: 'none',
      measureText: (text: string) => ({ width: text.length * 10 }),
      getImageData: (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4).fill(255) }),
    };
    for (const op of ['fill', 'stroke', 'fillRect', 'fillText', 'drawImage']) context[op] = () => drawn.push({ op, filter: context.filter as string });
    for (const op of ['save', 'restore', 'translate', 'rotate', 'scale', 'setTransform', 'clearRect', 'beginPath', 'closePath', 'moveTo', 'lineTo', 'ellipse']) context[op] = () => {};
    return { width: 0, height: 0, getContext: () => context } as unknown as HTMLCanvasElement;
  };

  // A filter is a whole extra pass for everything drawn under it. Hundreds of dabs that way froze the landing page.
  it('darkens a night card in a couple of passes, not once for every dab', async () => {
    const drawn: { op: string; filter: string }[] = [];
    vi.stubGlobal('document', { createElement: () => fakeCanvas(drawn), fonts: { load: async () => [] } });
    vi.stubGlobal('Image', class { src = ''; naturalWidth = 2000; naturalHeight = 1302; decode = async () => {}; });

    await drawQuoteCard(fakeCanvas(drawn), { text: 'Time is but the stream', title: 'Walden' }, CARD_STYLES.find(s => s.id === 'night')!);

    expect(drawn.filter(d => d.op === 'fill').length).toBeGreaterThan(100);
    const filtered = drawn.filter(d => d.filter !== 'none');
    expect(filtered.map(d => d.op)).toEqual(['drawImage', 'drawImage']);
  });
});
