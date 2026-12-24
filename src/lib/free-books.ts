export interface FreeBook {
  /** Its number at Project Gutenberg. */
  id: number;
  title: string;
  author?: string;
  /** Where the EPUB is. Only a link can fetch it, as their files can't be read from another site. */
  file: string;
}

const HOME = 'https://www.gutenberg.org/ebooks';
type Get = (url: string, init?: RequestInit) => Promise<Response>;

/** Searches Project Gutenberg, which has the classics for free. Only the words searched for are sent. */
export async function findFreeBooks(query: string, signal?: AbortSignal, get: Get = (url, init) => fetch(url, init)): Promise<FreeBook[]> {
  const response = await get(`${HOME}/search.opds/?${new URLSearchParams({ query: query.trim() })}`, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!response.ok) throw new Error(`Project Gutenberg answered ${response.status}`);
  const feed = new DOMParser().parseFromString(await response.text(), 'application/xml');
  if (feed.documentElement.localName !== 'feed') throw new Error('Project Gutenberg answered with something else');
  return [...feed.getElementsByTagName('entry')].flatMap(entry => {
    const text = (name: string) => entry.getElementsByTagName(name)[0]?.textContent?.trim() || undefined;
    // Subjects and authors are entries too. Only books have a number.
    const id = Number(text('id')?.match(/\/ebooks\/(\d+)\.opds$/)?.[1]);
    const title = text('title');
    // Without an author, it says how often the book was downloaded instead.
    return id && title ? [{ id, title, author: /^\d+ downloads?$/.test(text('content') ?? '') ? undefined : text('content'), file: `${HOME}/${id}.epub3.images` }] : [];
  });
}
