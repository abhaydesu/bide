import { useEffect, useRef } from 'react';
import { createPainter, paintTuft, type Look, type Pose } from './people';

// The canvas, as multiples of the person's height.
const w = 2;
const h = 1.55;
const base = 1.34;

interface Props {
  look: Look;
  pose: Pose;
  /** Height of a standing person, in pixels. */
  height?: number;
  flip?: boolean;
  seed?: number;
  className?: string;
}

/** One painted person on their own, on a patch of grass. */
export function Sprite({ look, pose, height = 92, flip, seed = 4, className = '' }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const paint = createPainter();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = height * w * dpr;
    canvas.height = height * h * dpr;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const draw = () => {
      if (document.hidden) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const t = still ? 2 : performance.now() / 1000 + seed * 1.7;
      paintTuft(ctx, height * w * 0.5, height * base, height / 100, seed);
      paint(ctx, pose, look, t, height * w * 0.5, height * base, height, !!flip, seed, false);
    };
    draw();
    if (still) return;
    let id = 0;
    const io = new IntersectionObserver(([e]) => {
      window.clearInterval(id);
      if (e.isIntersecting) id = window.setInterval(draw, 1000 / 12);
    });
    io.observe(canvas);
    return () => {
      window.clearInterval(id);
      io.disconnect();
    };
  }, [look, pose, height, flip, seed]);
  return <canvas ref={ref} aria-hidden className={`sprite ${className}`} style={{ width: height * w, height: height * h }} />;
}
