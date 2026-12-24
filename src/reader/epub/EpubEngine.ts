import '../../lib/polyfills';
import { displayColor } from '../../lib/highlights';
import type { Highlight } from '../../lib/storage';
import { countWords } from '../../lib/words';
import type { TocItem } from '../../vendor/foliate-js/epub.js';
import { Overlayer } from '../../vendor/foliate-js/overlayer.js';
import type { Contents, Relocation, View } from '../../vendor/foliate-js/view.js';
import '../../vendor/foliate-js/view.js';
import { bookStyles, markPicture, markProse, MEASURE } from '../logic/book-styles';
import { passage, type End } from '../logic/adjust';
import { readsRightToLeft } from '../logic/direction';
import { caretAt, endsOf, NO_ENDS, onScreen, withEnd, type Ends, type Move } from '../logic/ends';
import { isNoteLink, noteAt } from '../logic/footnotes';
import { readableText, splitSentences, type Readable } from '../logic/sentences';
import type { ReaderSettings } from '../logic/settings';
import { findInText, locate, searchable } from '../logic/text-search';
import type { PageTheme } from '../logic/themes';
import { openBook, type EngineType } from './open-book';
import type { BookImage, Box, Chapter, HighlightPlace, SearchGroup, Selected, SpokenSentence, StageProps } from '../stage';

const SPOKEN = 'bide-spoken';
const HIT = 'bide-hit:';
const HIT_COLOR = '#e4775f';
/** One flick of a trackpad sends dozens of wheel events. */
const WHEEL_REST = 350;
const OVERSCROLL = 240;

export type EngineEvents = Pick<StageProps, 'onPlace' | 'onSelect' | 'onTap' | 'onFootnote' | 'onKey' | 'onJump'>;

/** Shows a book in a container, of any kind but PDF. Knows about pages, chapters and marks, and nothing about buttons. */
export class EpubEngine {
  #view: View;
  #events: EngineEvents;
  #highlights = new Map<string, Highlight>(); // by CFI
  #settings!: ReaderSettings;
  #theme!: PageTheme;
  #query = '';
  #hits: string[] = [];
  #selecting = 0;
  #lastWheel = 0;
  #overscroll = 0;
  #closed = false;
  /** Whether the next page is on the left. */
  #rtl = false;

  constructor(container: HTMLElement, events: EngineEvents) {
    this.#events = events;
    this.#view = document.createElement('foliate-view') as View;
    container.append(this.#view);
  }

  async open(file: File, type: EngineType, start: string | null, settings: ReaderSettings, theme: PageTheme, highlights: Highlight[]) {
    const book = await openBook(file, type);
    if (this.#closed) return null;
    const view = this.#view;
    view.addEventListener('load', e => this.#onLoad((e as CustomEvent<Contents>).detail));
    view.addEventListener('relocate', e => this.#onRelocate((e as CustomEvent<Relocation>).detail));
    view.addEventListener('create-overlay', () => this.#drawMarks());
    view.addEventListener('draw-annotation', e => {
      const { draw, annotation } = (e as CustomEvent).detail;
      const highlight = this.#highlights.get(annotation.value);
      if (highlight) draw(drawHighlight, { color: displayColor(highlight.color), note: !!highlight.note });
    });
    view.addEventListener('show-annotation', e => {
      const { value, range } = (e as CustomEvent<{ value: string; range: Range }>).detail;
      const highlight = this.#highlights.get(value);
      this.#tapped = null;
      if (highlight) this.#events.onSelect({ ...this.#context(range), text: highlight.text, box: boxOf(range), place: highlight, highlight });
    });
    view.addEventListener('link', e => {
      const { a, href } = (e as CustomEvent<{ a: Element; href: string }>).detail;
      if (!isNoteLink(a)) return this.#events.onJump();
      e.preventDefault();
      void this.#showNote(a, href);
    });

    this.#rtl = readsRightToLeft({ dir: book.dir, language: book.metadata.language });
    if (this.#rtl) book.dir = 'rtl'; // the engine goes by this alone
    await view.open(book);
    if (this.#closed) return null;
    this.setHighlights(highlights);
    this.apply(settings, theme);
    await view.init({ lastLocation: start ?? undefined });
    if (this.#closed) return null;
    const toChapters = (items?: TocItem[] | null): Chapter[] =>
      (items ?? []).map(i => ({ id: i.id!, label: i.label?.trim() || 'Untitled', target: i.href ?? '', children: toChapters(i.subitems) }));
    return {
      chapters: toChapters(book.toc),
      chapterMarks: view.isFixedLayout ? [] : [...new Set(view.getSectionFractions().slice(1, -1))],
      fixed: view.isFixedLayout,
      rtl: this.#rtl,
      canListen: !view.isFixedLayout && 'speechSynthesis' in window,
    };
  }

  close() {
    this.#closed = true;
    clearTimeout(this.#selecting);
    try {
      this.#view.close();
      this.#view.book?.destroy?.();
    } catch {
      // It was still opening.
    }
    this.#view.remove();
  }

  apply(settings: ReaderSettings, theme: PageTheme) {
    this.#settings = settings;
    this.#theme = theme;
    const { renderer } = this.#view;
    if (!renderer) return;
    this.#view.style.setProperty('--overlayer-highlight-opacity', theme.dark ? '0.38' : '0.6');
    this.#view.style.setProperty('--overlayer-highlight-blend-mode', theme.dark ? 'normal' : 'multiply');
    if (this.#view.isFixedLayout) return;
    const narrow = innerWidth < 700;
    renderer.setAttribute('flow', settings.layout === 'scroll' ? 'scrolled' : 'paginated');
    renderer.setAttribute('margin', narrow ? '56px' : '72px');
    renderer.setAttribute('gap', narrow ? '6.5%' : '7%');
    renderer.setAttribute('max-inline-size', `${Math.round(MEASURE[settings.width] * settings.size)}px`);
    renderer.setAttribute('max-block-size', '1100px');
    this.#setColumns();
    renderer.setStyles?.(bookStyles(settings, theme));
  }

  #picture = false;

  #setColumns() {
    if (this.#view.isFixedLayout) return;
    this.#view.renderer.setAttribute('max-column-count', this.#settings.layout === 'double' && !this.#picture ? '2' : '1');
  }

  // ── Moving around ──────────────────────────────────────

  get #scrolls() {
    return this.#settings.layout === 'scroll' && !this.#view.isFixedLayout;
  }

  async #turn(animate: boolean, turn: () => Promise<void>) {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.#view.renderer?.toggleAttribute('animated', animate && !calm);
    await turn();
    this.#view.renderer?.toggleAttribute('animated', !calm); // for swipes
  }

  next = (animate = true) => { void this.#turn(animate, () => this.#view.next(this.#screenful())); };
  previous = (animate = true) => { void this.#turn(animate, () => this.#view.prev(this.#screenful())); };

  /** When scrolling, keep a couple of lines from the last screen so the eye has something to follow. */
  #screenful() {
    return this.#scrolls ? innerHeight - this.#settings.size * 5 : undefined;
  }

  goTo = (target: string | number) => { void this.#view.goTo(target); };
  goToFraction = (fraction: number) => { void this.#view.goToFraction(fraction); };
  goBack = () => this.#view.history.back();
  nextChapter = () => { void this.#goToSection(this.#sectionAfter(this.#index)); };

  /** Shows a note without leaving the page. If it can't be found there, goes to it like any other link. */
  async #showNote(a: Element, href: string) {
    const { left, top } = frameBox(a.ownerDocument);
    const at = a.getBoundingClientRect();
    const box = { left: at.left + left, top: at.top + top, width: at.width, height: at.height };
    let note = null;
    try {
      const { book } = this.#view;
      const to = await book.resolveHref(href);
      const doc = to && await book.sections[to.index].createDocument?.();
      const target = doc && to.anchor?.(doc);
      note = target ? noteAt(target) : null;
    } catch (err) {
      console.warn('Couldn’t read this note:', err);
    }
    if (this.#closed) return;
    if (note) return this.#events.onFootnote({ note, box, target: href });
    this.#events.onJump();
    this.goTo(href);
  }

  get #index() {
    return this.#view.renderer?.getContents()[0]?.index ?? 0;
  }

  #sectionAfter(index: number, by = 1): number | null {
    const { sections } = this.#view.book;
    for (let i = index + by; i >= 0 && i < sections.length; i += by) if (sections[i].linear !== 'no') return i;
    return null;
  }

  async #goToSection(index: number | null, anchor = 0) {
    if (index !== null) await this.#view.renderer.goTo({ index, anchor });
  }

  scrollBy = (pixels: number): boolean => {
    const { renderer } = this.#view;
    if (!this.#scrolls || !renderer.scrollByPixels) return false;
    if (renderer.viewSize! - renderer.end! <= 2) return false;
    renderer.scrollByPixels(pixels);
    return true;
  };

  #onRelocate({ fraction, section, location, time, tocItem, cfi }: Relocation) {
    if (!Number.isFinite(fraction)) return; // nothing is laid out yet, and it will say so again when it is
    const { renderer } = this.#view;
    if (this.#view.isFixedLayout) {
      // These have real pages, so there's no need to guess at them.
      const { atEnd = false } = renderer;
      const page = section.current + 1;
      const chapter = { chapter: tocItem?.label?.trim(), chapterId: tocItem?.id };
      this.#events.onPlace({ fraction: atEnd ? 1 : Math.min(page / section.total, 0.999), page, pages: section.total, ...chapter, position: cfi, atEnd });
      return;
    }
    const bottom = this.#scrolls && renderer.viewSize! - renderer.end! <= 2;
    const more = this.#sectionAfter(this.#index) !== null;
    const atEnd = !more && (this.#scrolls ? bottom : (renderer.atEnd ?? fraction > 0.999));
    this.#events.onPlace({
      fraction: atEnd ? 1 : Math.min(fraction, 0.999),
      page: Math.min(location.current + 1, location.total),
      pages: location.total,
      chapter: tocItem?.label?.trim(),
      chapterId: tocItem?.id,
      minutesLeftInChapter: time.section,
      position: cfi,
      atEnd,
      chapterDone: bottom && more,
    });
  }

  // ── Pages as they load ─────────────────────────────────

  #tapped: ReturnType<typeof setTimeout> | null = null;

  #onLoad({ doc, index }: Contents) {
    markProse(doc);
    this.#picture = markPicture(doc);
    this.#setColumns();
    const { onKey, onTap, onSelect } = this.#events;
    doc.addEventListener('keydown', onKey);

    // Finished with the mouse or a finger, or adjusting with the keyboard or the handles on a phone.
    const settle = (delay: number) => {
      clearTimeout(this.#selecting);
      this.#selecting = window.setTimeout(() => this.#reportSelection(doc, index), delay);
    };
    doc.addEventListener('pointerup', () => settle(10));
    doc.addEventListener('selectionchange', () => settle(350));

    doc.addEventListener('click', event => {
      if ((event.target as Element).closest?.('a[href]') || !doc.getSelection()?.isCollapsed) return;
      // A page of a comic is one already.
      const image = this.#view.isFixedLayout ? undefined : pictureAt(event.target as Element);
      const frame = frameBox(doc);
      const [x, y] = [event.clientX + frame.left, event.clientY + frame.top];
      // The engine reports a tap on a highlight just after this, and cancels it.
      this.#tapped = setTimeout(() => {
        if (this.#tapped === null) return;
        this.#tapped = null;
        onSelect(null);
        onTap(x, y, image);
      }, 0);
    });

    doc.addEventListener('wheel', event => this.onWheel(event), { passive: false });
    this.#watchOverscroll(doc);
  }

  onWheel(event: WheelEvent) {
    if (event.ctrlKey) return; // zooming
    const across = Math.abs(event.deltaX) >= Math.abs(event.deltaY);
    const delta = !across ? event.deltaY : this.#rtl && !this.#scrolls ? -event.deltaX : event.deltaX;
    if (this.#scrolls) {
      this.#pastTheEnd(delta);
      return;
    }
    event.preventDefault();
    const now = performance.now();
    const resting = now - this.#lastWheel < WHEEL_REST;
    if (Math.abs(delta) < 8 || resting) return;
    this.#lastWheel = now;
    if (delta > 0) this.next();
    else this.previous();
  }

  /** Scrolling on past the end of a chapter carries on into the next one. */
  #pastTheEnd(delta: number) {
    const { renderer } = this.#view;
    const below = delta > 0 && renderer.viewSize! - renderer.end! <= 2;
    const above = delta < 0 && renderer.start! <= 0;
    if (!below && !above) {
      this.#overscroll = 0;
      return;
    }
    if (Math.sign(this.#overscroll) !== Math.sign(delta)) this.#overscroll = 0;
    this.#overscroll += delta;
    if (Math.abs(this.#overscroll) < OVERSCROLL || performance.now() - this.#lastWheel < 700) return;
    this.#lastWheel = performance.now();
    this.#overscroll = 0;
    void this.#goToSection(this.#sectionAfter(this.#index, below ? 1 : -1), below ? 0 : 1);
  }

  #watchOverscroll(doc: Document) {
    let y = 0;
    doc.addEventListener('touchstart', e => {
      y = e.touches[0].screenY;
      this.#overscroll = 0;
    }, { passive: true });
    doc.addEventListener('touchmove', e => {
      if (!this.#scrolls || !doc.getSelection()?.isCollapsed) return;
      this.#pastTheEnd((y - e.touches[0].screenY) * 2);
      y = e.touches[0].screenY;
    }, { passive: true });
  }

  // ── Selecting and highlighting ─────────────────────────

  #reportSelection(doc: Document, index: number) {
    const selection = doc.getSelection();
    if (!selection?.rangeCount || selection.isCollapsed) return;
    const range = selection.getRangeAt(0);
    const text = selection.toString().replace(/\u00ad/g, '').trim();
    if (!text) return;
    this.#events.onSelect(this.#selected(index, range, text));
  }

  #context(range: Range) {
    const { startContainer: node } = range;
    const el = node.nodeType === 1 ? (node as Element) : node.parentElement!;
    const language = el.closest('[lang]')?.getAttribute('lang') || this.#language(el.ownerDocument);
    const block = el.closest('p, li, dd, td, blockquote, h1, h2, h3, h4, h5, h6, div');
    if (!block) return { language };
    const before = range.cloneRange();
    before.selectNodeContents(block);
    before.setEnd(range.startContainer, range.startOffset);
    const at = before.toString().length;
    const text = block.textContent!.replace(/\s/g, ' ');
    const around = splitSentences(text, language).find(s => s.start <= at && s.end > at);
    return { language, sentence: around && text.slice(around.start, around.end).replace(/\u00ad/g, '').replace(/ +/g, ' ') };
  }

  // ── Moving the ends of a highlight ─────────────────────

  #readable = new WeakMap<Document, Readable>();

  /** Where a highlight is, if its chapter is the one that's open. */
  #find({ cfi_range }: Highlight) {
    if (this.#view.isFixedLayout || !cfi_range) return null;
    try {
      const { index, anchor } = this.#view.resolveCFI(cfi_range);
      const doc = this.#view.renderer.getContents().find(c => c.index === index)?.doc;
      if (!doc) return null;
      const readable = this.#readable.get(doc) ?? readableText(doc);
      this.#readable.set(doc, readable);
      return { index, doc, readable, range: anchor(doc) };
    } catch {
      return null; // it points at a place that isn't in the book
    }
  }

  ends = (highlight: Highlight): Ends => {
    const found = this.#find(highlight);
    if (!found) return NO_ENDS;
    const { left, top } = frameBox(found.doc);
    const { start, end } = endsOf(found.readable, found.range);
    const place = (box: Box | null) => onScreen(box && { ...box, left: box.left + left, top: box.top + top });
    return { start: place(start), end: place(end) };
  };

  moveEnd = (highlight: Highlight, which: End, to: Move): Selected | null => {
    const found = this.#find(highlight);
    if (!found) return null;
    const { index, doc, readable, range } = found;
    const { left, top } = frameBox(doc);
    const caret = typeof to === 'number' ? to : caretAt(doc, to.x - left, to.y - top);
    const next = caret && withEnd(readable, range, which, caret, this.#language(doc));
    return next ? this.#selected(index, next, passage(next)) : null;
  };

  #selected(index: number, range: Range, text: string): Selected {
    return {
      text,
      box: boxOf(range),
      ...this.#context(range),
      place: { cfi_range: this.#view.getCFI(index, range), chapter: this.#view.getProgressOf(index, range).tocItem?.label?.trim() },
    };
  }

  clearSelection = () => {
    for (const { doc } of this.#view.renderer?.getContents() ?? []) doc.getSelection()?.removeAllRanges();
  };

  setHighlights(highlights: Highlight[]) {
    const next = new Map(highlights.filter(h => h.cfi_range).map(h => [h.cfi_range, h]));
    const before = this.#highlights;
    this.#highlights = next;
    for (const value of before.keys()) if (!next.has(value)) void this.#annotate(value, true);
    for (const [value, h] of next) {
      const old = before.get(value);
      if (!old || old.color !== h.color || !old.note !== !h.note) void this.#annotate(value);
    }
  }

  async #annotate(value: string, remove = false) {
    if (!this.#view.renderer) return;
    try {
      await (remove ? this.#view.deleteAnnotation({ value }) : this.#view.addAnnotation({ value }));
    } catch (err) {
      console.warn('This highlight points at a place that isn’t in the book:', value, err);
    }
  }

  #drawMarks() {
    for (const value of this.#highlights.keys()) void this.#annotate(value);
    this.#drawHits();
  }

  firstWords = () => {
    const range = this.#view.lastLocation?.range;
    if (!range) return '';
    const start = range.cloneRange();
    // Asking for the whole page's worth would read a long one from end to end.
    if (range.startContainer !== range.endContainer) start.setEnd(range.startContainer, range.startContainer.nodeType === 3 ? (range.startContainer as Text).length : range.startContainer.childNodes.length);
    return (start.toString().trim() || range.toString()).slice(0, 400);
  };

  // ── Search ─────────────────────────────────────────────

  /** The text of each chapter. Long books take a moment, so it lets the page breathe in between. */
  async *#texts(signal: AbortSignal) {
    let rested = performance.now();
    for (const [index, section] of this.#view.book.sections.entries()) {
      if (section.linear === 'no') continue;
      if (!section.createDocument) continue; // a comic
      const readable = readableText(await section.createDocument());
      if (signal.aborted) return;
      yield { index, ...readable };
      if (performance.now() - rested > 12) {
        await new Promise(resolve => setTimeout(resolve, 0));
        rested = performance.now();
      }
      if (signal.aborted) return;
    }
  }

  async countWords(signal: AbortSignal) {
    let words = 0;
    for await (const { text } of this.#texts(signal)) words += countWords(text);
    return words;
  }

  async *search(query: string, signal: AbortSignal): AsyncGenerator<SearchGroup> {
    for await (const { index, text, toRange } of this.#texts(signal)) {
      const groups = new Map<string, SearchGroup>();
      for (const { start, end, ...excerpt } of findInText(text, query)) {
        const range = toRange(start, end);
        const label = this.#view.getProgressOf(index, range).tocItem?.label?.trim() ?? '';
        if (!groups.has(label)) groups.set(label, { label, hits: [] });
        groups.get(label)!.hits.push({ target: this.#view.getCFI(index, range), ...excerpt });
      }
      yield* groups.values();
    }
  }

  async *locate(passages: { id: string; text: string }[], signal: AbortSignal): AsyncGenerator<{ id: string; place: HighlightPlace }> {
    let left = passages;
    for await (const { index, text, toRange } of this.#texts(signal)) {
      const find = searchable(text);
      const found = left.flatMap(({ id, text: passage }) => {
        const at = locate(find, passage);
        return at ? [{ id, range: toRange(...at) }] : [];
      });
      for (const { id, range } of found) {
        yield { id, place: { cfi_range: this.#view.getCFI(index, range), chapter: this.#view.getProgressOf(index, range).tocItem?.label?.trim() } };
      }
      left = left.filter(p => !found.some(f => f.id === p.id));
      if (!left.length) return;
    }
  }

  showHits = (query: string) => {
    this.#query = query;
    this.#drawHits();
  };

  #drawHits() {
    for (const { doc, overlayer } of this.#view.renderer?.getContents() ?? []) {
      if (!overlayer) continue;
      for (const key of this.#hits) overlayer.remove(key);
      this.#hits = [];
      if (!this.#query) continue;
      const { text, toRange } = readableText(doc);
      for (const { start, end } of findInText(text, this.#query)) {
        const key = HIT + start;
        overlayer.add(key, toRange(start, end), Overlayer.underline, { color: HIT_COLOR, width: 3 });
        this.#hits.push(key);
      }
    }
  }

  // ── Reading aloud ──────────────────────────────────────

  aloud = {
    here: () => {
      const { doc } = this.#view.renderer.getContents()[0];
      const sentences = this.#sentences(doc);
      const visible = this.#view.lastLocation?.range;
      const from = visible ? sentences.findIndex(s => s.range.compareBoundaryPoints(Range.START_TO_START, visible) >= 0) : 0;
      return { sentences, from: Math.max(0, from), language: this.#language(doc) };
    },
    next: async (): Promise<SpokenSentence[] | null> => {
      const index = this.#sectionAfter(this.#index);
      if (index === null) return null;
      await this.#goToSection(index);
      return this.#sentences(this.#view.renderer.getContents()[0].doc);
    },
    show: (sentence: SpokenSentence | null) => {
      const contents = this.#view.renderer?.getContents()[0];
      if (!contents?.overlayer) return;
      contents.overlayer.remove(SPOKEN);
      if (!sentence || sentence.range.startContainer.ownerDocument !== contents.doc) return;
      contents.overlayer.add(SPOKEN, sentence.range, Overlayer.highlight, { color: this.#theme.dark ? '#8cc4e8' : '#bcd9f0' });
      const visible = this.#view.lastLocation?.range;
      const inView = visible && visible.startContainer.ownerDocument === contents.doc
        && sentence.range.compareBoundaryPoints(Range.START_TO_START, visible) >= 0
        && sentence.range.compareBoundaryPoints(Range.END_TO_END, visible) <= 0;
      if (!inView) void this.#view.renderer.scrollToAnchor?.(sentence.range);
    },
  };

  #language(doc: Document) {
    const { language } = this.#view.book.metadata;
    return doc.documentElement.lang || doc.body?.lang || [language ?? 'en'].flat()[0];
  }

  #sentences(doc: Document): SpokenSentence[] {
    const { text, toRange } = readableText(doc);
    return splitSentences(text, this.#language(doc)).map(({ start, end }) => ({ text: text.slice(start, end), range: toRange(start, end) }));
  }
}

/** Smaller ones are ornaments. */
const SMALLEST_PICTURE = 90;

function pictureAt(el: Element): BookImage | undefined {
  const image = el.closest('img, image');
  if (!image) return undefined;
  const { width, height } = image.getBoundingClientRect();
  if (Math.max(width, height) < SMALLEST_PICTURE) return undefined;
  const src = 'currentSrc' in image ? (image as HTMLImageElement).currentSrc : (image as SVGImageElement).href.baseVal;
  return src ? { src, alt: image.getAttribute('alt') ?? image.closest('svg')?.getAttribute('aria-label') ?? '' } : undefined;
}

function frameBox(doc: Document): { left: number; top: number } {
  return doc.defaultView?.frameElement?.getBoundingClientRect() ?? { left: 0, top: 0 };
}

/** The part of a range that's on the screen, in window coordinates. */
function boxOf(range: Range): Box {
  const frame = frameBox(range.startContainer.ownerDocument!);
  const rects = [...range.getClientRects()]
    .map(r => ({ left: r.left + frame.left, top: r.top + frame.top, right: r.right + frame.left, bottom: r.bottom + frame.top }))
    .filter(r => r.right > r.left && r.left < innerWidth && r.right > 0 && r.top < innerHeight && r.bottom > 0);
  if (!rects.length) return { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
  const left = Math.min(...rects.map(r => r.left));
  const top = Math.min(...rects.map(r => r.top));
  return { left, top, width: Math.max(...rects.map(r => r.right)) - left, height: Math.max(...rects.map(r => r.bottom)) - top };
}

/** A soft marker stroke, with a line beneath when there's a note. */
function drawHighlight(rects: DOMRect[] | DOMRectList, options: { color?: string; note?: boolean } = {}): SVGElement {
  const group = Overlayer.highlight(rects, options);
  for (const rect of group.children) rect.setAttribute('rx', '2');
  if (options.note) group.append(Overlayer.underline(rects, { color: options.color, width: 2 }));
  return group;
}
