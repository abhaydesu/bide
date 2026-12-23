export interface Sentence {
  text: string;
}

export interface SpeakOptions {
  rate: number;
  voice: string;
}

/** Says one thing and calls back when it's done. Returns a way to stop it. */
export type Speak = (text: string, options: SpeakOptions, done: () => void) => () => void;

type Status = 'idle' | 'playing' | 'paused' | 'done';

interface Options<S extends Sentence> {
  speak: Speak;
  /** The sentences after these ones, or null at the end of the book. */
  nextPassage: () => Promise<S[] | null>;
}

/** Reads sentences aloud in order, moving to the next part of the book when it runs out. */
export class Narrator<S extends Sentence = Sentence> {
  state: { status: Status; index: number; sentence: S | null } = { status: 'idle', index: 0, sentence: null };
  #passage: S[] = [];
  #silence: (() => void) | null = null;
  #listeners = new Set<() => void>();
  #options: SpeakOptions = { rate: 1, voice: '' };
  #speak: Speak;
  #nextPassage: () => Promise<S[] | null>;
  /** Changes whenever something interrupts, so late callbacks know they no longer count. */
  #turn = 0;

  constructor({ speak, nextPassage }: Options<S>) {
    this.#speak = speak;
    this.#nextPassage = nextPassage;
  }

  subscribe(listener: () => void) {
    this.#listeners.add(listener);
    return () => { this.#listeners.delete(listener); };
  }

  #set(status: Status, index = this.state.index) {
    this.state = { status, index, sentence: this.#passage[index] ?? null };
    this.#listeners.forEach(listener => listener());
  }

  #hush() {
    this.#turn += 1;
    this.#silence?.();
    this.#silence = null;
  }

  #say(index: number) {
    this.#hush();
    const turn = this.#turn;
    this.#set('playing', index);
    this.#silence = this.#speak(this.#passage[index].text, this.#options, () => {
      if (turn !== this.#turn) return;
      if (index + 1 < this.#passage.length) this.#say(index + 1);
      else void this.#turnPage(turn);
    });
  }

  async #turnPage(turn: number) {
    let next: S[] | null = null;
    do {
      next = await this.#nextPassage();
      if (turn !== this.#turn) return;
    } while (next?.length === 0); // a picture, or a blank page
    if (next) {
      this.#passage = next;
      this.#say(0);
    } else {
      this.#set('done');
    }
  }

  start(passage: S[], from = 0) {
    this.#hush();
    this.#passage = passage;
    if (passage.length) this.#say(Math.min(Math.max(0, from), passage.length - 1));
    else void this.#turnPage(this.#turn);
  }

  pause() {
    if (this.state.status !== 'playing') return;
    this.#hush();
    this.#set('paused');
  }

  resume() {
    if (this.state.status === 'paused') this.#say(this.state.index);
  }

  skip(by: number) {
    if (this.#passage.length) this.#say(Math.min(Math.max(0, this.state.index + by), this.#passage.length - 1));
  }

  /** Takes effect straight away, starting the sentence again. */
  setOptions(options: SpeakOptions) {
    const changed = options.rate !== this.#options.rate || options.voice !== this.#options.voice;
    this.#options = options;
    if (changed && this.state.status === 'playing') this.#say(this.state.index);
  }

  stop() {
    this.#hush();
    this.#passage = [];
    this.#set('idle', 0);
  }
}
