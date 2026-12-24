import { ON_PAGE } from '../../components/landing/cast';
import { CLIFF, LOW_TIDE, POPPIES, type Painting } from '../../components/landing/paintings';
import { coverCrop, createPainter, type Look, type Pose } from '../../components/landing/people';
import { mix, THEMES } from './themes';

const LARGEST = 84;
const SMALLEST = 30;
const LEADING = 1.34;

type Measure = (text: string, size: number) => number;

function wrap(words: string[], width: number, measure: (text: string) => number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const longer = line ? `${line} ${word}` : word;
    if (line && measure(longer) > width) {
      lines.push(line);
      line = word;
    } else line = longer;
  }
  if (line) lines.push(line);
  // One word alone on the last line looks like a mistake.
  const before = lines.at(-2)?.split(' ');
  if (before && before.length > 2 && !lines.at(-1)!.includes(' ')) {
    const moved = `${before.pop()} ${lines.at(-1)}`;
    if (measure(moved) <= width) lines.splice(-2, 2, before.join(' '), moved);
  }
  return lines;
}

/** The largest type a quote fits in, down to the smallest that's still comfortable on a phone. */
export function fitQuote(text: string, box: { width: number; height: number }, measure: Measure) {
  const words = text.trim().split(/\s+/);
  for (let size = LARGEST; size >= SMALLEST; size -= 2) {
    const lines = wrap(words, box.width, t => measure(t, size));
    if (lines.length * size * LEADING <= box.height && lines.every(l => measure(l, size) <= box.width)) {
      return { size, lines, lineHeight: size * LEADING, cut: false };
    }
  }
  const room = Math.floor(box.height / (SMALLEST * LEADING));
  const lines = wrap(words, box.width - SMALLEST, t => measure(t, SMALLEST)).slice(0, room);
  lines[lines.length - 1] = `${lines.at(-1)!.replace(/[\s.,;:]+$/, '')}…`;
  return { size: SMALLEST, lines, lineHeight: SMALLEST * LEADING, cut: true };
}

export interface CardStyle {
  id: string;
  name: string;
  painting: Painting;
  focus: [number, number];
  theme: string;
  reader: { pose: Pose; look: Look; x: number; y: number; height: number; flip?: boolean };
}

export const CARD_STYLES: CardStyle[] = [
  { id: 'poppies', name: 'Poppy field', painting: POPPIES, focus: [0.4, 0.8], theme: 'paper', reader: { pose: 'sit', look: ON_PAGE.straw, x: 0.7, y: 0.86, height: 170 } },
  { id: 'cliff', name: 'Cliff walk', painting: CLIFF, focus: [0.85, 0.75], theme: 'haze', reader: { pose: 'cross', look: ON_PAGE.navy, x: 0.68, y: 0.8, height: 150, flip: true } },
  { id: 'tide', name: 'Low tide', painting: LOW_TIDE, focus: [0.5, 1], theme: 'straw', reader: { pose: 'walk', look: ON_PAGE.parasol, x: 0.3, y: 0.9, height: 160 } },
  { id: 'night', name: 'Poppies at night', painting: POPPIES, focus: [0.7, 0.7], theme: 'dusk', reader: { pose: 'prone', look: ON_PAGE.navy, x: 0.42, y: 0.88, height: 170 } },
];

export const CARD = { width: 1080, height: 1350 };
const PAINTING_HEIGHT = 560;
const MARGIN = 88;

const loadImage = async (src: string) => {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
};

/** Draws a quote under a painting, ready to save or share. */
export async function drawQuoteCard(canvas: HTMLCanvasElement, quote: { text: string; title: string; author?: string }, style: CardStyle) {
  const [image] = await Promise.all([
    loadImage(style.painting.src),
    document.fonts.load("400 48px 'Literata'"),
    document.fonts.load("500 30px 'Host Grotesk'"),
  ]);
  canvas.width = CARD.width;
  canvas.height = CARD.height;
  const c = canvas.getContext('2d')!;
  const theme = THEMES.find(t => t.id === style.theme)!;
  c.fillStyle = theme.page;
  c.fillRect(0, 0, CARD.width, CARD.height);

  const crop = coverCrop(image.naturalWidth, image.naturalHeight, CARD.width, PAINTING_HEIGHT, style.focus);
  // The reader gets their own layer, so a dark card is dimmed in two passes. Dimming every dab as it's painted freezes the page.
  const reader = document.createElement('canvas');
  reader.width = CARD.width;
  reader.height = PAINTING_HEIGHT;
  const { pose, look, x, y, height, flip } = style.reader;
  createPainter()(reader.getContext('2d')!, pose, look, 2, x * CARD.width, y * PAINTING_HEIGHT, height, !!flip, 4, true);
  if (theme.dark) c.filter = 'brightness(0.55) saturate(0.75)';
  c.drawImage(image, crop.x * image.naturalWidth, crop.y * image.naturalHeight, crop.w * image.naturalWidth, crop.h * image.naturalHeight, 0, 0, CARD.width, PAINTING_HEIGHT);
  c.drawImage(reader, 0, 0);
  c.filter = 'none';

  const text = /^["“‘'«]/.test(quote.text.trim()) ? quote.text.trim() : `“${quote.text.trim()}”`;
  const font = (size: number) => `400 ${size}px 'Literata', Georgia, serif`;
  const footer = CARD.height - MARGIN;
  const top = PAINTING_HEIGHT + 76;
  const box = { width: CARD.width - MARGIN * 2, height: footer - 110 - top };
  const { lines, size, lineHeight } = fitQuote(text, box, (t, s) => {
    c.font = font(s);
    return c.measureText(t).width;
  });
  c.font = font(size);
  c.fillStyle = theme.text;
  c.textBaseline = 'alphabetic';
  lines.forEach((line, i) => c.fillText(line, MARGIN, top + size * 0.8 + i * lineHeight));

  const ui = (weight: number, s: number) => `${weight} ${s}px 'Host Grotesk', sans-serif`;
  const shorten = (t: string, width: number) => {
    if (c.measureText(t).width <= width) return t;
    while (t && c.measureText(`${t}…`).width > width) t = t.slice(0, -1);
    return `${t.trimEnd()}…`;
  };
  c.font = ui(500, 30);
  c.fillText(shorten(quote.title, 760), MARGIN, quote.author ? footer - 38 : footer);
  c.fillStyle = theme.muted;
  c.font = ui(400, 28);
  if (quote.author) c.fillText(shorten(quote.author, 760), MARGIN, footer);
  c.textAlign = 'right';
  c.font = ui(600, 28);
  c.fillStyle = mix(theme.muted, theme.page, 0.75);
  c.fillText('bide', CARD.width - MARGIN, footer);
  c.textAlign = 'left';
}
