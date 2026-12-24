import type { SavedWord } from './storage';

/** The same word in the same language is one entry, wherever it was met. */
export const wordId = (word: string, language: string) => `${language}:${word.toLowerCase()}`;

/** Combines two lists. A word removed on one device goes from the other, unless it was saved again since. */
export function mergeWords(mine: SavedWord[], theirs: SavedWord[], deletions: Record<string, number> = {}): SavedWord[] {
  const all = new Map(mine.map(w => [w.id, w]));
  for (const w of theirs) {
    const known = all.get(w.id);
    if (!known || w.created_at > known.created_at) all.set(w.id, w);
  }
  return [...all.values()].filter(w => !((deletions[`word:${w.id}`] ?? 0) > Date.parse(w.created_at)));
}

const html = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').trim();

/** Where the word is in its sentence, as [before, the word, after]. Null if it's in some other form there. */
export function around(sentence: string, word: string): [string, string, string] | null {
  const at = sentence.toLowerCase().indexOf(word.toLowerCase());
  return at < 0 ? null : [sentence.slice(0, at), sentence.slice(at, at + word.length), sentence.slice(at + word.length)];
}

function inSentence({ sentence = '', met, word }: SavedWord): string {
  const line = sentence.replace(/\s+/g, ' ').trim();
  const parts = around(line, met ?? word);
  return parts ? `${html(`${parts[0]}\u0001${parts[1]}\u0002${parts[2]}`).replace('\u0001', '<b>').replace('\u0002', '</b>')}` : html(line);
}

/** A text file Anki can import: the word where it was met on one side, what it means on the other. */
export function toAnki(words: SavedWord[]): string {
  const cards = words.map(w => {
    const front = [`<b>${html(w.word)}</b>`, inSentence(w)].filter(Boolean).join('<br><br>');
    const back = [html(w.meaning).replace(/\s*\n\s*/g, '<br>'), w.title && `<i>${html(w.title)}</i>`].filter(Boolean).join('<br><br>');
    return [front, back].map(side => side.replace(/[\t\n]/g, ' ')).join('\t');
  });
  return `${['#separator:tab', '#html:true', '#deck:bide', '#columns:Front\tBack', ...cards].join('\n')}\n`;
}
