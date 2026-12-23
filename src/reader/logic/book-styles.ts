import { FONTS, type ReaderSettings } from './settings';
import type { PageTheme } from './themes';

export const LINE_HEIGHT = { close: 1.4, normal: 1.6, open: 1.85 } as const;
/** Line length in ems. Around 60 to 75 letters is easiest to follow. */
export const MEASURE = { narrow: 28, normal: 33, wide: 41 } as const;

const LATIN = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
const LATIN_EXT = 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF';
const FAMILIES = { Literata: 'literata', 'EB Garamond': 'garamond', Newsreader: 'newsreader', 'Atkinson Hyperlegible Next': 'hyperlegible' };

/** Books are drawn in a page of their own, which needs its own copy of the fonts and a full address for them. */
const fontFaces = (origin: string) =>
  Object.entries(FAMILIES)
    .flatMap(([family, file]) => (['normal', 'italic'] as const).flatMap(style => [['latin', LATIN], ['latin-ext', LATIN_EXT]].map(([set, range]) =>
      `@font-face{font-family:'${family}';src:url('${origin}/fonts/book/${file}-${set}-${style}.woff2') format('woff2');font-weight:200 800;font-style:${style};font-display:swap;unicode-range:${range}}`)))
    .join('\n');

/** Marks the paragraphs whose alignment and spacing are ours to set. See `markProse`. */
const PROSE = 'data-bide-prose';
/** Marks pages that are only a picture, like covers, which get the whole screen. */
const PICTURE = 'data-bide-picture';

/**
 * The reader's typography, as [styles before the book's own, styles after them].
 * The first are defaults a book may override. The second are what the person reading asked for.
 */
export function bookStyles(settings: ReaderSettings, theme: PageTheme): [string, string] {
  const { stack } = FONTS.find(f => f.id === settings.font)!;
  const own = settings.font === 'book';
  const before = `
${fontFaces(globalThis.location?.origin ?? '')}
html { font-family: 'Literata', Georgia, serif; }
h1, h2, h3, h4 { line-height: 1.2; text-wrap: balance; hyphens: none; }
a { text-decoration-thickness: 1px; text-underline-offset: 0.18em; }
img, svg { max-width: 100%; }
`;
  const after = `
html {
  color-scheme: ${theme.dark ? 'dark' : 'light'};
  font-size: ${settings.size}px !important;
  color: ${theme.text} !important;
  background: ${theme.page} !important;
  -webkit-text-size-adjust: 100%;
  text-rendering: optimizeLegibility;
  font-optical-sizing: auto;
  ${own ? '' : 'font-kerning: normal; font-variant-ligatures: common-ligatures;'}
}
body { font-size: 1rem !important; background: none !important; }
${own ? '' : `body, body *:not(pre, code, kbd, samp, tt, pre *, code *, math, math *, svg, svg *) { font-family: ${stack} !important; }`}
[${PROSE}] {
  line-height: ${LINE_HEIGHT[settings.spacing]} !important;
  text-align: ${settings.justify ? 'justify' : 'start'} !important;
  -webkit-hyphens: ${settings.justify ? 'auto' : 'manual'};
  hyphens: ${settings.justify ? 'auto' : 'manual'};
  hyphenate-limit-chars: 6 3 3;
  text-wrap: pretty;
  hanging-punctuation: allow-end last;
  widows: 2;
  orphans: 2;
}
a:any-link { color: ${theme.link} !important; }
::selection { background: ${theme.dark ? 'rgb(140 196 232 / 0.35)' : 'rgb(140 196 232 / 0.45)'}; }
[${PICTURE}] body { display: grid !important; place-content: center; justify-items: center; height: 100%; padding: 0 !important; }
[${PICTURE}] body * { background: none !important; }
pre { white-space: pre-wrap !important; }
${theme.id === 'paper' ? '' : 'body, body *:not(a, a *, img, svg, svg *, video) { color: inherit !important; background-color: transparent !important; }'}
${theme.dark || theme.id === 'paper' ? '' : 'img { mix-blend-mode: multiply; }'}
`;
  return [before, after];
}

/** True for a cover or a full-page plate. */
export function markPicture(doc: Document): boolean {
  const picture = !!doc.body && doc.body.querySelectorAll('img, svg').length === 1 && !doc.body.textContent!.trim();
  doc.documentElement.toggleAttribute(PICTURE, picture);
  return picture;
}

const PROSE_TAGS = 'p, li, dd, blockquote, div';

/**
 * Finds ordinary paragraphs, leaving alone anything the book centers or sets to the right, like
 * poems, dedications and letters.
 */
export function markProse(doc: Document): void {
  const view = doc.defaultView;
  if (!view) return;
  for (const el of doc.querySelectorAll<HTMLElement>(PROSE_TAGS)) {
    // A div only counts when it holds text itself. Some books use nothing else.
    if (el.localName === 'div' && ![...el.childNodes].some(n => n.nodeType === 3 && n.nodeValue!.trim())) continue;
    if (['justify', 'left', 'start', '-webkit-auto'].includes(view.getComputedStyle(el).textAlign)) el.setAttribute(PROSE, '');
  }
}

/** Books that set type in pixels or points would ignore the size chosen by the person reading. */
export const relativeSizes = (css: string) =>
  css.replace(/(font-size\s*:\s*)(\d*\.?\d+)(px|pt)/gi, (_, property, n, unit) =>
    `${property}${+(parseFloat(n) / (unit.toLowerCase() === 'pt' ? 12 : 16)).toFixed(3)}rem`);
