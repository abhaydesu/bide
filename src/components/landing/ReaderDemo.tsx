import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, List, Minus, Plus, Trash } from '../common/icons';
import { HIGHLIGHT_COLORS } from '../../lib/highlights';
import { FONTS } from '../../reader/logic/settings';
import { THEMES, type ThemeId } from '../../reader/logic/themes';
import { mark, paragraphs, piecesOf, selectedIn, type DemoHighlight, type Span } from './passage';

// The reader's own faces and pages, so nothing here is a promise the app doesn't keep.
const FACES = FONTS.filter(f => f.id !== 'book');
const MENU_WIDTH = 190;

/** What the menu is for: words just selected, or a highlight already there. */
type Target = Span | { id: string };

interface Props {
  page: ThemeId;
  onPageChange: (page: ThemeId) => void;
  highlights: DemoHighlight[];
  onHighlightsChange: (next: DemoHighlight[]) => void;
}

/** A small working copy of the reader: turn pages, change the type and the page, select words to highlight them. */
export function ReaderDemo({ page, onPageChange, highlights, onHighlightsChange }: Props) {
  const theme = THEMES.find(t => t.id === page)!;
  const frame = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLDivElement>(null);
  const touchX = useRef(0);
  const [face, setFace] = useState(FACES[0]);
  const [size, setSize] = useState(19);
  const [at, setAt] = useState(0);
  const [layout, setLayout] = useState({ step: 0, count: 1 });
  const [menu, setMenu] = useState<{ target: Target; left: number; top: number } | null>(null);

  // Text flows into columns. A "page" is however many columns fit across the view.
  const measure = useCallback(() => {
    if (!view.current || !text.current) return;
    const gap = parseFloat(getComputedStyle(text.current).columnGap) || 0;
    const step = view.current.clientWidth + gap;
    const count = Math.max(1, Math.ceil((text.current.scrollWidth + gap - 2) / step));
    setLayout(l => (l.step === step && l.count === count ? l : { step, count }));
    setAt(a => Math.min(a, count - 1));
  }, []);

  useLayoutEffect(measure, [measure, face, size]);
  useEffect(() => {
    const ro = new ResizeObserver(() => {
      setMenu(null);
      measure();
    });
    ro.observe(view.current!);
    return () => ro.disconnect();
  }, [measure]);

  const closeMenu = useCallback(() => {
    setMenu(null);
    getSelection()?.removeAllRanges();
  }, []);

  const openMenu = useCallback((target: Target, range: Range) => {
    const f = frame.current!.getBoundingClientRect();
    const v = view.current!.getBoundingClientRect();
    // Words can run over onto the next page, so only look at the lines in view.
    const lines = Array.from(range.getClientRects()).filter(r => r.width > 1 && r.left >= v.left - 1 && r.right <= v.right + 1);
    if (!lines.length) return;
    const first = lines[0];
    const last = lines.at(-1)!;
    // Phones put their own menu above the words, so ours goes below.
    const below = matchMedia('(pointer: coarse)').matches || first.top - f.top < 60;
    const line = below ? last : first;
    const left = Math.max(8, Math.min(line.left - f.left + line.width / 2 - MENU_WIDTH / 2, f.width - MENU_WIDTH - 8));
    setMenu({ target, left, top: below ? line.bottom - f.top + 10 : line.top - f.top - 54 });
  }, []);

  // Select some words and the colors appear, the same way as in the reader.
  useEffect(() => {
    let timer = 0;
    const look = () => {
      const selection = getSelection();
      if (!selection?.rangeCount || selection.isCollapsed) {
        setMenu(m => (m && 'id' in m.target ? m : null));
        return;
      }
      const range = selection.getRangeAt(0);
      const span = text.current && selectedIn(text.current, range);
      if (span) openMenu(span, range);
    };
    const settle = (delay: number) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(look, delay);
    };
    const onUp = () => settle(10);
    const onChange = () => settle(350);
    const onDown = (e: PointerEvent) => {
      if (!(e.target as HTMLElement).closest('.rd-menu')) setMenu(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeMenu();
    };
    document.addEventListener('pointerup', onUp);
    document.addEventListener('selectionchange', onChange);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('pointerup', onUp);
      document.removeEventListener('selectionchange', onChange);
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [openMenu, closeMenu]);

  const turn = (by: number) => {
    setMenu(null);
    setAt(a => Math.max(0, Math.min(layout.count - 1, a + by)));
  };

  const openHighlight = (h: DemoHighlight, el: HTMLElement) => {
    if (!getSelection()?.isCollapsed) return;
    const range = document.createRange();
    range.selectNodeContents(el);
    openMenu({ id: h.id }, range);
  };

  const paint = (color: string) => {
    if (!menu) return;
    const { target } = menu;
    onHighlightsChange('id' in target ? highlights.map(h => (h.id === target.id ? { ...h, color } : h)) : mark(highlights, target, color));
    closeMenu();
  };

  const open = menu && 'id' in menu.target ? menu.target.id : null;
  const active = highlights.find(h => h.id === open);

  return (
    <div
      ref={frame}
      className="rd"
      data-dark={theme.dark || undefined}
      style={{ backgroundColor: theme.page, color: theme.text, ['--rd-muted' as string]: theme.muted, ['--rd-menu' as string]: theme.surface }}
    >
      <div className="rd-bar">
        <p className="rd-title">
          <List size={18} />
          <span>Walden</span>
        </p>
        <div className="rd-tools">
          <div className="rd-group" role="group" aria-label="Text size">
            <button type="button" aria-label="Smaller text" disabled={size <= 15} onClick={() => { setMenu(null); setSize(s => s - 2); }}><Minus size={16} /></button>
            <span aria-live="polite">{size}</span>
            <button type="button" aria-label="Larger text" disabled={size >= 27} onClick={() => { setMenu(null); setSize(s => s + 2); }}><Plus size={16} /></button>
          </div>
          <div className="rd-group" role="group" aria-label="Typeface">
            {FACES.map(f => (
              <button key={f.id} type="button" aria-label={f.name} title={f.name} aria-pressed={f === face} style={{ fontFamily: f.stack }} onClick={() => { setMenu(null); setFace(f); }}>
                Aa
              </button>
            ))}
          </div>
          <div className="rd-group" role="group" aria-label="Page color">
            {THEMES.map(t => (
              <button key={t.id} type="button" aria-label={t.name} title={t.name} aria-pressed={t.id === page} className="rd-swatch" onClick={() => onPageChange(t.id)}>
                <span style={{ backgroundColor: t.page }} />
              </button>
            ))}
          </div>
        </div>
      </div>

      <div
        ref={view}
        className="rd-view"
        onTouchStart={e => { touchX.current = e.touches[0].clientX; }}
        onTouchEnd={e => {
          const dx = e.changedTouches[0].clientX - touchX.current;
          if (Math.abs(dx) > 48 && getSelection()?.isCollapsed !== false) turn(dx < 0 ? 1 : -1);
        }}
      >
        <div ref={text} className="rd-text" style={{ fontFamily: face.stack, fontSize: size, transform: `translateX(${-at * layout.step}px)` }}>
          <h3>Where I Lived, and What I Lived For</h3>
          {paragraphs.map(p => (
            <p key={p.from} data-from={p.from}>
              {piecesOf(p, highlights).map(({ text, highlight: h }, i) => (h ? (
                <mark
                  key={h.id}
                  className="rd-mark"
                  style={{ ['--mark' as string]: `${h.color}${theme.dark ? '60' : '99'}` }}
                  onClick={e => openHighlight(h, e.currentTarget)}
                >
                  {text}
                </mark>
              ) : <Fragment key={i}>{text}</Fragment>))}
            </p>
          ))}
        </div>
      </div>

      <div className="rd-foot">
        <p>Select a few words to highlight them</p>
        <div className="rd-group">
          <button type="button" aria-label="Previous page" disabled={at === 0} onClick={() => turn(-1)}><ArrowLeft size={18} /></button>
          <span className="rd-count" aria-live="polite">{at + 1} of {layout.count}</span>
          <button type="button" aria-label="Next page" disabled={at === layout.count - 1} onClick={() => turn(1)}><ArrowRight size={18} /></button>
        </div>
      </div>

      {menu && (
        // Pressing a button here mustn't clear the selection it's about.
        <div className="rd-menu" role="group" aria-label="Highlight color" style={{ left: menu.left, top: menu.top, width: active ? MENU_WIDTH : undefined }} onMouseDown={e => e.preventDefault()}>
          {HIGHLIGHT_COLORS.map(c => (
            <button key={c.value} type="button" aria-label={c.name} aria-pressed={active?.color === c.value} onClick={() => paint(c.value)}>
              <span style={{ backgroundColor: c.value }} />
            </button>
          ))}
          {active && (
            <button
              type="button"
              aria-label="Remove highlight"
              onClick={() => {
                onHighlightsChange(highlights.filter(h => h.id !== active.id));
                closeMenu();
              }}
            >
              <Trash size={17} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
