// Gulls painted the way the clouds behind them are: short dabs of broken color, with the canvas showing through.
import { hash, type Ctx, type Look, type Pt } from './people';

/** Other colors on the brush. Monet's whites are never only white. */
const STRAY = [[150, 178, 210], [222, 186, 172], [236, 220, 176], [128, 142, 176]];

const along = (a: Pt, b: Pt, c: Pt, x: number): Pt => {
  const y = 1 - x;
  return [y * y * a[0] + 2 * y * x * b[0] + x * x * c[0], y * y * a[1] + 2 * y * x * b[1] + x * x * c[1]];
};
const between = (a: Pt, b: Pt, x: number): Pt => [a[0] + (b[0] - a[0]) * x, a[1] + (b[1] - a[1]) * x];

/** Fills a tapering curve with dabs. How many there are and their colors only depend on the seed, so they stay put as it bends. */
function dabs(c: Ctx, from: Pt, bend: Pt, to: Pt, width: number, count: number, color: string, seed: number) {
  const base = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
  for (let i = 0; i < count; i++) {
    const [h1, h2, h3, h4] = [hash(i, seed), hash(seed, i + 3), hash(i + 7, seed * 2), hash(i * 3, seed + 5)];
    const x = Math.min(0.97, (i + h1) / count);
    const [px, py] = along(from, bend, to, x);
    const [qx, qy] = along(from, bend, to, Math.min(1, x + 0.12));
    const angle = Math.atan2(qy - py, qx - px) + (h3 - 0.5) * 0.9;
    const thick = width * (1 - x * 0.62);
    const side = (h2 - 0.5) * thick;
    const reach = 2.2 + h4 * 2.6;
    const [cx, cy] = [px - Math.sin(angle) * side, py + Math.cos(angle) * side];
    const stray = STRAY[Math.floor(h4 * 97) % STRAY.length];
    const mix = h1 > 0.75 ? 0.42 : 0.1;
    const light = 0.86 + h2 * 0.24;
    const [r, g, b] = base.map((v, j) => Math.round(Math.min(246, (v + (stray[j] - v) * mix) * light)));
    c.strokeStyle = `rgb(${r} ${g} ${b} / ${(0.82 + h3 * 0.18).toFixed(2)})`;
    c.lineWidth = Math.max(1.6, thick * (0.34 + h3 * 0.3));
    c.beginPath();
    c.moveTo(cx - Math.cos(angle) * reach, cy - Math.sin(angle) * reach);
    c.lineTo(cx + Math.cos(angle) * reach, cy + Math.sin(angle) * reach);
    c.stroke();
  }
}

/** Paints a gull with its body at (0, 0), facing right, about 100 units from wingtip to wingtip. */
export function drawBird(c: Ctx, k: Look, t: number, seed: number) {
  // A few slow wingbeats, then a long glide.
  const beat = t % 6;
  const effort = Math.min(1, beat / 0.5) * Math.min(1, Math.max(0, 3.4 - beat) / 0.9);
  const flap = 0.72 + effort * (Math.sin(t * 7) * 0.8 - 0.35);
  const follow = -0.12 + effort * Math.sin(t * 7 - 0.9) * 0.7;
  c.lineCap = 'round';
  const wing = (reach: number, color: string, n: number) => {
    const elbow: Pt = [reach * 19 - 1, -22 * flap - 3];
    const tip: Pt = [reach * 46 - 11, elbow[1] - 20 * follow + 5];
    const behind = ([x, y]: Pt, by: number): Pt => [x - by * 0.7, y + by];
    // The shadow under the wing, then the wing, then its dark end.
    dabs(c, [1, 2], behind(between([3, -1], elbow, 0.6), 5), behind(between(elbow, tip, 0.5), 3), 7, 15, k.bottom, seed + n);
    dabs(c, [4, -1], between([5, -4], elbow, 0.7), elbow, 9, 17, color, seed + n + 1);
    dabs(c, elbow, between(elbow, tip, 0.5), tip, 7.5, 16, color, seed + n + 2);
    dabs(c, between(elbow, tip, 0.72), between(elbow, tip, 0.86), tip, 4.5, 6, k.hair, seed + n + 3);
  };
  wing(1, k.bottom, 10);
  dabs(c, [-22, 1], [-14, 0], [-7, 0], 5, 7, k.top, seed + 30);
  dabs(c, [-12, 2.5], [0, 4], [12, 1.5], 5, 9, k.bottom, seed + 31);
  dabs(c, [-12, -0.5], [2, -2], [17, -2], 7.5, 16, k.top, seed + 32);
  wing(-1, k.top, 50);
}

export interface Weave { ridges: HTMLCanvasElement; gaps: HTMLCanvasElement }
const WEAVE = 256;

/** The texture of a painting's surface, taken from a patch of its sky: ridges that catch the light, and gaps where paint misses the canvas. */
export async function weaveOf(painting: HTMLImageElement): Promise<Weave> {
  // Cut out in the background. Drawing straight from the painting would decode all of it again, mid-flight.
  const sky = await createImageBitmap(painting, Math.round(painting.naturalWidth * 0.3), Math.round(painting.naturalHeight * 0.06), WEAVE, WEAVE);
  const make = () => {
    const el = document.createElement('canvas');
    el.width = el.height = WEAVE;
    return el;
  };
  const patch = make().getContext('2d', { willReadFrequently: true })!;
  patch.drawImage(sky, 0, 0);
  sky.close();
  const { data } = patch.getImageData(0, 0, WEAVE, WEAVE);
  const gray = Float32Array.from({ length: WEAVE * WEAVE }, (_, i) => data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11);
  const ridges = patch.createImageData(WEAVE, WEAVE);
  const gaps = patch.createImageData(WEAVE, WEAVE);
  for (let y = 0; y < WEAVE; y++) {
    for (let x = 0; x < WEAVE; x++) {
      // How much this spot stands out from what's around it.
      let around = 0;
      for (const [dx, dy] of [[-3, 0], [3, 0], [0, -3], [0, 3], [-2, -2], [2, 2], [-2, 2], [2, -2]]) {
        around += gray[((y + dy + WEAVE) % WEAVE) * WEAVE + ((x + dx + WEAVE) % WEAVE)] / 8;
      }
      const i = y * WEAVE + x;
      const height = gray[i] - around;
      ridges.data.set(height > 0 ? [255, 250, 238, Math.min(90, height * 6)] : [44, 58, 92, Math.min(80, -height * 5)], i * 4);
      gaps.data.set([0, 0, 0, Math.min(150, Math.max(0, -height - 5) * 13)], i * 4);
    }
  }
  const [a, b] = [make(), make()];
  a.getContext('2d')!.putImageData(ridges, 0, 0);
  b.getContext('2d')!.putImageData(gaps, 0, 0);
  return { ridges: a, gaps: b };
}

/** Lays the painting's surface over what's been drawn on this layer. The surface stays still while things move across it. */
export function press(c: Ctx, weave: Weave, scale: number, x: number, y: number, radius: number) {
  const lay = (el: HTMLCanvasElement, how: GlobalCompositeOperation) => {
    const pattern = c.createPattern(el, 'repeat')!;
    pattern.setTransform(new DOMMatrix([scale, 0, 0, scale, 0, 0]));
    c.globalCompositeOperation = how;
    c.fillStyle = pattern;
    c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  };
  c.save();
  lay(weave.ridges, 'source-atop');
  lay(weave.gaps, 'destination-out');
  c.restore();
}
