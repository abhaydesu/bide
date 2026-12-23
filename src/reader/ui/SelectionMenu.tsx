import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BookA, Check, Copy, Pen, Picture, Trash } from '../../components/common/icons';
import { IconButton } from '../../components/common/IconButton';
import { displayColor, HIGHLIGHT_COLORS } from '../../lib/highlights';
import { lookUp, pageFor, wordFrom, type Definition } from '../logic/dictionary';
import type { Selected } from '../stage';
import { NoteForm } from './NoteForm';

interface Props {
  selected: Selected;
  onColor: (color: string) => void;
  onNote: (note: string) => void;
  onRemove: () => void;
  onCard: () => void;
  onClose: () => void;
}

type Mode = 'actions' | 'note' | 'word';
const SPACE = 12;

/** What can be done with a few selected words, right beside them. On a phone it sits at the bottom, clear of the phone's own menu. */
export function SelectionMenu({ selected, onColor, onNote, onRemove, onCard, onClose }: Props) {
  const { text, box, highlight } = selected;
  const ref = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<Mode>('actions');
  const [copied, setCopied] = useState(false);
  const [at, setAt] = useState<{ left: number; top: number }>();
  const word = wordFrom(text);

  useLayoutEffect(() => {
    const el = ref.current!;
    const place = () => {
      const { offsetWidth: w, offsetHeight: h } = el;
      const left = Math.min(Math.max(SPACE, box.left + box.width / 2 - w / 2), innerWidth - w - SPACE);
      const above = box.top - h - SPACE;
      const below = box.top + box.height + SPACE;
      const top = above > SPACE ? above : below + h < innerHeight - SPACE ? below : Math.max(SPACE, innerHeight - h - 80);
      setAt({ left, top });
    };
    place();
    // A definition arriving makes it taller.
    const observer = new ResizeObserver(place);
    observer.observe(el);
    return () => observer.disconnect();
  }, [box, mode]);

  return (
    <div
      ref={ref}
      className="rdr-menu"
      data-mode={mode}
      role="dialog"
      aria-label={highlight ? 'Highlight' : 'Selected text'}
      style={at ? { left: at.left, top: at.top } : { visibility: 'hidden' }}
      onKeyDown={e => { if (e.key === 'Escape') onClose(); }}
    >
      {mode === 'actions' && (
        <>
          <div className="rdr-colors" role="group" aria-label="Highlight color">
            {HIGHLIGHT_COLORS.map(c => (
              <button key={c.value} type="button" aria-label={c.name} aria-pressed={!!highlight && displayColor(highlight.color) === c.value} onClick={() => onColor(c.value)}>
                <span style={{ backgroundColor: c.value }} />
              </button>
            ))}
          </div>
          <div className="rdr-menu-actions">
            <IconButton label={highlight?.note ? 'Edit note' : 'Note'} icon={Pen} onClick={() => setMode('note')} />
            {word && <IconButton label="Look up" icon={BookA} onClick={() => setMode('word')} />}
            <IconButton
              label={copied ? 'Copied' : 'Copy'}
              icon={copied ? Check : Copy}
              onClick={async () => {
                await navigator.clipboard.writeText(text);
                setCopied(true);
                setTimeout(onClose, 700);
              }}
            />
            <IconButton label="Quote card" icon={Picture} onClick={onCard} />
            {highlight && <IconButton label="Remove" icon={Trash} onClick={onRemove} />}
          </div>
          {highlight?.note && <p className="rdr-menu-note">{highlight.note}</p>}
        </>
      )}
      {mode === 'note' && <NoteForm note={highlight?.note} onSave={onNote} onCancel={() => (highlight ? setMode('actions') : onClose())} />}
      {mode === 'word' && word && <Meaning word={word} />}
    </div>
  );
}

function Meaning({ word }: { word: string }) {
  const [found, setFound] = useState<Definition | null>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const stop = new AbortController();
    lookUp(word, (url, init) => fetch(url, init), stop.signal).then(setFound, err => {
      if (stop.signal.aborted) return;
      console.warn('Look up failed:', err);
      setFailed(true);
    });
    return () => stop.abort();
  }, [word]);

  return (
    <div className="rdr-word" aria-live="polite">
      <h3>{found?.word ?? word}</h3>
      {failed && <p>{navigator.onLine ? 'Wiktionary isn’t answering. Try again in a moment.' : 'You’re offline. Looking up words needs a connection.'}</p>}
      {!failed && found === undefined && <p>Looking it up…</p>}
      {found === null && <p>Wiktionary doesn’t have this one.</p>}
      {found?.parts.map((p, i) => (
        <section key={i}>
          <h4>{p.part}</h4>
          <ol>{p.meanings.map(m => <li key={m}>{m}</li>)}</ol>
        </section>
      ))}
      <footer>
        {found ? <a href={pageFor(found.word)} target="_blank" rel="noreferrer">More on Wiktionary</a> : 'From Wiktionary'}. Only this word is sent.
      </footer>
    </div>
  );
}
