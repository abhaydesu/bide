export type ThemeId = 'paper' | 'straw' | 'haze' | 'rose' | 'dusk' | 'night' | 'custom';
export type ThemeChoice = ThemeId | 'auto';

export interface PageTheme {
  id: ThemeId;
  name: string;
  dark: boolean;
  page: string;
  text: string;
  /** Page numbers, captions and other quiet text. */
  muted: string;
  link: string;
  /** Panels and menus above the page. */
  surface: string;
  /** Hovered and selected controls. */
  soft: string;
}

/** Colors for the page, taken from the paintings: paper, straw, sea haze, poppies, dusk and night. */
export const THEMES: PageTheme[] = [
  { id: 'paper', name: 'Paper', dark: false, page: '#fefefe', text: '#1b2440', muted: '#5a6684', link: '#2c55a8', surface: '#ffffff', soft: '#edf1fa' },
  { id: 'straw', name: 'Straw', dark: false, page: '#faf2dd', text: '#33291a', muted: '#716448', link: '#8a4b16', surface: '#fffaec', soft: '#f1e5c6' },
  { id: 'haze', name: 'Haze', dark: false, page: '#e4ecf7', text: '#1d2d5e', muted: '#4c5a85', link: '#2a4fa3', surface: '#f2f6fc', soft: '#d5e0f1' },
  { id: 'rose', name: 'Rose', dark: false, page: '#f8e6e0', text: '#451f27', muted: '#7d545a', link: '#9c2f3e', surface: '#fdf2ee', soft: '#f0d3ca' },
  { id: 'dusk', name: 'Dusk', dark: true, page: '#1f2d52', text: '#e3e9f6', muted: '#a5b3d3', link: '#f2cf7c', surface: '#283863', soft: '#354777' },
  { id: 'night', name: 'Night', dark: true, page: '#0d1422', text: '#c9d2e4', muted: '#8492af', link: '#8fb4ee', surface: '#161f33', soft: '#222d46' },
];

const channels = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const isHex = (color: string) => /^#[0-9a-f]{6}$/i.test(color);

function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map(c => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio, from 1 to 21. */
export function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/** `amount` of a, the rest b. */
export function mix(a: string, b: string, amount: number): string {
  const [x, y] = [channels(a), channels(b)];
  return `#${x.map((c, i) => Math.round(c * amount + y[i] * (1 - amount)).toString(16).padStart(2, '0')).join('')}`;
}

export interface CustomColors {
  bg: string;
  text: string;
}

const CUSTOM_KEY = 'bide-custom-colors';
const CUSTOM_DEFAULT: CustomColors = { bg: '#e8efe0', text: '#24352a' };

export function loadCustomColors(): CustomColors {
  try {
    const saved = JSON.parse(localStorage.getItem(CUSTOM_KEY) ?? 'null');
    if (isHex(saved?.bg) && isHex(saved?.text)) return saved;
  } catch {
    // Fall through to the default.
  }
  return CUSTOM_DEFAULT;
}

export function saveCustomColors(colors: CustomColors): void {
  try {
    localStorage.setItem(CUSTOM_KEY, JSON.stringify(colors));
  } catch {
    // Storage is blocked. Nothing to do.
  }
}

/** Fills in the rest of a page from its two colors. */
export function customTheme({ bg, text }: CustomColors): PageTheme {
  const page = isHex(bg) ? bg.toLowerCase() : CUSTOM_DEFAULT.bg;
  const ink = isHex(text) ? text.toLowerCase() : CUSTOM_DEFAULT.text;
  const dark = luminance(page) < 0.2;
  const surface = mix(page, '#ffffff', dark ? 0.93 : 0.4);
  // As quiet as it can be while staying readable.
  let muted = ink;
  for (let amount = 0.95; amount > 0.5; amount -= 0.05) {
    const next = mix(ink, page, amount);
    if (contrast(next, page) < 4.6 || contrast(next, surface) < 4.6) break;
    muted = next;
  }
  return { id: 'custom', name: 'Custom', dark, page, text: ink, muted, link: ink, surface, soft: mix(ink, page, 0.12) };
}

/** The colors for a choice. Until someone makes one, the page is light or dark like the rest of the app. */
export function pageTheme(choice: ThemeChoice, appIsDark: boolean, custom: CustomColors = CUSTOM_DEFAULT): PageTheme {
  if (choice === 'custom') return customTheme(custom);
  const id = choice === 'auto' ? (appIsDark ? 'night' : 'paper') : choice;
  return THEMES.find(t => t.id === id)!;
}
