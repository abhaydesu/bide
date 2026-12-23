const WORD = /[\p{L}\p{N}][\p{L}\p{N}\p{M}]*(?:['’\-‑][\p{L}\p{N}][\p{L}\p{N}\p{M}]*)*/gu;
/** Writing that runs its words together: Chinese, Japanese, Thai, Lao, Khmer and Burmese. */
const UNSPACED = /[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Thai}\p{sc=Lao}\p{sc=Khmer}\p{sc=Myanmar}]/u;

export function countWords(text: string): number {
  const clean = text.replace(/\u00ad/g, '');
  if (!UNSPACED.test(clean)) return clean.match(WORD)?.length ?? 0;
  let words = 0;
  for (const { isWordLike } of new Intl.Segmenter(undefined, { granularity: 'word' }).segment(clean)) if (isWordLike) words++;
  return words;
}

/** Faster than nearly anyone reads. Anything beyond it is turning pages, not reading them. */
const FASTEST = 800 / 60_000;
/** About two dense pages: the most that can be on the screen at once. */
const SCREENFUL = 1500;

/**
 * Works out how many words were read from how far someone moved through a book, and how long they took.
 * Jumps don't count, nor does going back, nor flicking ahead faster than anyone reads. Times are in milliseconds.
 */
export class WordMeter {
  #moves: { fraction: number; now: number; jumped: boolean }[] = [];
  #jumped = true; // opening the book lands somewhere too
  #furthest = 0;
  #last: number;
  /** The most words there has been time to read, and that haven't been counted yet. */
  #time = 0;

  constructor(now: number) {
    this.#last = now;
  }

  /** The next move is a jump: from the contents, a link, a search, or the bar along the bottom. */
  jump() {
    this.#jumped = true;
  }

  moved(fraction: number, now: number) {
    if (!Number.isFinite(fraction)) return;
    this.#moves.push({ fraction, now, jumped: this.#jumped });
    this.#jumped = false;
  }

  /** The words read since this was last asked. Moves wait here until the length of the book is known. */
  take(total: number | null): number {
    if (total === null) return 0;
    let words = 0;
    for (const { fraction, now, jumped } of this.#moves) {
      this.#time = Math.min(SCREENFUL, this.#time + Math.max(0, now - this.#last) * FASTEST);
      this.#last = now;
      if (jumped) {
        this.#furthest = fraction;
        continue;
      }
      const read = Math.min(this.#time, Math.max(0, fraction - this.#furthest) * total);
      this.#furthest = Math.max(this.#furthest, fraction);
      this.#time -= read;
      words += read;
    }
    this.#moves = [];
    return words;
  }
}
