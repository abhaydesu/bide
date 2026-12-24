import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType, type Ref } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Bookmark as BookmarkIcon, ChevronLeft, ChevronRight, Headphones, Letters, List, Notebook, Search, Undo2, type Icon } from '../components/common/icons';
import { v4 as uuid } from 'uuid';
import { IconButton } from '../components/common/IconButton';
import { Tips } from '../components/common/Tips';
import { useTheme } from '../components/ThemeProvider';
import { bookmarkOn } from '../lib/bookmarks';
import { describeBook } from '../lib/books';
import { HIGHLIGHT_COLORS } from '../lib/highlights';
import { addBookmark, placeHighlight, putHighlight, removeBookmark, removeHighlight, type Book, type Bookmark, type Highlight, type ReadingPosition } from '../lib/storage';
import { useAutoScroll } from './hooks/useAutoScroll';
import { useNarration } from './hooks/useNarration';
import { useReadingSession } from './hooks/useReadingSession';
import { loadSettings, saveSettings, type ReaderSettings } from './logic/settings';
import { loadCustomColors, pageTheme, saveCustomColors, type CustomColors } from './logic/themes';
import type { BookImage, Chapter, Footnote, Place, Selected, StageHandle, StageProps } from './stage';
import { ContentsPanel } from './ui/ContentsPanel';
import { Finished } from './ui/Finished';
import { FootnotePopup } from './ui/FootnotePopup';
import { HighlightEnds } from './ui/HighlightEnds';
import { ImageViewer } from './ui/ImageViewer';
import { NotesPanel } from './ui/NotesPanel';
import { ListenBar, ScrollBar } from './ui/PlayBars';
import { Progress } from './ui/Progress';
import { QuoteCard } from './ui/QuoteCard';
import { SearchPanel } from './ui/SearchPanel';
import { SelectionMenu } from './ui/SelectionMenu';
import { TypePanel } from './ui/TypePanel';
import '../bide.css';
import './reader.css';

type StageComponent = ComponentType<StageProps & { ref: Ref<StageHandle> }>;
/** Only the one this book needs. Not lazy(), which would hold the page back for 300 ms after showing nothing in its place. */
// Two functions, not one that chooses: the bundler folds a choice between imports into one, and the PDF's styles get lost.
const STAGES = {
  pdf: () => import('./pdf/PdfStage'),
  other: () => import('./epub/EpubStage'),
};
const loadStage = (type: Book['type']): Promise<{ default: StageComponent }> => STAGES[type === 'pdf' ? 'pdf' : 'other']();

type PanelId = 'contents' | 'notes' | 'search' | 'type';
const UNDO_FOR = 6000;
/** Holding a key down turns this often. Pressing it again and again turns as often as it's pressed. */
const HELD_EVERY = 100;
const isTyping = (target: EventTarget | null) => (target as Element | null)?.closest?.('input, textarea, select, [contenteditable]');

interface Props {
  book: Book;
  highlights: Highlight[];
  bookmarks: Bookmark[];
  position: ReadingPosition | null;
  /** Somewhere to look at, without losing the place someone was reading. */
  visit?: ReadingPosition;
  /** A highlight to go to that came from a Kindle, and has to be found first. */
  seek?: string;
}

export function Reader({ book, highlights: saved, bookmarks: savedPlaces, position, visit, seek }: Props) {
  const { theme: appTheme } = useTheme();
  const { title, author } = useMemo(() => describeBook(book), [book]);
  const { type } = book;
  const pdf = type === 'pdf';

  // ── How the page looks ─────────────────────────────────
  const [settings, setSettings] = useState(loadSettings);
  const [custom, setCustom] = useState(loadCustomColors);
  const theme = useMemo(() => pageTheme(settings.theme, appTheme === 'dark', custom), [settings.theme, appTheme, custom]);
  const change = useCallback((next: Partial<ReaderSettings>) => setSettings(s => ({ ...s, ...next })), []);
  useEffect(() => saveSettings(settings), [settings]);
  const changeCustom = (colors: CustomColors) => {
    setCustom(colors);
    saveCustomColors(colors);
  };
  // The browser's own bars take the color of the page.
  useEffect(() => {
    const metas = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')];
    const before = metas.map(m => m.content);
    metas.forEach(m => { m.content = theme.page; });
    return () => metas.forEach((m, i) => { m.content = before[i]; });
  }, [theme.page]);

  // ── Where we are ───────────────────────────────────────
  const stage = useRef<StageHandle>(null);
  const [Stage, setStage] = useState<StageComponent | null>(null);
  const [opened, setOpened] = useState<{ chapters: Chapter[]; chapterMarks: number[]; canListen: boolean; fixed?: boolean; rtl?: boolean } | null>(null);
  const rtl = !!opened?.rtl;
  const [error, setError] = useState('');
  useEffect(() => {
    loadStage(type).then(m => setStage(() => m.default), err => {
      console.error('Couldn’t load the reader:', err);
      setError('Part of the app didn’t load. Check your connection and reload the page.');
    });
  }, [type]);
  const [place, setPlace] = useState<Place | null>(null);
  const placeNow = useRef<Place>(null);
  const [cameFrom, setCameFrom] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);
  const { remember, jumped } = useReadingSession(book, stage, !!opened);
  // "leaving" until the visit's page shows, then that page's position, then null once someone reads on.
  const visiting = useRef<ReadingPosition | null>(null);

  // ── What's open over the page ──────────────────────────
  const [controls, setControls] = useState(true);
  const [panel, setPanel] = useState<PanelId | null>(null);
  const [selected, setSelected] = useState<Selected | null>(null);
  /** A highlight whose ends are being dragged, as it is right now. */
  const [dragged, setDragged] = useState<Selected | null>(null);
  const [footnote, setFootnote] = useState<Footnote | null>(null);
  const [image, setImage] = useState<BookImage | null>(null);
  const [card, setCard] = useState('');
  const [query, setQuery] = useState('');
  const [scrolling, setScrolling] = useState<'off' | 'on' | 'paused'>('off');
  const narration = useNarration(stage, settings);

  const onPlace = useCallback((next: Place) => {
    const before = placeNow.current;
    placeNow.current = next;
    setPlace(next);
    if (visiting.current === 'leaving') visiting.current = next.position;
    else if (visiting.current !== next.position) {
      visiting.current = null;
      remember(next);
    }
    if (!before || before.position === next.position) return;
    setSelected(null);
    setFootnote(null);
    setFinished(false);
  }, [remember]);

  const lastTurn = useRef(0);
  const turn = useCallback((by: 1 | -1, animate = true) => {
    setControls(false);
    setSelected(null);
    stage.current?.clearSelection();
    if (by > 0 && placeNow.current?.atEnd) return setFinished(true);
    if (by > 0) stage.current?.next(animate);
    else stage.current?.previous(animate);
  }, []);

  const jump = useCallback(() => {
    jumped();
    setCameFrom(from => from ?? placeNow.current?.page ?? null);
  }, [jumped]);
  useEffect(() => {
    if (!opened || visit === undefined) return;
    jump();
    visiting.current = 'leaving';
    stage.current?.goTo(visit);
  }, [opened, visit, jump]);

  const goTo = useCallback((target: string | number) => {
    jump();
    stage.current?.goTo(target);
    if (innerWidth < 760) setPanel(null);
  }, [jump]);

  // ── Highlights ─────────────────────────────────────────
  const [highlights, setHighlights] = useState(saved);
  const [lastColor, setLastColor] = useState<string>(HIGHLIGHT_COLORS[0].value);
  const [undo, setUndo] = useState<Highlight | null>(null);
  const [failed, setFailed] = useState(false);

  const keep = useCallback((highlight: Highlight) => {
    // On the page first, then on disk.
    setHighlights(all => [...all.filter(h => h.id !== highlight.id), highlight]);
    putHighlight(highlight).catch(err => {
      console.error('Couldn’t save the highlight:', err);
      setFailed(true);
    });
  }, []);
  const remove = useCallback((highlight: Highlight) => {
    setHighlights(all => all.filter(h => h.id !== highlight.id));
    setSelected(null);
    setUndo(highlight);
    removeHighlight(highlight).catch(err => {
      console.error('Couldn’t remove the highlight:', err);
      setFailed(true);
    });
  }, []);
  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), UNDO_FOR);
    return () => clearTimeout(timer);
  }, [undo]);

  // Those from a Kindle say what they are and not where. Once found, that's kept too.
  useEffect(() => {
    const lost = saved.filter(h => !h.cfi_range && !h.pdf);
    if (!opened || !lost.length || !stage.current?.locate) return;
    const stop = new AbortController();
    void (async () => {
      for await (const { id, place: at } of stage.current!.locate!(lost, stop.signal)) {
        if (stop.signal.aborted) return;
        setHighlights(all => all.map(h => (h.id === id ? { ...h, ...at } : h)));
        await placeHighlight(book.id, id, at);
        if (id === seek) goTo(at.cfi_range);
      }
    })().catch(err => console.warn('Couldn’t look for highlights from a Kindle:', err));
    return () => stop.abort();
  }, [opened, saved, seek, book.id, goTo]);

  // ── Bookmarks ──────────────────────────────────────────
  const [bookmarks, setBookmarks] = useState(savedPlaces);
  const bookmark = useMemo(() => place && bookmarkOn(bookmarks, place.position), [bookmarks, place]);
  const dropBookmark = useCallback((b: Bookmark) => {
    setBookmarks(all => all.filter(other => other.id !== b.id));
    removeBookmark(b).catch(err => console.error('Couldn’t remove the bookmark:', err));
  }, []);
  const toggleBookmark = useCallback(async () => {
    const at = placeNow.current;
    if (!at) return;
    if (bookmark) return dropBookmark(bookmark);
    const words = (await stage.current?.firstWords().catch(() => '')) ?? '';
    const text = words.replace(/\s+/g, ' ').trim();
    const next: Bookmark = {
      id: uuid(), book_id: book.id, position: at.position, created_at: new Date().toISOString(), chapter: at.chapter, page: at.page,
      text: text.length > 90 ? `${text.slice(0, 90).replace(/\s\S*$/, '')}…` : text,
    };
    setBookmarks(all => [...all, next]);
    addBookmark(next).catch(err => {
      console.error('Couldn’t save the bookmark:', err);
      setFailed(true);
    });
  }, [book.id, bookmark, dropBookmark]);

  const closeMenu = useCallback(() => {
    setSelected(null);
    stage.current?.clearSelection();
  }, []);
  const mark = (change: Partial<Highlight>) => {
    if (!selected) return;
    const { highlight, text, place: at } = selected;
    keep(highlight
      ? { ...highlight, ...change }
      : { id: uuid(), book_id: book.id, text, color: lastColor, created_at: new Date().toISOString(), cfi_range: at.cfi_range, pdf: at.pdf, chapter: at.chapter, ...change });
    closeMenu();
  };

  /** The highlight that's open, with one of its ends moved. */
  const reshaped = (next: Selected): Selected =>
    ({ ...next, highlight: selected?.highlight && { ...selected.highlight, ...next.place, text: next.text } });
  const onReshaped = (next: Selected) => {
    const { highlight, ...rest } = reshaped(next);
    setDragged(null);
    if (!highlight) return;
    setSelected({ ...rest, highlight });
    keep(highlight);
  };
  const beingDragged = selected && dragged?.highlight;
  const shown = useMemo(() => (beingDragged ? highlights.map(h => (h.id === beingDragged.id ? beingDragged : h)) : highlights), [highlights, beingDragged]);

  // ── Taps, keys, and moving by itself ───────────────────
  const stopScrolling = useCallback(() => setScrolling('off'), []);
  useAutoScroll(stage, placeNow, settings, scrolling === 'on', stopScrolling);
  useEffect(() => {
    if (settings.layout !== 'scroll') setScrolling('off');
  }, [settings.layout]);

  const onSelect = useCallback((next: Selected | null) => {
    setSelected(next);
    setDragged(null);
    setFootnote(null);
  }, []);
  const over = !!(panel || selected || footnote);
  const onTap = (x: number, _y: number, tapped?: BookImage) => {
    if (over) return;
    if (scrolling !== 'off') return setScrolling(s => (s === 'on' ? 'paused' : 'on'));
    // With a mouse, people click in the text for all sorts of reasons, so only the edges turn the page.
    const edge = matchMedia('(hover: hover)').matches ? 0.1 : 0.27;
    const across = x / innerWidth;
    if (settings.layout !== 'scroll' && across < edge) turn(rtl ? 1 : -1);
    else if (settings.layout !== 'scroll' && across > 1 - edge) turn(rtl ? -1 : 1);
    else if (tapped) setImage(tapped);
    else setControls(c => !c);
  };

  const toggle = useCallback((id: PanelId) => {
    setSelected(null);
    setPanel(p => (p === id ? null : id));
  }, []);
  const closePanel = useCallback(() => {
    setPanel(null);
    setQuery('');
    stage.current?.showHits('');
  }, []);

  const toggleFullScreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen().catch(() => {});
  };

  const onKey = useCallback((e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f') {
      e.preventDefault(); // the browser's own search can't see pages that aren't on screen
      setPanel('search');
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target) || (e.target as Element | null)?.closest?.('dialog')) return;
    const onControl = (e.target as Element | null)?.closest?.('button, a, select, .rdr-panel');
    const scrolls = settings.layout === 'scroll';
    const run: Record<string, (() => void) | undefined> = {
      ArrowRight: () => turn(rtl ? -1 : 1, false),
      ArrowLeft: () => turn(rtl ? 1 : -1, false),
      PageDown: () => turn(1, false),
      PageUp: () => turn(-1, false),
      ' ': onControl ? undefined : () => turn(e.shiftKey ? -1 : 1, false),
      ArrowDown: onControl ? undefined : () => (scrolls ? stage.current?.scrollBy(90) : turn(1, false)),
      ArrowUp: onControl ? undefined : () => (scrolls ? stage.current?.scrollBy(-90) : turn(-1, false)),
      Home: () => { jump(); stage.current?.goToFraction(0); },
      End: () => { jump(); stage.current?.goToFraction(1); },
      '/': () => setPanel('search'),
      c: () => toggle('contents'),
      n: () => toggle('notes'),
      a: () => toggle('type'),
      b: () => void toggleBookmark(),
      f: toggleFullScreen,
      Escape: () => {
        if (footnote) setFootnote(null);
        else if (selected) closeMenu();
        else if (panel) closePanel();
        else if (scrolling !== 'off') setScrolling('off');
        else setControls(c => !c);
      },
    };
    const action = run[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (!action || (e.repeat && !/^(Arrow|Page| )/.test(e.key))) return; // only turning pages makes sense again and again
    e.preventDefault();
    if (e.repeat && !scrolls) {
      if (e.timeStamp - lastTurn.current < HELD_EVERY) return;
      lastTurn.current = e.timeStamp;
    }
    action();
  }, [settings.layout, rtl, turn, jump, toggle, toggleBookmark, selected, footnote, panel, scrolling, closeMenu, closePanel]);
  useEffect(() => {
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [onKey]);

  useEffect(() => {
    document.title = `${title} - bide`;
    return () => { document.title = 'bide'; };
  }, [title]);

  const listening = narration.status === 'playing' || narration.status === 'paused';
  const tools: { id: PanelId | 'listen'; label: string; icon: Icon; shortcut?: string }[] = [
    { id: 'contents', label: 'Contents', icon: List, shortcut: 'C' },
    { id: 'notes', label: 'Notes', icon: Notebook, shortcut: 'N' },
    { id: 'search', label: 'Search', icon: Search, shortcut: '/' },
    ...(opened?.canListen ? [{ id: 'listen' as const, label: 'Listen', icon: Headphones }] : []),
    { id: 'type', label: pdf || opened?.fixed ? 'Page' : 'Type', icon: Letters, shortcut: 'A' },
  ];
  const toolbar = (className: string) => (
    <nav className={className} aria-label="Reader">
      {tools.map(({ id, ...tool }) => (
        <IconButton
          key={id}
          {...tool}
          size={21}
          aria-pressed={id === 'listen' ? listening : panel === id}
          disabled={!opened}
          onClick={() => {
            if (id !== 'listen') return toggle(id);
            setPanel(null);
            setScrolling('off');
            if (listening) narration.stop();
            else narration.start();
          }}
        />
      ))}
    </nav>
  );

  const colors = {
    '--l-bg': theme.surface, '--l-ink': theme.text, '--l-muted': theme.muted, '--l-soft': theme.soft, '--l-sky': theme.soft,
    '--l-btn': theme.text, '--l-btn-hover': theme.text, '--l-on-btn': theme.page, '--rdr-page': theme.page, '--rdr-link': theme.link,
    '--l-edge': `color-mix(in srgb, ${theme.text} 12%, transparent)`, colorScheme: theme.dark ? 'dark' : 'light',
  } as React.CSSProperties;

  if (error) {
    return (
      <div className="bide l-message" style={colors}>
        <h1>This book won’t open</h1>
        <p>{error}</p>
        <Link to="/library" className="l-btn">Back to library</Link>
      </div>
    );
  }

  return (
    <div className="bide rdr" style={colors} data-controls={controls || !!panel || undefined} data-layout={settings.layout} data-open={!!opened || undefined}>
      <header className="rdr-top">
        <Link to="/library" className="rdr-back" aria-label="Library" data-tip="Library"><ArrowLeft size={21} /></Link>
        <p title={title}>{title}</p>
        <IconButton
          label={bookmark ? 'Remove bookmark' : 'Bookmark this page'}
          icon={BookmarkIcon}
          shortcut="B"
          size={21}
          className="rdr-bookmark"
          aria-pressed={!!bookmark}
          disabled={!opened}
          onClick={toggleBookmark}
        />
        {toolbar('rdr-tools')}
      </header>

      <main className="rdr-stage" aria-label={title}>
        {Stage && (
          <Stage
            ref={stage}
            file={book.file}
            type={type}
            start={position}
            settings={settings}
            theme={theme}
            highlights={shown}
            onReady={setOpened}
            onPlace={onPlace}
            onSelect={onSelect}
            onTap={onTap}
            onFootnote={setFootnote}
            onKey={onKey}
            onError={setError}
            onJump={jump}
          />
        )}
        {!opened && <p className="rdr-opening" role="status">Opening {title}…</p>}
      </main>

      {opened && settings.layout !== 'scroll' && (
        <>
          <button type="button" className="rdr-turn" data-side="left" aria-label={rtl ? 'Next page' : 'Previous page'} tabIndex={-1} onClick={() => turn(rtl ? 1 : -1)}><ChevronLeft size={26} /></button>
          <button type="button" className="rdr-turn" data-side="right" aria-label={rtl ? 'Previous page' : 'Next page'} tabIndex={-1} onClick={() => turn(rtl ? -1 : 1)}><ChevronRight size={26} /></button>
        </>
      )}

      {place && (
        <p className="rdr-folio" aria-hidden>
          <span>{place.chapter}</span>
          <span>{place.page} of {place.pages}</span>
        </p>
      )}
      {place && settings.layout === 'scroll' && (place.chapterDone || (place.atEnd && !finished)) && (
        <button type="button" className="l-btn rdr-onward" onClick={() => (place.atEnd ? setFinished(true) : stage.current?.nextChapter())}>
          {place.atEnd ? 'That’s the end' : 'Next chapter'}
          <ArrowRight size={18} />
        </button>
      )}

      <footer className="rdr-foot">
        {place && opened && (
          <Progress
            place={place}
            marks={opened.chapterMarks}
            rtl={rtl}
            cameFrom={cameFrom}
            onGo={fraction => { jump(); stage.current?.goToFraction(fraction); }}
            onBack={() => { jumped(); stage.current?.goBack(); setCameFrom(null); }}
          />
        )}
        {toolbar('rdr-bar')}
      </footer>

      {listening && <ListenBar playing={narration.status === 'playing'} settings={settings} language={narration.language} onChange={change} onToggle={narration.toggle} onSkip={narration.skip} onClose={narration.stop} />}
      {scrolling !== 'off' && <ScrollBar playing={scrolling === 'on'} settings={settings} onChange={change} onToggle={() => setScrolling(s => (s === 'on' ? 'paused' : 'on'))} onClose={stopScrolling} />}

      {selected?.highlight && (
        <HighlightEnds highlight={beingDragged || selected.highlight} stage={stage} rtl={rtl} onDrag={next => setDragged(next && reshaped(next))} onDone={onReshaped} />
      )}
      {selected && (
        <SelectionMenu
          key={selected.highlight?.id ?? selected.text}
          selected={selected}
          title={title}
          away={!!beingDragged}
          onColor={color => { setLastColor(color); mark({ color }); }}
          onNote={note => mark({ note })}
          onRemove={() => selected.highlight && remove(selected.highlight)}
          onCard={() => { setCard(selected.text); closeMenu(); }}
          onClose={closeMenu}
        />
      )}

      {footnote && <FootnotePopup footnote={footnote} onGo={() => { setFootnote(null); goTo(footnote.target); }} onClose={() => setFootnote(null)} />}
      {image && <ImageViewer image={image} onClose={() => setImage(null)} />}

      {panel === 'contents' && <ContentsPanel chapters={opened?.chapters ?? []} current={place?.chapterId} onGo={target => { goTo(target); setPanel(null); }} onClose={closePanel} />}
      {panel === 'notes' && (
        <NotesPanel
          book={{ title, author }}
          highlights={highlights}
          bookmarks={bookmarks}
          onGoTo={goTo}
          onRemoveBookmark={dropBookmark}
          onGo={h => goTo(h.pdf ? h.pdf[0].page : h.cfi_range)}
          onNote={(h, note) => keep({ ...h, note })}
          onCard={h => setCard(h.text)}
          onRemove={remove}
          onClose={closePanel}
        />
      )}
      {panel === 'search' && <SearchPanel stage={stage} query={query} onQuery={setQuery} onGo={goTo} onClose={closePanel} />}
      {panel === 'type' && (
        <TypePanel
          kind={pdf ? 'pdf' : opened?.fixed ? 'fixed' : 'text'}
          settings={settings}
          themeId={theme.id}
          custom={custom}
          onChange={change}
          onCustom={changeCustom}
          onAutoScroll={() => { setPanel(null); setControls(false); narration.stop(); setScrolling('on'); }}
          onFullScreen={document.fullscreenEnabled ? toggleFullScreen : undefined}
          onClose={closePanel}
        />
      )}

      {finished && <Finished title={title} highlights={highlights.length} onNotes={() => { setFinished(false); setPanel('notes'); }} onBack={() => setFinished(false)} />}
      {card && <QuoteCard text={card} book={{ title, author }} onClose={() => setCard('')} />}
      {undo && (
        <p className="l-undo" role="status">
          Highlight removed
          <button type="button" onClick={() => { keep(undo); setUndo(null); }}><Undo2 size={16} />Undo</button>
        </p>
      )}
      {failed && <p role="alert" className="l-toast" onClick={() => setFailed(false)}>That didn’t save. Your browser may be out of space.</p>}
      <Tips />
    </div>
  );
}
