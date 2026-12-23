// Geometry for the icons, on a 24 by 24 grid. From the Duo set in Interract.
type Point = readonly [number, number];
export type Direction = 'right' | 'down' | 'left' | 'up';

const round = (v: number) => +v.toFixed(3);
const at = ([x, y]: Point) => `${round(x)} ${round(y)}`;

/** A rounded rectangle whose corners ease in, softer than a plain arc. */
export function squircle(x: number, y: number, w: number, h: number, r: number): string {
  const p = Math.min(r * 1.3, w / 2 - 1.25, h / 2 - 1.25);
  const c = p * 0.42;
  const [l, t, rt, b] = [x, y, x + w, y + h];
  return [
    `M${round(l + p)} ${round(t)}H${round(rt - p)}`,
    `C${round(rt - c)} ${round(t)} ${round(rt)} ${round(t + c)} ${round(rt)} ${round(t + p)}V${round(b - p)}`,
    `C${round(rt)} ${round(b - c)} ${round(rt - c)} ${round(b)} ${round(rt - p)} ${round(b)}H${round(l + p)}`,
    `C${round(l + c)} ${round(b)} ${round(l)} ${round(b - c)} ${round(l)} ${round(b - p)}V${round(t + p)}`,
    `C${round(l)} ${round(t + c)} ${round(l + c)} ${round(t)} ${round(l + p)} ${round(t)}Z`,
  ].join('');
}

/** The points on either side of a corner where its curve starts and ends. */
function around(before: Point, corner: Point, after: Point, r: number): [Point, Point] {
  const toward = (to: Point): Point => {
    const [dx, dy] = [to[0] - corner[0], to[1] - corner[1]];
    const length = Math.hypot(dx, dy);
    const d = Math.min(r, length / 2);
    return [corner[0] + (dx / length) * d, corner[1] + (dy / length) * d];
  };
  return [toward(before), toward(after)];
}

/** A closed shape with soft corners. */
export function polygon(points: Point[], r: number): string {
  const corners = points.map((p, i) => {
    const [a, b] = around(points[(i - 1 + points.length) % points.length], p, points[(i + 1) % points.length], r);
    return `${i ? 'L' : 'M'}${at(a)}Q${at(p)} ${at(b)}`;
  });
  return `${corners.join('')}Z`;
}

/** A line with soft corners. */
export function bend(points: Point[], r: number): string {
  const corners = points.slice(1, -1).map((p, i) => {
    const [a, b] = around(points[i], p, points[i + 2], r);
    return `L${at(a)}Q${at(p)} ${at(b)}`;
  });
  return `M${at(points[0])}${corners.join('')}L${at(points.at(-1)!)}`;
}

/** Two shallow arcs that meet in a small round tip. */
export function chevron(cx: number, cy: number, half: number, depth: number, to: Direction): string {
  const turn = ([x, y]: Point): Point => (to === 'down' ? [-y, x] : to === 'left' ? [-x, -y] : to === 'up' ? [y, -x] : [x, y]);
  const [a, b, c, d] = ([[-depth / 2, -half], [depth / 2, -0.3], [depth / 2, 0.3], [-depth / 2, half]] as Point[])
    .map(turn).map(([x, y]): Point => [cx + x, cy + y]);
  const r = round(half * 5);
  return `M${at(a)}A${r} ${r} 0 0 1 ${at(b)}A.45 .45 0 0 1 ${at(c)}A${r} ${r} 0 0 1 ${at(d)}`;
}
