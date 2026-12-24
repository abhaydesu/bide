export const NO_ROOM = 'There’s no room left for this book in your browser. Delete a few from your library, then try again.';
const NOT_ADDED = 'Couldn’t add that book. Check the file isn’t damaged and try again.';

/** Whether something wasn't saved because the browser, or the device, is out of space. */
export function isFull(err: unknown): boolean {
  const { name = '', message = '' } = (err ?? {}) as Partial<Error>;
  return /quota/i.test(name) || /quota|full disk|disk is full|(not enough|no) (disk )?space/i.test(message);
}

/** What to say when a book couldn't be added. */
export const whyNotAdded = (err: unknown) => (isFull(err) ? NO_ROOM : NOT_ADDED);

export function fileSize(bytes: number): string {
  const [size, unit] = bytes >= 1e9 ? [bytes / 1e9, 'GB'] : bytes >= 1e6 ? [bytes / 1e6, 'MB'] : [Math.max(1, bytes / 1e3), 'KB'];
  return `${size < 10 && unit !== 'KB' ? Number(size.toFixed(1)) : Math.round(size)} ${unit}`;
}
