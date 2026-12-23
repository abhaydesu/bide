import { useMemo, useState, type MouseEvent, type ReactNode } from 'react';
import { FEATHERS, NEWCOMERS, ON_THE_CLIFF, SAILS } from './cast';
import { LivingPainting } from './LivingPainting';
import { CLIFF } from './paintings';
import { coverCrop, type Person } from './people';

type Point = [number, number];
const FOCUS: Point = [0.55, 0];
const MOST_READERS = 12;
const MOST_BOATS = 8;
const MOST_BIRDS = 9;
const SKY_ENDS = 0.355;

// Outlines traced over the painting, as fractions of its width and height.
const GRASS: Point[] = [[0.47, 0.47], [0.5, 0.43], [0.58, 0.43], [0.62, 0.5], [0.71, 0.5], [0.75, 0.46], [0.88, 0.48], [0.97, 0.51], [1, 0.51], [1, 1], [0, 1], [0, 0.8], [0.4, 0.8], [0.51, 0.7], [0.49, 0.55]];
const SEA: Point[] = [[0, 0.385], [0.44, 0.385], [0.4, 0.46], [0.41, 0.6], [0.39, 0.7], [0, 0.7]];

const inSky = ([, v]: Point) => v < SKY_ENDS;

function inside([x, y]: Point, shape: Point[]) {
  let hit = false;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
    const [xi, yi] = shape[i];
    const [xj, yj] = shape[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];
// Things further down the painting are closer, so they're bigger.
const readerSize = (v: number) => Math.min(0.17, 0.085 + (v - 0.545) * 0.36);
const boatSize = (v: number) => 0.03 + (v - 0.375) * 0.3;

interface Props {
  night: boolean;
  /** Heading and button, set in the sky. */
  children: ReactNode;
}

/** The last scene. Tap the grass and someone sits down to read, the sea and a boat sails in, the sky and a bird flies off. */
export function Clifftop({ night, children }: Props) {
  const [readers, setReaders] = useState<Person[]>([]);
  const [boats, setBoats] = useState<Person[]>([]);
  const [birds, setBirds] = useState<Person[]>([]);
  // Whoever is closest is painted last, in front of the others.
  const scene = useMemo(() => [...boats, ...ON_THE_CLIFF, ...readers, ...birds].sort((a, b) => a.v - b.v), [boats, readers, birds]);

  const pointAt = (e: MouseEvent<HTMLElement>): Point => {
    const r = e.currentTarget.getBoundingClientRect();
    const crop = coverCrop(CLIFF.ratio, 1, r.width, r.height, FOCUS);
    return [crop.x + ((e.clientX - r.left) / r.width) * crop.w, crop.y + ((e.clientY - r.top) / r.height) * crop.h];
  };

  const onTap = (e: MouseEvent<HTMLElement>) => {
    const at = pointAt(e);
    const [u, v] = at;
    if (inside(at, GRASS)) {
      const reader: Person = {
        pose: pick(['sit', 'cross', 'prone']), u, v, size: readerSize(v), look: pick(NEWCOMERS),
        flip: Math.random() < 0.5, born: performance.now(),
      };
      setReaders(r => [...r, reader].slice(-MOST_READERS));
    } else if (inside(at, SEA)) {
      const boat: Person = {
        pose: 'boat', u, v, size: boatSize(v), look: pick(SAILS), born: performance.now(),
        walkTo: u < 0.2 ? u + 0.12 : u - 0.12, seconds: 150,
      };
      setBoats(b => [...b, boat].slice(-MOST_BOATS));
    } else if (inSky(at)) {
      const bird: Person = {
        pose: 'bird', u, v, size: 0.046 + Math.random() * 0.024, look: pick(FEATHERS), born: performance.now(),
        flip: Math.random() < 0.5, seconds: 42 + Math.random() * 26,
      };
      setBirds(b => [...b, bird].slice(-MOST_BIRDS));
    }
  };

  return (
    <section className="l-close">
      <LivingPainting
        painting={CLIFF}
        people={scene}
        label="People reading on a clifftop above the sea, after a painting by Claude Monet"
        focus={FOCUS}
        light={night ? 'night' : 'day'}
        unveil
        className="l-close-art"
      />
      <div
        className="l-close-tap"
        onClick={onTap}
        onMouseMove={e => {
          const at = pointAt(e);
          e.currentTarget.style.cursor = inside(at, GRASS) || inside(at, SEA) || inSky(at) ? 'pointer' : '';
        }}
      />
      <div className="l-close-text">{children}</div>
    </section>
  );
}
