import { describe, expect, it, vi } from 'vitest';
import { DEFAULTS, loadSettings, saveSettings } from './settings';

describe('reading settings', () => {
  it('start with sensible defaults', () => {
    expect(loadSettings()).toEqual(DEFAULTS);
  });
  it('start smaller and unjustified on a phone', () => {
    vi.stubGlobal('innerWidth', 390);
    expect(loadSettings()).toEqual({ ...DEFAULTS, size: 18, justify: false });
    vi.unstubAllGlobals();
  });
  it('are remembered', () => {
    saveSettings({ ...DEFAULTS, font: 'garamond', size: 24 });
    expect(loadSettings()).toMatchObject({ font: 'garamond', size: 24 });
  });
  it('carry over what someone chose in the old reader', () => {
    localStorage.setItem('bide-font-family', 'sans');
    localStorage.setItem('bide-font-size', '22');
    localStorage.setItem('bide-epub-viewmode', 'scrolled-doc');
    localStorage.setItem('bide-theme', 'sepia');
    expect(loadSettings()).toMatchObject({ font: 'hyperlegible', size: 22, layout: 'scroll', theme: 'straw' });
  });
  it('fall back one by one when something stored makes no sense', () => {
    localStorage.setItem('bide-reader-settings', JSON.stringify({ font: 'comic', size: 900, theme: 'dusk', justify: 'yes', rate: 0 }));
    expect(loadSettings()).toEqual({ ...DEFAULTS, size: 34, theme: 'dusk', rate: 0.6 });
    localStorage.setItem('bide-reader-settings', '{oops');
    expect(loadSettings()).toEqual(DEFAULTS);
  });
});
