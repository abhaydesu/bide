import localforage from 'localforage';
import { describeBook } from './books';
import { Connection, oneTabAtATime } from './connection';
import { fingerprint } from './hash';
import { getAllBookMetadata, getAllHighlights } from './storage';
import type { BookMetadata, Highlight } from './storage';

const API = 'https://readwise.io/api/v2';
const KEY = 'bide_readwise';
const NAME = 'Readwise';

interface Saved {
  token: string;
  /** What was sent of each highlight, by its id. Dates won't do, as one from another device or a Kindle can turn up late. */
  sent: Record<string, string>;
}
type Get = (url: string, init?: RequestInit) => Promise<Response>;

const wordsOf = (h: Highlight) => fingerprint(`${h.text}\n${h.note ?? ''}`);

/** Readwise knows a highlight by its book and its words, so sending one again updates its note. */
function forReadwise(book: BookMetadata, h: Highlight) {
  const { title, author } = describeBook(book);
  return {
    text: h.text.slice(0, 8000),
    title: title.slice(0, 500),
    author: author?.slice(0, 1000),
    source_type: 'bide',
    category: 'books',
    note: h.note || undefined,
    highlighted_at: h.created_at,
    ...(h.pdf ? { location: h.pdf[0].page, location_type: 'page' } : h.location !== undefined ? { location: h.location, location_type: 'location' } : {}),
  };
}

/** Sends highlights to someone's Readwise. The token stays in this browser, out of backups and synced folders. */
export class Readwise extends Connection {
  #saved: Saved | null = null;
  #get: Get;
  #most: number;

  constructor(get: Get = (url, init) => fetch(url, init), most = 500) {
    super();
    this.#get = get;
    this.#most = most;
  }

  #ask(path: string, token: string, body?: unknown) {
    return this.#get(`${API}${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: `Token ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
  }

  async start() {
    this.#saved ??= await localforage.getItem<Saved>(KEY);
    await this.run();
  }

  /** Throws, with words to show, when the token is no good. */
  async connect(token: string) {
    const saved = { token: token.trim(), sent: {} };
    let answer: Response;
    try {
      answer = await this.#ask('/auth/', saved.token);
    } catch {
      throw new Error('Readwise couldn’t be reached. Check your connection and try again.');
    }
    if (!answer.ok) throw new Error(answer.status === 401 || answer.status === 403 ? 'Readwise doesn’t know this token. Copy it again from readwise.io.' : 'Readwise isn’t answering. Try again in a moment.');
    this.#saved = saved;
    await localforage.setItem(KEY, saved);
    await this.run();
  }

  async disconnect() {
    await this.finished();
    this.#saved = null;
    await localforage.removeItem(KEY);
    this.set({ status: 'off' });
  }

  protected async work() {
    if (!this.#saved) return;
    this.set({ status: 'syncing', folder: NAME });
    try {
      await oneTabAtATime('bide-readwise', async () => {
        const saved = await localforage.getItem<Saved>(KEY); // another tab may have got further
        if (!saved) return;
        const books = new Map((await getAllBookMetadata()).map(b => [b.id, b]));
        const fresh = (await getAllHighlights([...books.values()])).filter(h => saved.sent[h.id] !== wordsOf(h));
        for (let i = 0; i < fresh.length; i += this.#most) {
          const part = fresh.slice(i, i + this.#most);
          const answer = await this.#ask('/highlights/', saved.token, { highlights: part.map(h => forReadwise(books.get(h.book_id)!, h)) });
          if (!answer.ok) throw new Error(`Readwise answered ${answer.status}`);
          for (const h of part) saved.sent[h.id] = wordsOf(h);
          await localforage.setItem(KEY, saved);
        }
      });
      this.set({ status: 'on', folder: NAME, at: Date.now() });
    } catch (err) {
      console.error('Couldn’t send highlights to Readwise:', err);
      const refused = /answered 40[13]/.test(String(err));
      this.set({ status: 'trouble', folder: NAME, message: refused ? 'Readwise no longer accepts your token. Stop, then connect again with a new one.' : 'Readwise couldn’t be reached. Bide will try again the next time you open it.' });
    }
  }
}

export const readwise = new Readwise();
