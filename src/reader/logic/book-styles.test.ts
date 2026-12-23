import { describe, expect, it } from 'vitest';
import { bookStyles, relativeSizes } from './book-styles';
import { DEFAULTS } from './settings';
import { pageTheme } from './themes';

const css = (over = {}, theme = pageTheme('paper', false)) => bookStyles({ ...DEFAULTS, ...over }, theme).join('\n');

describe('bookStyles', () => {
  it('sets the chosen type', () => {
    const out = css({ font: 'garamond', size: 21, spacing: 'open' });
    expect(out).toContain('EB Garamond');
    expect(out).toContain('font-size: 21px');
    expect(out).toContain('line-height: 1.85');
  });
  it('leaves the publisher’s typeface alone when asked', () => {
    expect(css({ font: 'book' })).not.toMatch(/font-family:[^;]*!important/);
  });
  it('hyphenates justified text only', () => {
    expect(css({ justify: true })).toMatch(/text-align: justify[^}]*hyphens: auto/s);
    expect(css({ justify: false })).toMatch(/text-align: start[^}]*hyphens: manual/s);
  });
  it('overrides a book’s own black text on a dark page', () => {
    expect(css({}, pageTheme('night', false))).toContain('color: inherit !important');
    expect(css({}, pageTheme('paper', false))).not.toContain('color: inherit !important');
  });
});

describe('relativeSizes', () => {
  it('turns fixed type sizes into ones that follow the reader’s size', () => {
    expect(relativeSizes('p{font-size:16px} h1{ font-size : 24pt; margin: 10px }')).toBe('p{font-size:1rem} h1{ font-size : 2rem; margin: 10px }');
  });
  it('leaves relative sizes alone', () => {
    expect(relativeSizes('p{font-size:1.2em}')).toBe('p{font-size:1.2em}');
  });
});
