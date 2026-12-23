import type { Look, Person } from './people';

/** Clothes for people inside a painting. */
const PAINTED = {
  straw: { top: '#fbf4e6', bottom: '#3c5fae', hair: '#5a3426', skin: '#efb893', hat: '#ecc367', skirt: true },
  navy: { top: '#263a6e', bottom: '#f3ead6', hair: '#2a2024', skin: '#c98c66' },
  yellow: { top: '#f2bd45', bottom: '#35557a', hair: '#231a1c', skin: '#a86c4a' },
  parasol: { top: '#fdf6ec', bottom: '#f6ecdf', hair: '#6a3d2a', skin: '#efb893', parasol: '#e5674c', skirt: true },
  coral: { top: '#e4573d', bottom: '#f5eddc', hair: '#2a2024', skin: '#efb893' },
} satisfies Record<string, Look>;

/** Stronger colors, for people who sit on the page itself. */
export const ON_PAGE = {
  straw: { ...PAINTED.straw, top: '#e4573d', bottom: '#35557a' },
  navy: { ...PAINTED.navy, bottom: '#c9884a' },
  parasol: { ...PAINTED.parasol, top: '#4d7fb8', bottom: '#4d7fb8' },
} satisfies Record<string, Look>;

export const IN_THE_FIELD: Person[] = [
  { pose: 'walk', u: 0.33, walkTo: 0.55, seconds: 95, v: 0.745, size: 0.088, look: PAINTED.parasol, phase: 0.4 },
  { pose: 'cross', u: 0.79, v: 0.79, size: 0.115, look: PAINTED.yellow, flip: true, phase: 1.1 },
  { pose: 'sit', u: 0.27, v: 0.86, size: 0.14, look: PAINTED.straw, phase: 0 },
  { pose: 'prone', u: 0.62, v: 0.875, size: 0.14, look: PAINTED.navy, phase: 2.3 },
];

export const BY_THE_SEA: Person[] = [
  { pose: 'cross', u: 0.72, v: 0.965, size: 0.17, look: PAINTED.coral, flip: true, phase: 1 },
];

export const ON_THE_CLIFF: Person[] = [
  { pose: 'sit', u: 0.535, v: 0.49, size: 0.075, look: PAINTED.straw, flip: true, phase: 2.2 },
  { pose: 'cross', u: 0.86, v: 0.545, size: 0.085, look: PAINTED.yellow, flip: true, phase: 1 },
  { pose: 'sit', u: 0.66, v: 0.615, size: 0.11, look: PAINTED.navy, flip: true, phase: 0 },
  { pose: 'prone', u: 0.76, v: 0.665, size: 0.125, look: PAINTED.coral, flip: true, phase: 1.6 },
];

/** The library's strip of the same field, with the left side kept clear for a book cover. */
export const IN_THE_LIBRARY: Person[] = [
  { pose: 'walk', u: 0.5, walkTo: 0.68, seconds: 90, v: 0.745, size: 0.088, look: PAINTED.parasol, phase: 0.4 },
  { pose: 'cross', u: 0.82, v: 0.8, size: 0.115, look: PAINTED.yellow, flip: true, phase: 1.1 },
  { pose: 'prone', u: 0.6, v: 0.855, size: 0.13, look: PAINTED.navy, phase: 2.3 },
];

/** People who might turn up when a visitor taps the grass. */
export const NEWCOMERS: Look[] = [
  PAINTED.coral,
  PAINTED.straw,
  PAINTED.yellow,
  PAINTED.navy,
  { top: '#7fb0bd', bottom: '#f3ead6', hair: '#c98d3c', skin: '#efb893' },
  { top: '#f4b6ab', bottom: '#5b2030', hair: '#1f1a1c', skin: '#8a5438', skirt: true },
  { top: '#fbf4e6', bottom: '#2f6455', hair: '#8f8a86', skin: '#e9b08c', hat: '#e8dcc0' },
  { top: '#8f2430', bottom: '#d9c49a', hair: '#4a2a1c', skin: '#d79a72', hat: '#f2cf7c', skirt: true },
];

export const SAILS: Look[] = [
  { top: '#fbf4e6', bottom: '#5b3a2c', hair: '#3b2a22', skin: '' },
  { top: '#e5674c', bottom: '#263a6e', hair: '#3b2a22', skin: '' },
  { top: '#f2cf7c', bottom: '#2f5a55', hair: '#3b2a22', skin: '' },
];

/** Gulls, in the whites, grays and blues Monet mixed for these clouds and cliffs. */
export const FEATHERS: Look[] = [
  { top: '#f1e9dc', bottom: '#94a3b8', hair: '#4a5670', skin: '' },
  { top: '#e6ddd2', bottom: '#8393ab', hair: '#434f69', skin: '' },
  { top: '#5f6b80', bottom: '#49566f', hair: '#353f55', skin: '' },
];
