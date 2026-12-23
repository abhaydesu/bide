import type { ThemeChoice } from './themes';

export type Font = 'literata' | 'garamond' | 'newsreader' | 'hyperlegible' | 'book';
type Spacing = 'close' | 'normal' | 'open';
type Width = 'narrow' | 'normal' | 'wide';
export type Layout = 'double' | 'single' | 'scroll';

export interface ReaderSettings {
  font: Font;
  /** Pixels. */
  size: number;
  spacing: Spacing;
  width: Width;
  justify: boolean;
  layout: Layout;
  theme: ThemeChoice;
  /** For PDFs, whose type can't be changed. 1 fits the page to the window. */
  zoom: number;
  /** Reading aloud: speed, and the voice's identifier ("" lets the browser choose). */
  rate: number;
  voice: string;
  /** Scrolling by itself, in lines a minute. */
  scrollSpeed: number;
}

export const FONTS: { id: Font; name: string; stack: string; note: string }[] = [
  { id: 'literata', name: 'Literata', stack: "'Literata', Georgia, serif", note: 'Made for long books' },
  { id: 'garamond', name: 'Garamond', stack: "'EB Garamond', Garamond, serif", note: 'Light and old-fashioned' },
  { id: 'newsreader', name: 'Newsreader', stack: "'Newsreader', Georgia, serif", note: 'Crisp, like a paper' },
  { id: 'hyperlegible', name: 'Hyperlegible', stack: "'Atkinson Hyperlegible Next', system-ui, sans-serif", note: 'Clearest letter shapes' },
  { id: 'book', name: 'Book’s own', stack: 'inherit', note: 'What the publisher chose' },
];

export const SIZES = { min: 13, max: 34 };
export const ZOOM = { min: 0.5, max: 3 };
const RATES = { min: 0.6, max: 2 };
export const SCROLL_SPEEDS = { min: 4, max: 60 };
const THEME_CHOICES: ThemeChoice[] = ['auto', 'paper', 'straw', 'haze', 'rose', 'dusk', 'night', 'custom'];

export const DEFAULTS: ReaderSettings = {
  font: 'literata',
  size: 19,
  spacing: 'normal',
  width: 'normal',
  justify: true,
  layout: 'double',
  theme: 'auto',
  zoom: 1,
  rate: 1,
  voice: '',
  scrollSpeed: 14,
};

/** Lines on a phone hold so few words that evening them out leaves holes. */
const defaults = (): ReaderSettings => (innerWidth < 700 ? { ...DEFAULTS, size: 18, justify: false } : DEFAULTS);

const KEY = 'bide-reader-settings';

/** What the reader before this one stored, one key at a time. */
function oldSettings(): Record<string, unknown> {
  const old: Record<string, unknown> = {};
  const font = localStorage.getItem('bide-font-family');
  if (font) old.font = font === 'sans' ? 'hyperlegible' : 'literata';
  const size = parseInt(localStorage.getItem('bide-font-size') ?? '', 10);
  if (size) old.size = size;
  if (localStorage.getItem('bide-epub-viewmode') === 'scrolled-doc') old.layout = 'scroll';
  const theme = localStorage.getItem('bide-theme');
  if (theme) old.theme = { ink: 'night', sepia: 'straw' }[theme] ?? theme;
  return old;
}

export function loadSettings(): ReaderSettings {
  let stored: Record<string, unknown> = {};
  try {
    const saved = localStorage.getItem(KEY);
    stored = (saved ? JSON.parse(saved) : oldSettings()) ?? {};
  } catch {
    // Unreadable, or storage is blocked. The defaults will do.
  }
  const standard = defaults();
  const oneOf = <T,>(value: unknown, options: readonly T[], otherwise: T) => (options.includes(value as T) ? (value as T) : otherwise);
  const within = (value: unknown, { min, max }: { min: number; max: number }, otherwise: number) =>
    typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : otherwise;
  return {
    font: oneOf(stored.font, FONTS.map(f => f.id), standard.font),
    size: within(stored.size, SIZES, standard.size),
    spacing: oneOf(stored.spacing, ['close', 'normal', 'open'], standard.spacing),
    width: oneOf(stored.width, ['narrow', 'normal', 'wide'], standard.width),
    justify: typeof stored.justify === 'boolean' ? stored.justify : standard.justify,
    layout: oneOf(stored.layout, ['double', 'single', 'scroll'], standard.layout),
    theme: oneOf(stored.theme, THEME_CHOICES, standard.theme),
    zoom: within(stored.zoom, ZOOM, standard.zoom),
    rate: within(stored.rate, RATES, standard.rate),
    voice: typeof stored.voice === 'string' ? stored.voice : standard.voice,
    scrollSpeed: within(stored.scrollSpeed, SCROLL_SPEEDS, standard.scrollSpeed),
  };
}

export function saveSettings(settings: ReaderSettings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Storage is blocked or full. The choice still holds until the page closes.
  }
}
