import type { Highlight, ReadingPosition } from '../lib/storage';
import type { Sentence } from './logic/narrator';
import type { ReaderSettings } from './logic/settings';
import type { PageTheme } from './logic/themes';

export interface Chapter {
  id: number;
  label: string;
  target: string | number;
  children: Chapter[];
}

/** Where someone is in a book. */
export interface Place {
  /** How much of the book has been read, from 0 to 1. */
  fraction: number;
  page: number;
  pages: number;
  chapter?: string;
  chapterId?: number;
  minutesLeftInChapter?: number;
  position: ReadingPosition;
  atEnd: boolean;
  /** When scrolling one chapter at a time: the bottom has been reached and there's more after it. */
  chapterDone?: boolean;
}

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

type HighlightPlace = Pick<Highlight, 'cfi_range' | 'pdf' | 'chapter'>;

/** Text that was selected, or a highlight that was tapped, and where on the screen it is. */
export interface Selected {
  text: string;
  box: Box;
  place: HighlightPlace;
  highlight?: Highlight;
}

interface SearchHit {
  target: string | number;
  before: string;
  match: string;
  after: string;
}

export interface SearchGroup {
  label: string;
  hits: SearchHit[];
}

export interface SpokenSentence extends Sentence {
  range: Range;
}

/** What the reader's controls can ask of the page, whether it's showing an EPUB or a PDF. */
export interface StageHandle {
  next: (animate?: boolean) => void;
  previous: (animate?: boolean) => void;
  goTo: (target: string | number) => void;
  goToFraction: (fraction: number) => void;
  /** To where someone was before following a link or a search result. */
  goBack: () => void;
  search: (query: string, signal: AbortSignal) => AsyncGenerator<SearchGroup>;
  /** Marks these results on the page. An empty query takes the marks away. */
  showHits: (query: string) => void;
  /** Every word in the book. It reads all of it, a little at a time, so ask once. */
  countWords: (signal: AbortSignal) => Promise<number>;
  clearSelection: () => void;
  /** Scrolls down a little. False once there's nothing more. */
  scrollBy: (pixels: number) => boolean;
  /** The next chapter, for when scrolling stops at the end of one. */
  nextChapter: () => void;
  /** Only for books that can be read aloud. */
  aloud?: {
    here: () => { sentences: SpokenSentence[]; from: number; language: string };
    next: () => Promise<SpokenSentence[] | null>;
    show: (sentence: SpokenSentence | null) => void;
  };
}

export interface StageProps {
  file: File;
  start: ReadingPosition | null;
  settings: ReaderSettings;
  theme: PageTheme;
  highlights: Highlight[];
  onReady: (book: { chapters: Chapter[]; chapterMarks: number[]; canListen: boolean }) => void;
  onPlace: (place: Place) => void;
  onSelect: (selected: Selected | null) => void;
  /** A tap on the page that didn't hit a link or a highlight, in window coordinates. */
  onTap: (x: number, y: number) => void;
  onKey: (event: KeyboardEvent) => void;
  onError: (message: string) => void;
  /** A link or search result was followed, so there's somewhere to go back to. */
  onJump: () => void;
}
