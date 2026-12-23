// Small people reading. Each is drawn as simple shapes on a 2D canvas, then
// repainted as dabs so they look like they belong in the painting behind them.

export type Pose = 'sit' | 'prone' | 'cross' | 'walk' | 'boat' | 'bird';

export interface Look {
  top: string;
  bottom: string;
  hair: string;
  skin: string;
  hat?: string;
  parasol?: string;
  skirt?: boolean;
}

export interface Person {
  pose: Pose;
  /** Where the feet or seat touch the ground, as a fraction of the whole painting. */
  u: number;
  v: number;
  /** Standing height as a fraction of the painting's height. */
  size: number;
  look: Look;
  flip?: boolean;
  /** Offsets the loop, so no two people move together. */
  phase?: number;
  /** Walkers go back and forth between u and this. */
  walkTo?: number;
  /** Seconds for one crossing. */
  seconds?: number;
  /** performance.now() when a visitor added them. They grow into place from there. */
  born?: number;
}

const PAPER = '#fffdf4';
const PAPER_SHADE = '#d9d3c4';

export type Ctx = CanvasRenderingContext2D;
export type Pt = [number, number];

function limb(c: Ctx, pts: Pt[], w: number, color: string) {
  c.strokeStyle = color;
  c.lineWidth = w;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(...pts[0]);
  for (const p of pts.slice(1)) c.lineTo(...p);
  c.stroke();
}

function shape(c: Ctx, pts: Pt[], color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(...pts[0]);
  for (const p of pts.slice(1)) c.lineTo(...p);
  c.closePath();
  c.fill();
}

function head(c: Ctx, x: number, y: number, tilt: number, k: Look) {
  c.save();
  c.translate(x, y);
  c.rotate(tilt);
  limb(c, [[-1, 6], [-2, 11]], 5.5, k.skin);
  c.fillStyle = k.skin;
  c.beginPath();
  c.ellipse(1, 0, 7.6, 8.4, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = k.hair;
  c.beginPath();
  c.ellipse(-2, -2.5, 8.2, 8, 0.25, Math.PI * 0.55, Math.PI * 1.95);
  c.fill();
  if (k.skirt && !k.hat) {
    c.beginPath();
    c.ellipse(-9, 1, 4, 4.6, 0, 0, Math.PI * 2);
    c.fill();
  }
  if (k.hat) {
    c.fillStyle = k.hat;
    c.beginPath();
    c.ellipse(0, -5.5, 15, 3.8, 0.08, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.ellipse(-0.5, -8.5, 8, 6.5, 0, Math.PI, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

/** 0 for most of the time, then sweeps 0 to 1 as a page is turned. */
function pageTurn(t: number) {
  const s = (t % 5.5) / 0.9;
  return s < 1 ? s : 0;
}

function book(c: Ctx, x: number, y: number, tilt: number, t: number, s = 1) {
  c.save();
  c.translate(x, y);
  c.rotate(tilt);
  c.scale(s, s);
  shape(c, [[0, 2], [-12, -4], [-12, -14], [0, -8]], PAPER);
  shape(c, [[0, 2], [12, -4], [12, -14], [0, -8]], PAPER_SHADE);
  const p = pageTurn(t);
  if (p > 0) {
    const a = Math.cos(p * Math.PI);
    const lift = Math.sin(p * Math.PI) * 6;
    shape(c, [[0, 2], [12 * a, -4 - lift], [12 * a, -14 - lift], [0, -8]], PAPER);
  }
  c.restore();
}

/** Draws one person with the ground at (0, 0), facing right, 100 units tall when standing. */
function drawPerson(c: Ctx, pose: Pose, k: Look, t: number) {
  const breath = Math.sin(t * 1.3) * 0.7;
  const nod = Math.sin(t * 0.55) * 0.05;
  switch (pose) {
    case 'sit': {
      if (k.skirt) shape(c, [[-13, 0], [-9, -20], [8, -24], [27, -25], [46, -5], [50, 0]], k.bottom);
      else {
        limb(c, [[0, -7], [31, -13], [52, -3]], 10, k.bottom);
        limb(c, [[0, -8], [25, -25], [41, -3]], 10, k.bottom);
        limb(c, [[41, -2], [47, -2]], 5, k.hair);
      }
      limb(c, [[-1, -11], [-6, -38 + breath]], 19, k.top);
      head(c, -3, -58 + breath, 0.24 + nod, k);
      limb(c, [[-5, -40 + breath], [7, -28], [18, -32]], 6.5, k.top);
      book(c, 23, -29, -0.12, t);
      break;
    }
    case 'cross': {
      limb(c, [[-3, -9], [23, -9], [2, -3]], 10, k.bottom);
      limb(c, [[3, -9], [-21, -8], [-1, -3]], 10, k.bottom);
      limb(c, [[0, -12], [-1, -38 + breath]], 20, k.top);
      head(c, 2, -58 + breath, 0.3 + nod, k);
      limb(c, [[-7, -39 + breath], [-10, -25], [3, -19]], 6.5, k.top);
      limb(c, [[6, -39 + breath], [13, -27], [12, -20]], 6.5, k.top);
      book(c, 8, -15, 0, t);
      break;
    }
    case 'prone': {
      const kick = (o: number): Pt => {
        const a = -1.35 + Math.sin(t * 1.5 + o) * 0.55;
        return [-50 + Math.cos(a) * -8 - 4, -7 + Math.sin(a) * 23];
      };
      limb(c, [[-20, -8], [-50, -6], kick(0)], 8.5, k.bottom);
      limb(c, [[-20, -8], [-48, -5], kick(2.2)], 8.5, k.bottom);
      limb(c, [[-19, -9], [9, -16 + breath * 0.5]], 18, k.top);
      head(c, 21, -31 + breath, 0.2 + nod, k);
      limb(c, [[11, -18], [17, -3], [29, -6]], 6.5, k.top);
      book(c, 37, -2, 0.05, t);
      break;
    }
    case 'boat': {
      // The person's clothes color the sails and the hull.
      c.rotate(Math.sin(t * 0.8) * 0.035);
      limb(c, [[-30, 5], [-4, 5]], 2.5, '#e9f0ea');
      limb(c, [[6, 9], [30, 9]], 2.5, '#e9f0ea');
      limb(c, [[0, -12], [0, -98]], 2.5, k.hair);
      shape(c, [[-4, -94], [-4, -20], [-38, -20]], k.top);
      shape(c, [[4, -86], [4, -20], [32, -20]], PAPER_SHADE);
      shape(c, [[-42, -14], [44, -14], [30, 2], [-28, 2]], k.bottom);
      break;
    }
    case 'walk': {
      const s = Math.sin(t * 3.1);
      const bob = Math.abs(Math.cos(t * 3.1)) * 1.4;
      if (k.skirt) {
        limb(c, [[-2, -20], [-3 + s * 7, -1]], 4.5, k.skin);
        limb(c, [[2, -20], [3 - s * 7, -1]], 4.5, k.skin);
        shape(c, [[-7, -52 - bob], [7, -52 - bob], [16 + s * 2, -9], [-15 + s * 2, -9]], k.bottom);
      } else {
        limb(c, [[-1, -46 - bob], [3 + s * 8, -24], [s * 14, -2]], 9.5, k.bottom);
        limb(c, [[1, -46 - bob], [3 - s * 8, -24], [-s * 14, -2]], 9.5, k.bottom);
      }
      limb(c, [[0, -54 - bob], [0, -74 - bob]], 18, k.top);
      if (k.parasol) {
        limb(c, [[-5, -62 - bob], [-7, -118 - bob]], 2, k.hair);
        c.fillStyle = k.parasol;
        c.beginPath();
        c.ellipse(-7, -108 - bob, 27, 18, -0.08, Math.PI, Math.PI * 2);
        c.fill();
      }
      head(c, 3, -93 - bob, 0.2 + nod, k);
      limb(c, [[1, -75 - bob], [7, -61 - bob], [16, -64 - bob]], 6.5, k.top);
      book(c, 20, -60 - bob, -0.1, t);
    }
  }
}

const TUFT = ['#5f8f4a', '#7fa653', '#3f7350', '#a9bd62', '#d98a8f', '#c9a94f', '#5a8f86'];

/** A small painted patch of ground for someone standing outside a painting. */
export function paintTuft(out: Ctx, x: number, y: number, s: number, seed: number) {
  for (let i = 0; i < 420; i++) {
    const a = hash(i, seed) * Math.PI * 2;
    const r = Math.sqrt(hash(seed, i * 1.7));
    const dx = Math.cos(a) * r * 84 * s;
    const dy = Math.sin(a) * r * 13 * s;
    const pick = hash(i * 3.1, seed + 2);
    out.fillStyle = TUFT[Math.floor(pick * pick * TUFT.length)];
    out.globalAlpha = 0.92;
    out.beginPath();
    out.ellipse(x + dx, y + dy + 2 * s, 5.4 * s, 2 * s, -1.5 + (hash(i, 9) - 0.5) * 1.3, 0, Math.PI * 2);
    out.fill();
  }
  out.globalAlpha = 1;
}

/** How far past each side of the painting a bird goes before it comes back on the other. */
const OUT_OF_SIGHT = 0.15;
const LOWEST_FLIGHT = 0.31;

/** Where someone is at time t. Walkers turn round at each end, and birds go round and round. */
export function locate(p: Person, t: number) {
  if (p.pose === 'bird') {
    const lap = 1 + OUT_OF_SIGHT * 2;
    const gone = p.u + OUT_OF_SIGHT + (p.flip ? -t : t) / (p.seconds ?? 60);
    const u = (((gone % lap) + lap) % lap) - OUT_OF_SIGHT;
    // Rising and sinking on the wind, but starting exactly where it was let go.
    const lift = 0.016 * Math.sin(t * 0.42) + 0.007 * Math.sin(t * 1.1);
    const v = t ? Math.max(0.02, Math.min(LOWEST_FLIGHT, p.v) - lift) : p.v;
    return { u, v: t < 3 ? p.v + (v - p.v) * (t / 3) : v, flip: !!p.flip };
  }
  if (p.walkTo === undefined) return { u: p.u, v: p.v, flip: !!p.flip };
  const cycle = ((t + (p.phase ?? 0) * 7) / (p.seconds ?? 60)) % 2;
  const forward = cycle < 1;
  const k = forward ? cycle : 2 - cycle;
  return { u: p.u + (p.walkTo - p.u) * k, v: p.v, flip: p.walkTo > p.u !== forward };
}

export interface Crop { x: number; y: number; w: number; h: number }

/** object-fit: cover with a focal point, as fractions of the image. */
export function coverCrop(iw: number, ih: number, w: number, h: number, focus: [number, number]): Crop {
  const scale = Math.max(w / iw, h / ih);
  const cw = w / scale / iw;
  const ch = h / scale / ih;
  return { x: (1 - cw) * focus[0], y: (1 - ch) * focus[1], w: cw, h: ch };
}

/** Slides the view up or down the painting. "by" is -1 at the top of the screen and 1 at the bottom. */
export function drifted(crop: Crop, by: number): Crop {
  if (!by) return crop;
  return { ...crop, y: Math.max(0, Math.min(1 - crop.h, crop.y + by * 0.06)) };
}

export function hash(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

const scratch = () => {
  const el = document.createElement('canvas');
  return { el, ctx: el.getContext('2d', { willReadFrequently: true })! };
};

/**
 * Paints a person as overlapping dabs. Each dab keeps its place between
 * frames, so only the parts that move appear to be repainted.
 */
export function createPainter() {
  const { el, ctx } = scratch();
  return (out: Ctx, pose: Pose, look: Look, t: number, x: number, y: number, height: number, flip: boolean, seed: number, grass: boolean) => {
    const s = height / 100;
    const size = Math.ceil(170 * s);
    if (el.width !== size) {
      el.width = size;
      el.height = size;
    }
    const ox = size * 0.5;
    const oy = size * 0.8;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, size, size);
    ctx.setTransform(flip ? -s : s, 0, 0, s, ox, oy);
    drawPerson(ctx, pose, look, t);
    const px = ctx.getImageData(0, 0, size, size).data;

    const left = x - ox;
    const top = y - oy;
    if (grass) {
      out.fillStyle = 'rgb(38 48 62 / 0.28)';
      out.beginPath();
      out.ellipse(x + 6 * s, y, (pose === 'walk' ? 24 : 44) * s, 5 * s, 0, 0, Math.PI * 2);
      out.fill();
    }
    out.save();
    out.globalAlpha = 0.9;
    out.drawImage(el, left, top);
    out.restore();

    const step = Math.max(2.1, height / 40);
    const n = Math.ceil(size / step);
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const r1 = hash(i + seed, j);
        const r2 = hash(i, j + seed * 3);
        const dx = (i + r1) * step;
        const dy = (j + r2) * step;
        const a = ((dy | 0) * size + (dx | 0)) * 4;
        if (dx >= size || dy >= size || px[a + 3] < 130) continue;
        const v = 1 + (r1 - 0.5) * 0.3;
        const warm = (r2 - 0.5) * 16;
        out.fillStyle = `rgb(${px[a] * v + warm} ${px[a + 1] * v} ${px[a + 2] * v - warm})`;
        out.beginPath();
        out.ellipse(left + dx, top + dy, step * 0.85, step * 0.5, r1 * 1.4 + 0.5, 0, Math.PI * 2);
        out.fill();
      }
    }

    // Let the grass come up in front of whatever is touching the ground.
    if (grass) {
      out.save();
      out.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 34; i++) {
        const gx = x + (hash(i, seed) - 0.5) * 118 * s;
        out.lineWidth = 1.6 * s + 0.8;
        out.lineCap = 'round';
        const lean = Math.sin(t * 1.2 + gx * 0.05) * 2 * s;
        out.beginPath();
        out.moveTo(gx, y + 5 * s);
        out.lineTo(gx + lean, y - (2 + hash(seed, i) * 9) * s);
        out.stroke();
      }
      out.restore();
    }
  };
}
