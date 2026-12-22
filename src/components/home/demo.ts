// Content and state shapes for the interactive reader demo on the landing page.
// The passage is from Thoreau's *Walden* (1854), which is in the public domain.

export interface DemoSentence {
  id: string;
  text: string;
}

export const DEMO_BOOK = {
  title: 'Walden',
  author: 'Henry David Thoreau',
  chapter: 'Where I Lived, and What I Lived For',
  chapterShort: 'Ch. 2',
};

export const DEMO_PARAGRAPHS: DemoSentence[][] = [
  [
    { id: 's1', text: 'I went to the woods because I wished to live deliberately, to front only the essential facts of life, and see if I could not learn what it had to teach, and not, when I came to die, discover that I had not lived.' },
    { id: 's2', text: 'I did not wish to live what was not life, living is so dear; nor did I wish to practise resignation, unless it was quite necessary.' },
  ],
  [
    { id: 's3', text: 'Our life is frittered away by detail.' },
    { id: 's4', text: 'An honest man has hardly need to count more than his ten fingers, or in extreme cases he may add his ten toes, and lump the rest.' },
    { id: 's5', text: 'Simplicity, simplicity, simplicity!' },
  ],
];

export const SENTENCE_TEXT: Record<string, string> = Object.fromEntries(
  DEMO_PARAGRAPHS.flat().map(s => [s.id, s.text]),
);

/** Same five colors the real highlight menu offers. */
export const HIGHLIGHT_COLORS = [
  { name: 'Yellow', value: '#ffd54f' },
  { name: 'Green', value: '#81c784' },
  { name: 'Pink', value: '#f06292' },
  { name: 'Blue', value: '#4fc3f7' },
  { name: 'Purple', value: '#ba68c8' },
] as const;

export interface DemoHighlight {
  id: string; // sentence id
  color: string;
  note?: string;
  order: number; // creation order, newest has the highest number
}

export const SEED_HIGHLIGHTS: DemoHighlight[] = [
  { id: 's1', color: '#ffd54f', note: 'The whole book in one sentence.', order: 1 },
  { id: 's3', color: '#4fc3f7', order: 2 },
];

export type DemoTheme = 'ink' | 'paper' | 'sepia';
