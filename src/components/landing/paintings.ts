// Public domain paintings used on the landing page. Each has a smaller file for
// phones and a tiny inline preview to show while the real one loads.

export interface Painting {
  src: string;
  small: string;
  preview: string;
  /** Width divided by height. */
  ratio: number;
  /** Where the sky ends, as a fraction of the height. The wind treats sky, sea and grass differently. */
  horizon: number;
}

/** Claude Monet, Poppy Field (Giverny), 1890–91. Art Institute of Chicago. */
export const POPPIES: Painting = {
  src: '/paintings/poppies.avif',
  small: '/paintings/poppies-small.avif',
  preview: 'data:image/webp;base64,UklGRmwAAABXRUJQVlA4IGAAAABQAwCdASoUAA0ALplotFoiqCgoCACYSzAE6ZQAHbG4LDQNwAD3pwE99KZv1kW4IHfl3GYdBAQavwg1hIj8S8ElJJLshp8m+gQCjyc7BdbuZaBPceigUfwc8onhSYx+AAA=',
  ratio: 2000 / 1302,
  horizon: 0.69,
};

/** Claude Monet, Cliff Walk at Pourville, 1882. Art Institute of Chicago. */
export const CLIFF: Painting = {
  src: '/paintings/cliff.avif',
  small: '/paintings/cliff-small.avif',
  preview: 'data:image/webp;base64,UklGRnIAAABXRUJQVlA4IGYAAADwAwCdASoUABAAPtFUo0uoJKMhsAgBABoJYgCdMoACxjDtAvqLVKeAAP32ENdf4lFzfPpQR3VdFIQUWqFAycygXli4CW54jSXUr9MflutPARPkL0VKQDhNyMdD0czrqbHTFEBAAAA=',
  ratio: 2000 / 1603,
  horizon: 0.365,
};

/** Claude Monet, Low Tide at Pourville, near Dieppe, 1882. Cleveland Museum of Art. */
export const LOW_TIDE: Painting = {
  src: '/paintings/lowtide.avif',
  small: '/paintings/lowtide.avif',
  preview: 'data:image/webp;base64,UklGRloAAABXRUJQVlA4IE4AAABQAwCdASoUAA8APtFWo0uoJKMhsAgBABoJYgCdAAxjEtr8TADpMNMuvCZX3wIhH0+YRy9Uhw4qX4GjHjvmxdjQwUynQ5pOM+hE+dpAAAA=',
  ratio: 1300 / 958,
  horizon: 0.555,
};
