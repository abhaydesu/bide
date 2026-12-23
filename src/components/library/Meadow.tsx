import { useEffect, useMemo, useRef, useState } from 'react';
import { readingTime, type YearDay } from '../../lib/reading-year';
import './meadow.css';

/** The same day always grows in the same place. */
const scatter = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5; return x - Math.floor(x); };
const MONTHS = Array.from({ length: 12 }, (_, m) => new Date(2026, m, 1).toLocaleDateString(undefined, { month: 'short' }));

type Ctx = CanvasRenderingContext2D;
type Form = 'bud' | 'cup' | 'profile' | 'open';

interface Palette {
  deep: string;
  mid: string;
  light: string;
  rim: string;
  center: string;
  blotch: string;
}

const POPPIES: Palette[] = [
  { deep: '#ad2819', mid: '#e24c34', light: '#f27858', rim: '#fab095', center: '#2b141e', blotch: 'rgb(112 22 18 / 0.38)' },
  { deep: '#c03d27', mid: '#ec6e50', light: '#f79578', rim: '#fcc3ae', center: '#3a1a22', blotch: 'rgb(138 38 28 / 0.32)' },
  { deep: '#8f1d14', mid: '#ca3320', light: '#e4583e', rim: '#f48e75', center: '#230f18', blotch: 'rgb(88 14 16 / 0.44)' },
  { deep: '#cf5c47', mid: '#f18f78', light: '#f8b29e', rim: '#fdd7ca', center: '#59242a', blotch: 'rgb(154 58 46 / 0.25)' },
];

const GRASS_BACK = ['#a5be8e', '#93b17c', '#afc696', '#83a470'];
const GRASS_FRONT = ['#7ba065', '#688d55', '#8ab072', '#5b814c'];

interface Plant {
  index: number;
  read: boolean;
  future: boolean;
  u: number;
  heightFrac: number;
  swayUnit: number;
  bendUnit: number;
  tone: number;
  depth: number;
  radiusBase: number;
  form: Form;
  tiltBias: number;
  hasLeaf: boolean;
  leafSide: number;
  leafPos: number;
  frontGrass: boolean;
}

function buildPlants(days: YearDay[]): Plant[] {
  return days.map((d, i) => {
    const read = d.minutes > 0;
    const dur = read ? Math.min(1, Math.sqrt(d.minutes / 90)) : 0;
    const heightFrac = read
      ? 0.25 + dur * 0.52 + scatter(i) * 0.2
      : 0.07 + scatter(i) * 0.14;
    const formPick = scatter(i + 510);
    const form: Form = (d.minutes < 14 && formPick < 0.42) || formPick < 0.12
      ? 'bud'
      : formPick < 0.5
        ? 'cup'
        : formPick < 0.68
          ? 'profile'
          : 'open';
    return {
      index: i,
      read,
      future: d.future,
      u: (i + 0.5) / days.length,
      heightFrac,
      swayUnit: (scatter(i + 900) - 0.5) * (read ? 24 : 13),
      bendUnit: (scatter(i + 610) - 0.5) * (read ? 18 : 8),
      tone: Math.floor(scatter(i + 400) * POPPIES.length),
      depth: scatter(i + 220),
      radiusBase: 5.3 + dur * 3.0 + scatter(i + 77) * 1.4,
      form,
      tiltBias: (scatter(i + 303) - 0.5) * 0.32,
      hasLeaf: read && heightFrac > 0.36 && scatter(i + 811) > 0.48,
      leafSide: scatter(i + 823) > 0.5 ? 1 : -1,
      leafPos: 0.22 + scatter(i + 839) * 0.22,
      frontGrass: scatter(i + 1200) <= (read ? 0.58 : 0.74),
    };
  });
}

/** Broad, softly ruffled poppy petal anchored at (0, 0) and opening upward. */
function drawPetal(ctx: Ctx, rx: number, ry: number, angle: number, ox: number, oy: number, fill: string, ruffle = 0) {
  ctx.save();
  ctx.translate(ox, oy);
  ctx.rotate(angle);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(
    -rx * 1.12, -ry * 0.18,
    -rx * (1.26 + ruffle * 0.14), -ry * 1.38,
    -rx * 0.34, -ry * (1.68 + ruffle * 0.1),
  );
  ctx.bezierCurveTo(
    -rx * 0.08, -ry * (1.76 - ruffle * 0.12),
    rx * 0.12, -ry * (1.64 + ruffle * 0.1),
    rx * 0.38, -ry * (1.68 - ruffle * 0.08),
  );
  ctx.bezierCurveTo(
    rx * (1.26 - ruffle * 0.12), -ry * 1.35,
    rx * 1.12, -ry * 0.18,
    0, 0,
  );
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCalyx(ctx: Ctx, r: number, stemColor: string) {
  ctx.fillStyle = stemColor;
  ctx.beginPath();
  ctx.ellipse(0, r * 0.12, r * 0.22, r * 0.18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-r * 0.1, r * 0.15);
  ctx.quadraticCurveTo(-r * 0.38, r * 0.05, -r * 0.44, -r * 0.18);
  ctx.quadraticCurveTo(-r * 0.18, 0, 0, r * 0.04);
  ctx.quadraticCurveTo(r * 0.18, 0, r * 0.44, -r * 0.18);
  ctx.quadraticCurveTo(r * 0.38, r * 0.05, r * 0.1, r * 0.15);
  ctx.closePath();
  ctx.fill();
}

function drawCenter(ctx: Ctx, cx: number, cy: number, r: number, pal: Palette, seed: number, subtle: boolean) {
  ctx.fillStyle = pal.blotch;
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 0.46, r * 0.32, (seed - 0.5) * 0.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = pal.center;
  ctx.globalAlpha = subtle ? 0.7 : 0.88;
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 0.26, r * 0.19, (seed - 0.5) * 0.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalAlpha = subtle ? 0.65 : 0.88;
  ctx.fillStyle = '#f4d584';
  const dots = subtle ? 3 : 5;
  for (let k = 0; k < dots; k++) {
    const a = (k / dots) * Math.PI * 2 + seed * 6.28;
    const dist = r * (0.26 + scatter(seed * 97 + k) * 0.09);
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist * 0.72, Math.max(0.55, r * 0.068), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPoppy(ctx: Ctx, x: number, y: number, r: number, tilt: number, pal: Palette, form: Form, seed: number, stemColor: string, active: boolean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  if (active) ctx.scale(1.18, 1.18);
  const ruff = scatter(seed + 13) - 0.5;
  const flip = scatter(seed + 41) > 0.5 ? 1 : -1;

  if (form === 'bud') {
    drawPetal(ctx, r * 0.46, r * 0.72, -0.16 * flip, -r * 0.04 * flip, 0, pal.deep, ruff);
    drawPetal(ctx, r * 0.48, r * 0.78, 0.14 * flip, r * 0.04 * flip, 0, pal.mid, -ruff);
    ctx.globalAlpha = 0.75;
    drawPetal(ctx, r * 0.3, r * 0.62, -0.05 * flip, -r * 0.04 * flip, -r * 0.04, pal.light, ruff * 0.4);
    ctx.globalAlpha = 1;
    ctx.fillStyle = stemColor;
    ctx.beginPath();
    ctx.moveTo(-r * 0.12, r * 0.16);
    ctx.quadraticCurveTo(-r * 0.46, -r * 0.12, -r * 0.34, -r * 0.52);
    ctx.quadraticCurveTo(-r * 0.22, -r * 0.14, 0, r * 0.02);
    ctx.quadraticCurveTo(r * 0.22, -r * 0.14, r * 0.34, -r * 0.52);
    ctx.quadraticCurveTo(r * 0.46, -r * 0.12, r * 0.12, r * 0.16);
    ctx.closePath();
    ctx.fill();
  } else if (form === 'cup') {
    drawPetal(ctx, r * 0.66, r * 0.76, -0.26 * flip, -r * 0.08 * flip, -r * 0.02, pal.deep, ruff);
    drawPetal(ctx, r * 0.68, r * 0.72, 0.24 * flip, r * 0.08 * flip, -r * 0.04, pal.deep, -ruff);
    drawCenter(ctx, 0, -r * 0.58, r * 0.8, pal, seed, true);
    drawPetal(ctx, r * 0.68, r * 0.63, -0.46 * flip, -r * 0.06 * flip, r * 0.04, pal.mid, -ruff);
    drawPetal(ctx, r * 0.7, r * 0.64, 0.42 * flip, r * 0.08 * flip, r * 0.04, pal.light, ruff);
    ctx.globalAlpha = 0.36;
    drawPetal(ctx, r * 0.46, r * 0.48, 0.26 * flip, r * 0.06 * flip, -r * 0.04, pal.rim, 0);
    ctx.globalAlpha = 1;
    drawCalyx(ctx, r, stemColor);
  } else if (form === 'profile') {
    ctx.scale(flip, 1);
    drawPetal(ctx, r * 0.64, r * 0.78, -0.06, -r * 0.04, 0, pal.deep, ruff);
    drawPetal(ctx, r * 0.62, r * 0.7, 0.34, r * 0.04, -r * 0.02, pal.mid, -ruff);
    drawCenter(ctx, r * 0.26, -r * 0.66, r * 0.62, pal, seed, true);
    drawPetal(ctx, r * 0.62, r * 0.58, 0.68, r * 0.06, r * 0.04, pal.light, ruff * 0.6);
    ctx.globalAlpha = 0.38;
    drawPetal(ctx, r * 0.42, r * 0.48, 0.3, r * 0.04, -r * 0.04, pal.rim, 0);
    ctx.globalAlpha = 1;
    drawCalyx(ctx, r * 0.92, stemColor);
  } else {
    drawCalyx(ctx, r * 0.85, stemColor);
    const cy = -r * 0.48;
    ctx.save();
    ctx.translate(0, cy);
    ctx.scale(1, 0.82);
    drawPetal(ctx, r * 0.78, r * 0.68, ruff * 0.18, 0, r * 0.16, pal.deep, ruff);
    drawPetal(ctx, r * 0.76, r * 0.66, -1.02 + ruff * 0.12, -r * 0.04, r * 0.1, pal.mid, -ruff);
    drawPetal(ctx, r * 0.78, r * 0.66, 1.0 + ruff * 0.12, r * 0.04, r * 0.1, pal.light, ruff);
    drawPetal(ctx, r * 0.72, r * 0.56, -2.35 + ruff * 0.1, -r * 0.04, 0, pal.mid, ruff * 0.6);
    drawPetal(ctx, r * 0.74, r * 0.56, 2.38 - ruff * 0.1, r * 0.04, 0, pal.light, -ruff * 0.6);
    ctx.globalAlpha = 0.34;
    drawPetal(ctx, r * 0.52, r * 0.48, 0.85 * flip, r * 0.05 * flip, r * 0.06, pal.rim, 0);
    ctx.globalAlpha = 1;
    drawCenter(ctx, 0, r * 0.02, r * 0.98, pal, seed, false);
    ctx.restore();
  }
  ctx.restore();
}

function drawTaperedBlade(ctx: Ctx, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, w0: number, color: string, alpha: number) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  const half = w0 * 0.5;
  ctx.beginPath();
  ctx.moveTo(x0 - half, y0);
  ctx.quadraticCurveTo(cx - half * 0.42, cy, x1, y1);
  ctx.quadraticCurveTo(cx + half * 0.42, cy, x0 + half, y0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawStemAndLeaf(
  ctx: Ctx, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number,
  stemBase: string, stemTip: string, hasLeaf: boolean, leafSide: number, leafPos: number, active: boolean,
) {
  const grad = ctx.createLinearGradient(x0, y0, x1, y1);
  grad.addColorStop(0, stemBase);
  grad.addColorStop(1, stemTip);
  ctx.save();
  ctx.strokeStyle = grad;
  ctx.lineCap = 'round';
  ctx.lineWidth = active ? 1.85 : 1.15;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cx, cy, x1, y1);
  ctx.stroke();

  if (hasLeaf) {
    const t = leafPos;
    const mt = 1 - t;
    const lx = mt * mt * x0 + 2 * mt * t * cx + t * t * x1;
    const ly = mt * mt * y0 + 2 * mt * t * cy + t * t * y1;
    const len = 11 + (1 - t) * 9;
    drawTaperedBlade(
      ctx, lx, ly,
      lx + leafSide * len * 0.48, ly - len * 0.62,
      lx + leafSide * len * 0.95, ly - len * 0.34,
      2.2, stemBase, 0.82,
    );
  }
  ctx.restore();
}

const padFor = (width: number) => (width < 460 ? 10 : 14);

function paintMeadow(ctx: Ctx, w: number, h: number, plants: Plant[], flowers: Plant[], activeIndex: number, t: number) {
  ctx.clearRect(0, 0, w, h);
  if (w <= 0 || h <= 0 || plants.length === 0) return;

  const compact = w < 460;
  const padX = padFor(w);
  const topPad = compact ? 14 : 20;
  const usableW = Math.max(1, w - padX * 2);
  const usableH = Math.max(1, h - topPad);
  const sizeScale = compact ? 0.78 : Math.min(1.08, Math.max(0.86, w / 680));
  const breezeBase = 3.5 * sizeScale;
  const hasActiveFlower = activeIndex >= 0 && !!plants[activeIndex]?.read;

  const windAt = (x0: number, heightFrac: number) => {
    if (!t) return 0;
    const gust = Math.sin(t * 0.85 + x0 * 0.011) * 2.1 + Math.sin(t * 1.55 + x0 * 0.023) * 0.65;
    return gust * Math.pow(heightFrac, 1.25) * sizeScale;
  };

  // 1. Soft background grass bed
  for (const p of plants) {
    const x0 = padX + p.u * usableW;
    const isActiveGrass = !hasActiveFlower && p.index === activeIndex;
    const alpha = p.future ? 0.24 : isActiveGrass ? 0.95 : 0.7;
    const count = p.read ? 1 : 2;
    for (let b = 0; b < count; b++) {
      const s1 = scatter(p.index * 3 + b * 19 + 5);
      const s2 = scatter(p.index * 5 + b * 23 + 17);
      const bx0 = x0 + (s1 - 0.5) * 4.5;
      const wisp = !p.future && s2 > 0.91 ? 0.09 : 0;
      const hf = (p.read ? 0.05 + s2 * 0.11 : 0.06 + s2 * 0.16) + wisp;
      const bh = hf * usableH;
      const bsway = 2 + (s1 - 0.48) * (wisp ? 18 : 13) + windAt(bx0, hf) * 1.4;
      const color = isActiveGrass ? '#4e7740' : GRASS_BACK[Math.floor(s2 * GRASS_BACK.length)];
      drawTaperedBlade(ctx, bx0, h + 1, bx0 + bsway * 0.35, h - bh * 0.58, bx0 + bsway, h - bh, wisp ? 1.5 : isActiveGrass ? 2.4 : 2.0, color, alpha);
    }
  }

  // 2. Depth-sorted poppies
  const drawFlower = (p: Plant, isActive: boolean) => {
    const x0 = padX + p.u * usableW;
    const len = p.heightFrac * usableH;
    const wind = windAt(x0, p.heightFrac);
    const sway = breezeBase + p.swayUnit * sizeScale + wind;
    const bend = p.bendUnit * sizeScale + wind * 0.35;
    const x1 = x0 + sway;
    const y1 = h - len;
    const cx = x0 + sway * 0.36 + bend;
    const cy = h - len * 0.56;
    const tangent = Math.atan2(y1 - cy, x1 - cx) + Math.PI / 2;
    const pal = POPPIES[p.tone];
    const stemBase = p.tone % 2 === 0 ? '#5a824e' : '#6b9259';
    const stemTip = p.tone % 2 === 0 ? '#83a96f' : '#95ba80';

    if (hasActiveFlower && !isActive) {
      ctx.save();
      ctx.globalAlpha = 0.72;
    }
    drawStemAndLeaf(ctx, x0, h + 1, cx, cy, x1, y1, stemBase, stemTip, p.hasLeaf, p.leafSide, p.leafPos, isActive);
    drawPoppy(ctx, x1, y1, p.radiusBase * sizeScale, tangent * 0.8 + p.tiltBias, pal, p.form, p.index * 0.137, stemTip, isActive);
    if (hasActiveFlower && !isActive) {
      ctx.restore();
    }
  };

  for (const p of flowers) {
    if (p.index === activeIndex) continue;
    drawFlower(p, false);
  }

  // 3. Foreground grass tips crossing in front of stem bases
  for (const p of plants) {
    if (!p.frontGrass) continue;
    const x0 = padX + p.u * usableW;
    const alpha = p.future ? 0.26 : 0.88;
    const s1 = scatter(p.index + 1301);
    const s2 = scatter(p.index + 1409);
    const bx0 = x0 + (s1 - 0.5) * 3.5;
    const hf = 0.045 + s2 * (p.read ? 0.095 : 0.135);
    const bh = hf * usableH;
    const bsway = 1.5 + (s1 - 0.48) * 11 + windAt(bx0, hf) * 1.4;
    const color = GRASS_FRONT[Math.floor(s2 * GRASS_FRONT.length)];
    drawTaperedBlade(ctx, bx0, h + 1, bx0 + bsway * 0.32, h - bh * 0.58, bx0 + bsway, h - bh, 1.85, color, alpha);
  }

  // 4. Inspected poppy brought cleanly to the front
  if (hasActiveFlower) {
    drawFlower(plants[activeIndex], true);
  }
}

/** A year of days, side by side. The ones you read on are in flower, and the longer you read the taller they are. */
export function Meadow({ days, label }: { days: YearDay[]; label: string }) {
  const [at, setAt] = useState<YearDay | null>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const activeRef = useRef(-1);
  const redrawRef = useRef<() => void>(() => {});

  const plants = useMemo(() => buildPlants(days), [days]);
  const flowers = useMemo(() => plants.filter(p => p.read).sort((a, b) => a.depth - b.depth), [plants]);
  const activeIndex = at ? days.indexOf(at) : -1;

  useEffect(() => {
    activeRef.current = activeIndex;
    redrawRef.current();
  }, [activeIndex]);

  useEffect(() => {
    const field = fieldRef.current;
    const canvas = canvasRef.current;
    if (!field || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    let w = 0;
    let h = 0;
    let dpr = 1;

    const size = () => {
      const rect = field.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      w = rect.width;
      h = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    };

    const draw = () => {
      if (!w || !h) size();
      if (!w || !h) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const t = still ? 0 : performance.now() / 1000;
      paintMeadow(ctx, w, h, plants, flowers, activeRef.current, t);
    };

    redrawRef.current = draw;
    size();
    draw();

    const ro = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => { size(); draw(); })
      : null;
    ro?.observe(field);

    let timer = 0;
    const io = !still && typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(([entry]) => {
          window.clearInterval(timer);
          if (entry.isIntersecting) {
            draw();
            timer = window.setInterval(() => { if (!document.hidden) draw(); }, 1000 / 20);
          }
        })
      : null;
    io?.observe(field);

    return () => {
      redrawRef.current = () => {};
      window.clearInterval(timer);
      ro?.disconnect();
      io?.disconnect();
    };
  }, [plants, flowers]);

  const point = (e: React.PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const padX = padFor(box.width);
    const u = (e.clientX - box.left - padX) / Math.max(1, box.width - padX * 2);
    const idx = Math.max(0, Math.min(days.length - 1, Math.floor(u * days.length)));
    const day = days[idx];
    setAt(day && !day.future ? day : null);
  };

  return (
    <div className="meadow">
      <div
        ref={fieldRef}
        className="meadow-field"
        role="img"
        aria-label={label}
        onPointerMove={point}
        onPointerDown={point}
        onPointerLeave={() => setAt(null)}
      >
        <canvas ref={canvasRef} className="meadow-canvas" aria-hidden />
        {at && (
          <span className="meadow-day" style={{ left: `clamp(80px, ${((activeIndex + 0.5) / days.length) * 100}%, 100% - 80px)` }}>
            <strong>{at.date.toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}</strong>
            {at.minutes ? readingTime(at.minutes) : 'No reading'}
          </span>
        )}
      </div>
      <p className="meadow-months" aria-hidden>{MONTHS.map(m => <span key={m}>{m}</span>)}</p>
    </div>
  );
}
