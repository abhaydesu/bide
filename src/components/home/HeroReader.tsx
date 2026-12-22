import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { List, Trash2 } from 'lucide-react';
import { getShell } from '../../lib/theme';
import {
  DEMO_BOOK,
  DEMO_PARAGRAPHS,
  HIGHLIGHT_COLORS,
  type DemoHighlight,
  type DemoTheme,
} from './demo';

const THEMES: { value: DemoTheme; label: string }[] = [
  { value: 'paper', label: 'Paper' },
  { value: 'sepia', label: 'Sepia' },
  { value: 'ink', label: 'Ink' },
];

const MENU_W = 212;
const MENU_H = 44;

interface MenuState {
  id: string;
  left: number;
  top: number;
}

interface HeroReaderProps {
  theme: DemoTheme;
  onThemeChange: (theme: DemoTheme) => void;
  highlights: DemoHighlight[];
  onHighlightsChange: (next: DemoHighlight[]) => void;
}

/** Alpha-blend a highlight color over the page, a little stronger on light pages. */
function highlightFill(color: string, theme: DemoTheme) {
  return `${color}${theme === 'ink' ? '52' : '73'}`;
}

/**
 * A working miniature of the reader: tap a sentence to highlight it,
 * change its color or remove it, and switch the page theme.
 */
export function HeroReader({ theme, onThemeChange, highlights, onHighlightsChange }: HeroReaderProps) {
  const shell = getShell(theme);
  const frameRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [lastColor, setLastColor] = useState<string>(HIGHLIGHT_COLORS[0].value);
  const [touched, setTouched] = useState(false);

  const byId = useMemo(() => new Map(highlights.map(h => [h.id, h])), [highlights]);

  const closeMenu = useCallback((refocus = false) => {
    if (refocus && menu) {
      frameRef.current?.querySelector<HTMLElement>(`[data-sentence="${menu.id}"]`)?.focus();
    }
    setMenu(null);
  }, [menu]);

  const openMenu = (id: string, el: HTMLElement) => {
    const frame = frameRef.current;
    if (!frame) return;
    const fr = frame.getBoundingClientRect();
    const rects = el.getClientRects();
    // Skip a stray word left at the end of the previous line, e.g. a lone "I".
    const first = Array.from(rects).find(r => r.width > 48) ?? rects[0];
    const last = rects[rects.length - 1];

    // Centre over the first full line of the sentence, kept inside the frame.
    let left = first.left - fr.left + first.width / 2 - MENU_W / 2;
    left = Math.max(8, Math.min(left, fr.width - MENU_W - 8));
    let top = first.top - fr.top - MENU_H - 8;
    if (top < 8) top = last.bottom - fr.top + 8;

    setMenu({ id, left, top });
  };

  const handleSentence = (id: string, el: HTMLElement) => {
    setTouched(true);
    if (!byId.has(id)) {
      const order = highlights.reduce((max, h) => Math.max(max, h.order), 0) + 1;
      onHighlightsChange([...highlights, { id, color: lastColor, order }]);
      openMenu(id, el);
      return;
    }
    if (menu?.id === id) closeMenu();
    else openMenu(id, el);
  };

  const setColor = (color: string) => {
    if (!menu) return;
    setLastColor(color);
    onHighlightsChange(highlights.map(h => (h.id === menu.id ? { ...h, color } : h)));
    closeMenu(true);
  };

  const remove = () => {
    if (!menu) return;
    onHighlightsChange(highlights.filter(h => h.id !== menu.id));
    closeMenu(true);
  };

  // Dismiss on outside press, Escape, or anything that moves the text.
  useEffect(() => {
    if (!menu) return;
    const onPointer = (e: PointerEvent) => {
      const target = e.target as HTMLElement;
      if (menuRef.current?.contains(target) || target.closest('[data-sentence]')) return;
      closeMenu();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeMenu(true);
    };
    const onResize = () => closeMenu();
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    };
  }, [menu, closeMenu]);

  const activeColor = menu ? byId.get(menu.id)?.color : undefined;
  const count = highlights.length;

  return (
    <div
      ref={frameRef}
      className="demo-reader relative flex flex-col h-full rounded-[16px]"
      style={{
        backgroundColor: shell.bg,
        color: shell.text,
        ['--page-border' as string]: shell.border,
        ['--page-muted' as string]: shell.muted,
      }}
    >
      {/* Toolbar */}
      <div className="flex items-center gap-3 h-12 pl-4 pr-2 border-b" style={{ borderColor: shell.border }}>
        <List size={16} strokeWidth={1.75} style={{ color: shell.muted }} aria-hidden />
        <p className="flex-1 min-w-0 truncate text-[13px] leading-none">
          <span className="font-medium">{DEMO_BOOK.title}</span>
          <span className="hidden sm:inline" style={{ color: shell.muted }}> · {DEMO_BOOK.chapter}</span>
        </p>
        <div role="radiogroup" aria-label="Page theme" className="flex items-center">
          {THEMES.map(t => {
            const s = getShell(t.value);
            const selected = t.value === theme;
            return (
              <button
                key={t.value}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label={`${t.label} theme`}
                title={t.label}
                onClick={() => {
                  setTouched(true);
                  closeMenu();
                  onThemeChange(t.value);
                }}
                className="demo-swatch grid place-items-center w-8 h-8 rounded-full"
              >
                <span
                  className="block w-[18px] h-[18px] rounded-full"
                  style={{
                    backgroundColor: s.bg,
                    boxShadow: selected
                      ? `0 0 0 1px ${shell.bg}, 0 0 0 2.5px ${shell.text}`
                      : `inset 0 0 0 1px ${theme === 'ink' ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.14)'}`,
                  }}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Page */}
      <div
        className="flex-1 px-6 sm:px-10 pt-7 pb-6 text-[16px] sm:text-[17px] leading-[1.7]"
        style={{ fontFamily: '"Lora", Georgia, serif' }}
      >
        {DEMO_PARAGRAPHS.map((para, i) => (
          <p key={i} className={i > 0 ? 'mt-4 indent-6' : ''}>
            {para.map(s => {
              const h = byId.get(s.id);
              return (
                <span key={s.id}>
                  <span
                    data-sentence={s.id}
                    role="button"
                    tabIndex={0}
                    aria-pressed={!!h}
                    aria-haspopup="menu"
                    aria-expanded={menu?.id === s.id}
                    onClick={e => handleSentence(s.id, e.currentTarget)}
                    onKeyDown={e => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSentence(s.id, e.currentTarget);
                      }
                    }}
                    className="demo-sentence"
                    style={h ? { backgroundColor: highlightFill(h.color, theme) } : undefined}
                  >
                    {s.text}
                  </span>{' '}
                </span>
              );
            })}
          </p>
        ))}
      </div>

      {/* Footer */}
      <div className="flex items-center gap-4 h-11 px-4 text-[12px] border-t" style={{ borderColor: shell.border, color: shell.muted }}>
        <p className="min-w-0 truncate" aria-live="polite">
          {touched ? `${count} ${count === 1 ? 'highlight' : 'highlights'}` : 'Tap a sentence to highlight it'}
        </p>
        <div className="flex-1 h-[2px] rounded-full" style={{ backgroundColor: shell.border }}>
          <div className="h-full w-[34%] rounded-full" style={{ backgroundColor: shell.muted }} />
        </div>
        <span className="tabular-nums">34%</span>
      </div>

      {/* Highlight menu */}
      {menu && (
        <div
          ref={menuRef}
          role="menu"
          aria-label="Highlight color"
          className="highlight-menu-pop absolute z-10 flex items-center justify-between px-1.5 rounded-full"
          style={{
            left: menu.left,
            top: menu.top,
            width: MENU_W,
            height: MENU_H,
            backgroundColor: theme === 'ink' ? '#22252c' : '#ffffff',
            boxShadow:
              theme === 'ink'
                ? 'inset 0 1px 0 rgba(255,255,255,0.08), 0 0 0 1px rgba(255,255,255,0.08), 0 12px 28px -8px rgba(0,0,0,0.6)'
                : '0 0 0 1px rgba(20,20,30,0.08), 0 4px 8px -2px rgba(20,20,30,0.08), 0 14px 28px -6px rgba(20,20,30,0.16)',
          }}
        >
          {HIGHLIGHT_COLORS.map(c => {
            const selected = c.value === activeColor;
            return (
              <button
                key={c.value}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                aria-label={c.name}
                onClick={() => setColor(c.value)}
                className="demo-swatch grid place-items-center w-8 h-8 rounded-full"
              >
                <span
                  className="block w-5 h-5 rounded-full"
                  style={{
                    backgroundColor: c.value,
                    boxShadow: selected ? `0 0 0 2px ${theme === 'ink' ? '#22252c' : '#fff'}, 0 0 0 3.5px ${c.value}` : 'none',
                  }}
                />
              </button>
            );
          })}
          <span className="w-px h-5 mx-0.5" style={{ backgroundColor: theme === 'ink' ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.1)' }} />
          <button
            type="button"
            role="menuitem"
            aria-label="Remove highlight"
            onClick={remove}
            className="demo-swatch grid place-items-center w-8 h-8 rounded-full"
            style={{ color: theme === 'ink' ? '#a3a8b3' : '#6b7280' }}
          >
            <Trash2 size={15} strokeWidth={1.75} />
          </button>
        </div>
      )}
    </div>
  );
}
