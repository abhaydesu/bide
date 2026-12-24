import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type Ref } from 'react';
import { Document } from 'react-pdf';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { PDF_OPTIONS } from '../../lib/pdfjs';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';
import type { Highlight } from '../../lib/storage';
import { countWords } from '../../lib/words';
import { endsOf, NO_ENDS, onScreen, withEnd } from '../logic/ends';
import { readableText } from '../logic/sentences';
import { findInText } from '../logic/text-search';
import type { Chapter, SearchGroup, Selected, StageHandle, StageProps } from '../stage';
import { nearestCaret } from './caret';
import { joinItems, toPlaces, type Places } from './marks';
import { chapterAt, readOutline } from './outline';
import { PdfPage } from './PdfPage';

const GAP = 20;
const EDGE = 64;
const WIDEST = 940;
const A4 = 1.414;

const pageIn = (root: Element, page: number) => root.querySelector<HTMLElement>(`[data-page="${page}"]`);

/** The box around a highlight on its first page, in window coordinates. */
const boxOnScreen = (places: Places, root: Element) => {
  const [{ page: p, rects }] = places;
  const el = pageIn(root, p)!.getBoundingClientRect();
  const [lefts, tops] = [rects.map(r => r[0]), rects.map(r => r[1])];
  const [x, y] = [Math.min(...lefts), Math.min(...tops)];
  return {
    left: el.left + x * el.width,
    top: el.top + y * el.height,
    width: (Math.max(...rects.map(r => r[0] + r[2])) - x) * el.width,
    height: (Math.max(...rects.map(r => r[1] + r[3])) - y) * el.height,
  };
};

/** Shows a PDF, either as one long column or a page or two at a time. */
export default function PdfStage({ ref, ...props }: StageProps & { ref: Ref<StageHandle> }) {
  const { file, start, settings, theme, highlights } = props;
  const latest = useRef(props);
  latest.current = props;

  const scroller = useRef<HTMLDivElement>(null);
  const pdf = useRef<PDFDocumentProxy>(null);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(typeof start === 'number' ? start : 1);
  const pageNow = useRef(page);
  pageNow.current = page;
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [ratios, setRatios] = useState<Record<number, number>>({});
  const [near, setNear] = useState<Set<number>>(new Set());
  const [query, setQuery] = useState('');
  const [box, setBox] = useState({ width: 0, height: 0 });
  const [bottom, setBottom] = useState(false);
  const cameFrom = useRef<number[]>([]);
  const scrolls = settings.layout === 'scroll';

  useLayoutEffect(() => {
    const measure = () => setBox({ width: scroller.current!.clientWidth, height: scroller.current!.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(scroller.current!);
    return () => observer.disconnect();
  }, []);

  const ratioOf = useCallback((p: number) => ratios[p] ?? ratios[1] ?? A4, [ratios]);
  const onRatio = useCallback((p: number, ratio: number) => {
    setRatios(r => (Math.abs((r[p] ?? 0) - ratio) < 0.001 ? r : { ...r, [p]: ratio }));
  }, []);

  // ── Which pages, and how big ───────────────────────────
  const fitting = (box.height - EDGE * 2) / ratioOf(page);
  const pair = settings.layout === 'double' && count > 1 && box.width > fitting * 2 + GAP + 48;
  // Like a printed book, the first page stands alone and the rest face each other.
  const left = pair && page > 1 ? page - (page % 2) : page;
  const spread = useMemo(() => (!count ? [] : pair && left > 1 ? [left, left + 1].filter(p => p <= count) : [page]), [count, pair, left, page]);
  const width = Math.round((scrolls ? Math.min(box.width - 24, WIDEST) : Math.min(fitting, box.width - 24)) * settings.zoom);

  const pageElement = (p: number) => scroller.current && pageIn(scroller.current, p);
  const show = useCallback((p: number, smooth = false) => {
    const to = Math.min(Math.max(1, Math.round(p)), pdf.current?.numPages ?? 1);
    setPage(to);
    if (latest.current.settings.layout === 'scroll') {
      const el = pageElement(to);
      if (el) scroller.current!.scrollTo({ top: el.offsetTop - EDGE, behavior: smooth ? 'smooth' : 'instant' });
    } else scroller.current?.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, []);

  // Stay on the same page when the layout, zoom or window changes.
  useLayoutEffect(() => {
    if (count && box.width) show(pageNow.current);
  }, [count, scrolls, width, box.width, show]);

  // ── Following along ────────────────────────────────────
  useEffect(() => {
    if (!scrolls || !count) return;
    const observer = new IntersectionObserver(entries => {
      setNear(previous => {
        const next = new Set(previous);
        for (const e of entries) {
          const p = Number((e.target as HTMLElement).dataset.page);
          if (e.isIntersecting) next.add(p);
          else next.delete(p);
        }
        return next;
      });
    }, { root: scroller.current, rootMargin: '120% 0px' });
    scroller.current!.querySelectorAll('[data-page]').forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, [scrolls, count]);

  const onScroll = () => {
    const el = scroller.current!;
    if (!scrolls) return;
    const middle = el.scrollTop + el.clientHeight * 0.4;
    const pages = [...near].sort((a, b) => a - b);
    const at = pages.findLast(p => (pageElement(p)?.offsetTop ?? Infinity) <= middle);
    const done = el.scrollHeight - el.scrollTop - el.clientHeight < 8;
    if (done) setPage(count); // a short last page never reaches the middle of the window
    else if (at) setPage(at);
    setBottom(done);
  };

  const lastShown = spread.at(-1) ?? page;
  const atEnd = !!count && (scrolls ? page === count && bottom : lastShown === count);
  useEffect(() => {
    if (!count) return;
    const chapter = chapterAt(chapters, page);
    latest.current.onPlace({
      fraction: atEnd ? 1 : Math.min(lastShown / count, 0.999),
      page,
      pages: count,
      chapter: chapter?.label,
      chapterId: chapter?.id,
      position: page,
      atEnd,
    });
  }, [page, lastShown, count, chapters, atEnd]);

  const jump = useCallback((target: number) => {
    cameFrom.current.push(pageNow.current);
    latest.current.onJump();
    show(target);
  }, [show]);

  // ── Selecting and highlighting ─────────────────────────
  const marks = useMemo(() => highlights.filter(h => h.pdf?.length), [highlights]);

  const selectedIn = useCallback((range: Range, words: string): Selected | null => {
    const text = words.replace(/-\n/g, '').replace(/\s+/g, ' ').trim();
    const pages = [...scroller.current!.querySelectorAll<HTMLElement>('[data-page]')].map(el => ({ page: Number(el.dataset.page), box: el.getBoundingClientRect() }));
    const places = toPlaces([...range.getClientRects()], pages);
    if (!text || !places.length) return null;
    return { text, box: boxOnScreen(places, scroller.current!), place: { cfi_range: '', pdf: places, chapter: chapterAt(chapters, places[0].page)?.label } };
  }, [chapters]);

  /** A highlight in a PDF is only boxes on its pages, so this looks up what text is under the first and the last. */
  const findHighlight = ({ pdf: places }: Highlight) => {
    const caret = (at: Places[number] | undefined, last: boolean) => {
      const el = at && pageElement(at.page);
      const rect = at?.rects.at(last ? -1 : 0);
      if (!el || !rect) return null;
      const box = el.getBoundingClientRect();
      return nearestCaret(el, box.left + (rect[0] + (last ? rect[2] : 0)) * box.width, box.top + (rect[1] + rect[3] / 2) * box.height);
    };
    const [start, end] = [caret(places?.[0], false), caret(places?.at(-1), true)];
    if (!start || !end) return null;
    const range = document.createRange();
    range.setStart(...start);
    range.setEnd(...end);
    return range.collapsed ? null : { range, readable: readableText(scroller.current!) };
  };

  useEffect(() => {
    let timer = 0;
    const report = () => {
      const selection = getSelection();
      if (!selection?.rangeCount || selection.isCollapsed || !scroller.current?.contains(selection.anchorNode)) return;
      const selected = selectedIn(selection.getRangeAt(0), selection.toString());
      if (selected) latest.current.onSelect(selected);
    };
    const settle = (delay: number) => {
      clearTimeout(timer);
      timer = window.setTimeout(report, delay);
    };
    const onUp = () => settle(10);
    const onChange = () => settle(350);
    document.addEventListener('pointerup', onUp);
    document.addEventListener('selectionchange', onChange);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('pointerup', onUp);
      document.removeEventListener('selectionchange', onChange);
    };
  }, [selectedIn]);

  const onClick = (e: React.MouseEvent) => {
    if ((e.target as Element).closest('a') || !getSelection()?.isCollapsed) return;
    const el = (e.target as Element).closest<HTMLElement>('[data-page]');
    if (el) {
      const r = el.getBoundingClientRect();
      const [x, y] = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
      const hit = marks.findLast(h => h.pdf!.some(p => p.page === Number(el.dataset.page) && p.rects.some(([a, b, w, h2]) => x >= a && x <= a + w && y >= b && y <= b + h2)));
      if (hit) {
        props.onSelect({ text: hit.text, box: boxOnScreen(hit.pdf!, scroller.current!), place: hit, highlight: hit });
        return;
      }
    }
    props.onSelect(null);
    props.onTap(e.clientX, e.clientY);
  };

  // ── What the controls can ask for ──────────────────────
  const texts = useRef(new Map<number, string>());
  const textOf = async (p: number) => {
    let text = texts.current.get(p);
    if (text === undefined) {
      const { items } = await (await pdf.current!.getPage(p)).getTextContent();
      text = joinItems(items.filter(i => 'str' in i));
      texts.current.set(p, text);
    }
    return text;
  };
  useImperativeHandle(ref, (): StageHandle => {
    const step = (by: 1 | -1, animate = true) => {
      const el = scroller.current!;
      if (latest.current.settings.layout === 'scroll') {
        const calm = !animate || matchMedia('(prefers-reduced-motion: reduce)').matches;
        el.scrollBy({ top: by * (el.clientHeight - 100), behavior: calm ? 'instant' : 'smooth' });
      } else show(by > 0 ? (spread.at(-1) ?? 0) + 1 : pair ? left - (left > 2 ? 2 : 1) : page - 1);
    };
    return {
      next: animate => step(1, animate),
      previous: animate => step(-1, animate),
      goTo: target => show(Number(target)),
      goToFraction: fraction => show(Math.max(1, Math.ceil(fraction * count))),
      goBack: () => {
        const from = cameFrom.current.pop();
        if (from) show(from);
      },
      async *search(text: string, signal: AbortSignal): AsyncGenerator<SearchGroup> {
        for (let p = 1; p <= count; p++) {
          const content = await textOf(p);
          if (signal.aborted) return;
          const hits = findInText(content, text).map(({ before, match, after }) => ({ target: p, before, match, after }));
          if (hits.length) yield { label: `Page ${p}`, hits };
        }
      },
      showHits: setQuery,
      countWords: async signal => {
        let words = 0;
        for (let p = 1; p <= count && !signal.aborted; p++) words += countWords(await textOf(p));
        return words;
      },
      firstWords: () => textOf(pageNow.current),
      clearSelection: () => getSelection()?.removeAllRanges(),
      ends: highlight => {
        const found = findHighlight(highlight);
        if (!found) return NO_ENDS;
        const { start, end } = endsOf(found.readable, found.range);
        return { start: onScreen(start), end: onScreen(end) };
      },
      moveEnd: (highlight, which, to) => {
        const found = findHighlight(highlight);
        const caret = found && (typeof to === 'number' ? to : nearestCaret(scroller.current!, to.x, to.y));
        const range = caret && withEnd(found.readable, found.range, which, caret, document.documentElement.lang);
        return range ? selectedIn(range, found.readable.text.slice(found.readable.toOffset(range.startContainer, range.startOffset), found.readable.toOffset(range.endContainer, range.endOffset))) : null;
      },
      scrollBy: pixels => {
        const el = scroller.current!;
        if (latest.current.settings.layout !== 'scroll' || el.scrollHeight - el.scrollTop - el.clientHeight < 2) return false;
        el.scrollTop += pixels;
        return true;
      },
      nextChapter: () => {},
    };
  }, [count, left, page, pair, selectedIn, show, spread]);

  // Swiping between pages. Zoomed in, a finger moves around the page instead.
  const touch = useRef({ x: 0, y: 0 });
  const swipeable = !scrolls && settings.zoom <= 1;

  const drawn = (p: number) => (
    <PdfPage key={p} page={p} width={width} ratio={ratioOf(p)} near={!scrolls || near.has(p)} highlights={marks} query={query} onRatio={onRatio} />
  );

  return (
    <div
      ref={scroller}
      className="rdr-pdf"
      data-dark={theme.dark || undefined}
      data-layout={scrolls ? 'scroll' : 'pages'}
      onScroll={onScroll}
      onClick={onClick}
      onTouchStart={e => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
      onTouchEnd={e => {
        const dx = e.changedTouches[0].clientX - touch.current.x;
        const dy = e.changedTouches[0].clientY - touch.current.y;
        if (!swipeable || !getSelection()?.isCollapsed || Math.abs(dx) < 48 || Math.abs(dy) > Math.abs(dx)) return;
        show(dx < 0 ? lastShown + 1 : left - (pair && left > 2 ? 2 : 1));
      }}
    >
      <Document
        file={file}
        options={PDF_OPTIONS}
        className="rdr-pdf-pages"
        loading={null}
        error={null}
        externalLinkTarget="_blank"
        externalLinkRel="noreferrer"
        onItemClick={({ pageNumber }) => jump(pageNumber)}
        onLoadSuccess={doc => {
          pdf.current = doc as unknown as PDFDocumentProxy;
          setCount(doc.numPages);
          setPage(p => Math.min(Math.max(1, p), doc.numPages));
          readOutline(pdf.current).catch(() => []).then(outline => {
            setChapters(outline);
            latest.current.onReady({ chapters: outline, chapterMarks: [...new Set(outline.map(c => ((c.target as number) - 1) / doc.numPages))].filter(m => m > 0), canListen: false });
          });
        }}
        onLoadError={err => {
          console.error('Couldn’t open this PDF:', err);
          latest.current.onError(err.name === 'PasswordException' ? 'This PDF is locked with a password. Save a copy without one, then add that.' : 'This PDF couldn’t be opened. It may be damaged.');
        }}
      >
        {(scrolls ? Array.from({ length: count }, (_, i) => i + 1) : spread).map(drawn)}
      </Document>
    </div>
  );
}
