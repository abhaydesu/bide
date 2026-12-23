const MINUTE = 60_000;
/** Long enough for a dense page, short enough that a forgotten tab doesn't count as an evening of reading. */
const IDLE_AFTER = 5 * MINUTE;

/** Counts minutes spent reading. Times are passed in, in milliseconds. */
export class ReadingClock {
  #counted: number;
  #lastActive: number;
  #paused = false;
  #minutes = 0;

  constructor(now: number) {
    this.#counted = now;
    this.#lastActive = now;
  }

  #count(now: number) {
    if (!this.#paused) this.#minutes += Math.max(0, Math.min(now, this.#lastActive + IDLE_AFTER) - this.#counted) / MINUTE;
    this.#counted = now;
  }

  /** A page was turned, or something else showed that someone is there. */
  active(now: number) {
    this.#count(now);
    this.#lastActive = now;
  }

  pause(now: number) {
    this.#count(now);
    this.#paused = true;
  }

  resume(now: number) {
    this.#count(now);
    this.#paused = false;
    this.#lastActive = now;
  }

  /** The minutes since this was last asked. */
  take(now: number): number {
    this.#count(now);
    const minutes = this.#minutes;
    this.#minutes = 0;
    return minutes;
  }
}
