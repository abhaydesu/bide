// Ink illustrations and brush accents for the landing page.
//
// The character drawings are from Open Doodles by Pablo Stanley (CC0, opendoodles.com),
// cropped and kept as static files in /public/doodles. They're drawn in near-black ink on
// a transparent background, so CSS filters turn them white on dark panels and in dark mode.

import type { ReactNode } from 'react';

const SIZES = {
  reading: [614, 708],
  groovy: [920, 755],
  loving: [864, 623],
  laying: [985, 531],
  meditating: [883, 683],
  dancing: [843, 715],
  'sitting-reading': [908, 724],
  'reading-side': [973, 610],
  sprinting: [976, 641],
  unboxing: [854, 671],
  sitting: [784, 725],
  plant: [830, 779],
  clumsy: [988, 788],
  coffee: [937, 728],
  'roller-skating': [945, 713],
  float: [1046, 749],
  levitate: [995, 557],
  sleek: [924, 713],
  zombieing: [723, 680],
  strolling: [763, 739],
  chilling: [953, 614],
  doggie: [929, 696],
} as const;

export type DoodleName = keyof typeof SIZES;

/**
 * One ink drawing. `light` draws it in white, for dark panels.
 * Decorative by default; pass `alt` when the picture carries meaning.
 */
export function Doodle({
  name,
  className = '',
  light = false,
  priority = false,
  alt = '',
}: {
  name: DoodleName;
  className?: string;
  light?: boolean;
  priority?: boolean;
  alt?: string;
}) {
  const [w, h] = SIZES[name];
  return (
    <img
      src={`/doodles/${name}.svg`}
      width={w}
      height={h}
      alt={alt}
      aria-hidden={alt ? undefined : true}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : undefined}
      decoding="async"
      draggable={false}
      className={`doodle-img select-none ${light ? 'doodle-light' : ''} ${className}`}
    />
  );
}

/**
 * A hollow four-point sparkle drawn like a brush outline: two concave stars,
 * the inner one slightly smaller and off-centre, so the line swells and tapers.
 */
export function Sparkle({ className = '', flip = false }: { className?: string; flip?: boolean }) {
  const shape = (t: number, r: number, b: number, l: number, k: number, dx = 0, dy = 0) =>
    `M${50 + dx} ${50 - t + dy}` +
    ` C${50 + k + dx} ${50 - k + dy} ${50 + k + dx} ${50 - k + dy} ${50 + r + dx} ${50 + dy}` +
    ` C${50 + k + dx} ${50 + k + dy} ${50 + k + dx} ${50 + k + dy} ${50 + dx} ${50 + b + dy}` +
    ` C${50 - k + dx} ${50 + k + dy} ${50 - k + dx} ${50 + k + dy} ${50 - l + dx} ${50 + dy}` +
    ` C${50 - k + dx} ${50 - k + dy} ${50 - k + dx} ${50 - k + dy} ${50 + dx} ${50 - t + dy}Z`;
  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden
      className={`sparkle ${className}`}
      style={flip ? { transform: 'scaleX(-1)' } : undefined}
    >
      <path
        fillRule="evenodd"
        fill="currentColor"
        d={`${shape(48, 44, 42, 50, 9)} ${shape(41, 37, 36, 42, 5, 1.5, 1)}`}
      />
    </svg>
  );
}

/** A loose, tapered brush stroke under a key word in a heading. */
export function Underline({ children }: { children: ReactNode }) {
  return (
    <span className="relative inline-block whitespace-nowrap">
      {children}
      <svg
        aria-hidden
        viewBox="0 0 200 30"
        preserveAspectRatio="none"
        className="brush-underline absolute left-[2%] w-[98%] h-[0.36em] bottom-[-0.24em] overflow-visible"
      >
        <path
          fill="currentColor"
          d="M2 15C34 9 92 4 150 6C170 7 186 8 198 11C186 10 168 10 150 10.5C96 12 40 16 4 19C1 19 0 16 2 15Z"
        />
        <path
          fill="currentColor"
          d="M46 23C82 19 128 17 172 19C176 19.4 176 21.6 172 21.6C130 21 86 23 48 26C44 26.3 43 23.4 46 23Z"
        />
      </svg>
    </span>
  );
}
