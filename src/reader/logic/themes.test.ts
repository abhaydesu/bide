import { describe, expect, it } from 'vitest';
import { contrast, customTheme, pageTheme, THEMES } from './themes';

describe('page colors', () => {
  it.each(THEMES.map(t => [t.name, t] as const))('%s is easy to read', (_, t) => {
    expect(contrast(t.text, t.page)).toBeGreaterThanOrEqual(7);
    expect(contrast(t.muted, t.page)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(t.link, t.page)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(t.text, t.surface)).toBeGreaterThanOrEqual(7);
    expect(contrast(t.muted, t.surface)).toBeGreaterThanOrEqual(4.5);
  });
  it('follow the app until someone picks one', () => {
    expect(pageTheme('auto', false).id).toBe('paper');
    expect(pageTheme('auto', true).id).toBe('night');
    expect(pageTheme('straw', true).id).toBe('straw');
  });
});

describe('a custom page', () => {
  it('works out the quieter colors from the two that were picked', () => {
    const t = customTheme({ bg: '#123024', text: '#e8f0e4' });
    expect(t.dark).toBe(true);
    expect(contrast(t.muted, t.page)).toBeGreaterThanOrEqual(4.5);
    expect(t.surface).not.toBe(t.page);
  });
  it('survives colors it can’t read', () => {
    expect(customTheme({ bg: 'nope', text: '' }).page).toMatch(/^#[0-9a-f]{6}$/);
  });
});
