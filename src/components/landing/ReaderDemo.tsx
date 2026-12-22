import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, List, Minus, Plus, Trash2 } from 'lucide-react';
import { getShell } from '../../lib/theme';
import { COLORS, PARAGRAPHS, type DemoHighlight } from './walden';

export type PageColor = 'paper' | 'sepia' | 'ink';

const PAGES: { value: PageColor; label: string }[] = [
  { value: 'paper', label: 'Paper' },
  { value: 'sepia', label: 'Sepia' },
  { value: 'ink', label: 'Ink' },
];
// The same three faces the real reader uses.
const FACES = [
  { value: 'serif', label: 'Serif', stack: 'Georgia, "Times New Roman", serif' },
  { value: 'sans', label: 'Sans-serif', stack: 'GeistSans, system-ui, sans-serif' },
  { value: 'mono', label: 'Monospace', stack: 'ui-monospace, SFMono-Regular, Menlo, monospace' },
];
const MENU_WIDTH = 220;

interface Props {
  page: PageColor;
  onPageChange: (page: PageColor) => void;
  highlights: DemoHighlight[];
  onHighlightsChange: (next: DemoHighlight[]) => void;
}

/** A small working copy of the reader: turn pages, change the type and the page, tap to highlight. */
export function ReaderDemo({ page, onPageChange, highlights, onHighlightsChange }: Props) {
  const shell = getShell(page);
  const frame = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLDivElement>(null);
  const touchX = useRef(0);
  const [face, setFace] = useState(FACES[0]);
  const [size, setSize] = useState(18);
  const [at, setAt] = useState(0);
  const [layout, setLayout] = useState({ step: 0, count: 1 });
  const [color, setColor] = useState(COLORS[0].value);
  const [menu, setMenu] = useState<{ id: string; left: number; top: number } | null>(null);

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

  const sentence = (id: string) => frame.current?.querySelector<HTMLElement>(`[data-sentence="${id}"]`);
  const closeMenu = useCallback((refocus = false) => {
    setMenu(m => {
      if (m && refocus) sentence(m.id)?.focus({ preventScroll: true });
      return null;
    });
  }, []);

  useEffect(() => {
    if (!menu) return;
    const onDown = (e: PointerEvent) => {
      if (!(e.target as HTMLElement).closest('[data-sentence], .rd-menu')) closeMenu();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeMenu(true);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menu, closeMenu]);

  const turn = (by: number) => {
    setMenu(null);
    setAt(a => Math.max(0, Math.min(layout.count - 1, a + by)));
  };

  // Tabbing to a sentence on another page turns to that page.
  const follow = (el: HTMLElement) => {
    if (view.current) view.current.scrollLeft = 0;
    if (!text.current || !layout.step) return;
    const x = el.getClientRects()[0].left - text.current.getBoundingClientRect().left;
    setAt(Math.max(0, Math.min(layout.count - 1, Math.floor((x + 1) / layout.step))));
  };

  const tap = (id: string, el: HTMLElement) => {
    if (menu?.id === id) return closeMenu();
    if (!highlights.some(h => h.id === id)) onHighlightsChange([...highlights, { id, color }]);
    const f = frame.current!.getBoundingClientRect();
    const v = view.current!.getBoundingClientRect();
    // A sentence can run over onto the next page, so only look at the lines in view.
    const lines = Array.from(el.getClientRects()).filter(r => r.left >= v.left - 1 && r.right <= v.right + 1);
    const line = lines.find(r => r.width > 48) ?? lines[0];
    if (!line) return;
    const left = Math.max(8, Math.min(line.left - f.left + line.width / 2 - MENU_WIDTH / 2, f.width - MENU_WIDTH - 8));
    setMenu({ id, left, top: line.top - f.top - 54 });
  };

  const active = menu && highlights.find(h => h.id === menu.id);

  return (
    <div
      ref={frame}
      className="rd"
      data-page={page}
      style={{ backgroundColor: shell.bg, color: shell.text, ['--rd-line' as string]: shell.border, ['--rd-muted' as string]: shell.muted }}
    >
      <div className="rd-bar">
        <p className="rd-title">
          <List size={18} strokeWidth={1.75} aria-hidden />
          <span>Walden</span>
        </p>
        <div className="rd-tools">
          <div className="rd-group" role="group" aria-label="Text size">
            <button type="button" aria-label="Smaller text" disabled={size <= 14} onClick={() => { setMenu(null); setSize(s => s - 2); }}><Minus size={16} /></button>
            <span aria-live="polite">{size}</span>
            <button type="button" aria-label="Larger text" disabled={size >= 28} onClick={() => { setMenu(null); setSize(s => s + 2); }}><Plus size={16} /></button>
          </div>
          <div className="rd-group" role="group" aria-label="Typeface">
            {FACES.map(f => (
              <button key={f.value} type="button" aria-label={f.label} title={f.label} aria-pressed={f === face} style={{ fontFamily: f.stack }} onClick={() => { setMenu(null); setFace(f); }}>
                Aa
              </button>
            ))}
          </div>
          <div className="rd-group" role="group" aria-label="Page color">
            {PAGES.map(p => (
              <button key={p.value} type="button" aria-label={p.label} title={p.label} aria-pressed={p.value === page} className="rd-swatch" onClick={() => onPageChange(p.value)}>
                <span style={{ backgroundColor: getShell(p.value).bg }} />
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
          if (Math.abs(dx) > 48) turn(dx < 0 ? 1 : -1);
        }}
      >
        <div ref={text} className="rd-text" style={{ fontFamily: face.stack, fontSize: size, transform: `translateX(${-at * layout.step}px)` }}>
          <h3>Where I Lived, and What I Lived For</h3>
          {PARAGRAPHS.map(p => (
            <p key={p[0].id}>
              {p.map(s => {
                const h = highlights.find(x => x.id === s.id);
                return (
                  <span key={s.id}>
                    <span
                      role="button"
                      tabIndex={0}
                      data-sentence={s.id}
                      aria-pressed={!!h}
                      className="rd-sentence"
                      style={h && { backgroundColor: `${h.color}${page === 'ink' ? '55' : '80'}` }}
                      onFocus={e => follow(e.currentTarget)}
                      onClick={e => tap(s.id, e.currentTarget)}
                      onKeyDown={e => {
                        if (e.key !== 'Enter' && e.key !== ' ') return;
                        e.preventDefault();
                        tap(s.id, e.currentTarget);
                      }}
                    >
                      {s.text}
                    </span>{' '}
                  </span>
                );
              })}
            </p>
          ))}
        </div>
      </div>

      <div className="rd-foot">
        <p>Tap a sentence to highlight it</p>
        <div className="rd-group">
          <button type="button" aria-label="Previous page" disabled={at === 0} onClick={() => turn(-1)}><ArrowLeft size={18} strokeWidth={1.75} /></button>
          <span className="rd-count" aria-live="polite">{at + 1} of {layout.count}</span>
          <button type="button" aria-label="Next page" disabled={at === layout.count - 1} onClick={() => turn(1)}><ArrowRight size={18} strokeWidth={1.75} /></button>
        </div>
      </div>

      {menu && (
        <div className="rd-menu" role="group" aria-label="Highlight color" style={{ left: menu.left, top: menu.top, width: MENU_WIDTH }}>
          {COLORS.map(c => (
            <button
              key={c.value}
              type="button"
              aria-label={c.name}
              aria-pressed={active?.color === c.value}
              onClick={() => {
                setColor(c.value);
                onHighlightsChange(highlights.map(h => (h.id === menu.id ? { ...h, color: c.value } : h)));
                closeMenu(true);
              }}
            >
              <span style={{ backgroundColor: c.value }} />
            </button>
          ))}
          <button
            type="button"
            aria-label="Remove highlight"
            onClick={() => {
              onHighlightsChange(highlights.filter(h => h.id !== menu.id));
              closeMenu(true);
            }}
          >
            <Trash2 size={17} strokeWidth={1.75} />
          </button>
        </div>
      )}
    </div>
  );
}
