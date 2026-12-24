import type { FoliateBook, TocItem } from './epub.js';
import type { Overlayer } from './overlayer.js';

export interface Contents {
  index: number;
  doc: Document;
  overlayer?: Overlayer;
}

/** `foliate-paginator`, or `foliate-fxl` for books with fixed pages, which has fewer abilities. */
export interface Renderer extends HTMLElement {
  goTo(target: { index: number; anchor?: number | ((doc: Document) => Range | Element | number) }): Promise<void>;
  getContents(): Contents[];
  scrollToAnchor?(anchor: Range | number): Promise<void>;
  scrollByPixels?(distance: number): void;
  setStyles?(styles: string | [string, string]): void;
  start?: number;
  end?: number;
  viewSize?: number;
  atEnd?: boolean;
}

export interface Relocation {
  fraction: number;
  section: { current: number; total: number };
  location: { current: number; next: number; total: number };
  /** Minutes. */
  time: { section: number; total: number };
  tocItem?: TocItem | null;
  cfi: string;
  range?: Range;
}

export class View extends HTMLElement {
  book: FoliateBook;
  renderer: Renderer;
  isFixedLayout: boolean;
  lastLocation?: Relocation;
  history: EventTarget & { back(): void; canGoBack: boolean };
  open(book: FoliateBook): Promise<void>;
  close(): void;
  init(options: { lastLocation?: string; showTextStart?: boolean }): Promise<void>;
  goTo(target: string | number): Promise<unknown>;
  goToFraction(fraction: number): Promise<void>;
  next(distance?: number): Promise<void>;
  prev(distance?: number): Promise<void>;
  goLeft(): Promise<void>;
  goRight(): Promise<void>;
  addAnnotation(annotation: { value: string }): Promise<unknown>;
  deleteAnnotation(annotation: { value: string }): Promise<unknown>;
  getCFI(index: number, range?: Range): string;
  resolveCFI(cfi: string): { index: number; anchor: (doc: Document) => Range };
  getProgressOf(index: number, range?: Range): { tocItem?: TocItem | null };
  getSectionFractions(): number[];
  deselect(): void;
}
