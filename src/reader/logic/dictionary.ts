export interface Definition {
  word: string;
  /** In words, like "French". */
  language: string;
  parts: { part: string; meanings: string[] }[];
}

const API = 'https://en.wiktionary.org/api/rest_v1/page/definition/';
const MEANINGS = 4;

/** The word or short phrase in a selection, without the punctuation around it. */
export function wordFrom(selection: string): string | null {
  const word = selection.trim().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').replace(/[’']s$/, '');
  return word && word.length <= 40 && word.split(/\s+/).length <= 3 ? word : null;
}

export const pageFor = ({ word, language }: Pick<Definition, 'word' | 'language'>) =>
  `https://en.wiktionary.org/wiki/${encodeURIComponent(word)}#${encodeURIComponent(language.replace(/ /g, '_'))}`;

function plainText(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('style, script, ol, ul, dl').forEach(el => el.remove());
  return doc.body.textContent!.replace(/\s+/g, ' ').trim();
}

interface Entry {
  partOfSpeech: string;
  language: string;
  definitions: { definition: string }[];
}

type Get = (url: string, init?: RequestInit) => Promise<Response>;

/** Wiktionary in English explains words from every language. The book's own comes first, as "chat" is a different thing in French. */
async function fetchWord(word: string, language: string, get: Get, signal?: AbortSignal): Promise<Definition | null> {
  const response = await get(API + encodeURIComponent(word), { signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Wiktionary answered ${response.status}`);
  const found = (await response.json()) as Record<string, Entry[] | undefined>;
  const entries = found[language] ?? found.en ?? [];
  const parts = entries
    .map(e => ({ part: e.partOfSpeech, meanings: e.definitions.map(d => plainText(d.definition)).filter(Boolean).slice(0, MEANINGS) }))
    .filter(p => p.meanings.length);
  return parts.length ? { word, language: entries[0].language, parts } : null;
}

/** "Plural of boat" isn't what someone wanted to know. */
const FORM_OF = /\b(?:plural|participle|past|singular|tense|comparative|superlative|gerund|spelling|form)\b[^.;:]*\bof ([\p{L}’'-]+)/u;

/** "fr" from "fr-CA". */
export const languageCode = (tag: string | undefined) => tag?.trim().split(/[-_]/)[0].toLowerCase() || 'en';

/** What a word means, from Wiktionary. Null if it isn't there. Only the word itself is sent. */
export async function lookUp(word: string, language = 'en', get: Get = fetch, signal?: AbortSignal): Promise<Definition | null> {
  let found = await fetchWord(word, language, get, signal);
  if (!found && word !== word.toLowerCase()) found = await fetchWord(word.toLowerCase(), language, get, signal);
  if (!found) return null;
  const bases = found.parts.map(p => p.meanings.map(m => m.match(FORM_OF)?.[1]));
  const base = bases[0][0];
  if (base && base !== found.word && bases.flat().every(Boolean)) return (await fetchWord(base, language, get, signal)) ?? found;
  return found;
}
