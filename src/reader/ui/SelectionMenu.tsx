import { useEffect, useRef, useState } from 'react';
import { BookA, Bookmark, Check, Copy, Pen, Picture, Trash } from '../../components/common/icons';
import { IconButton } from '../../components/common/IconButton';
import { displayColor, HIGHLIGHT_COLORS } from '../../lib/highlights';
import { getSavedWords, removeWord, saveWord } from '../../lib/storage';
import { wordId } from '../../lib/saved-words';
import { languageCode, lookUp, pageFor, wordFrom, type Definition } from '../logic/dictionary';
import type { Selected } from '../stage';
import { NoteForm } from './NoteForm';
import { useBeside } from './useBeside';

interface Props {
  selected: Selected;
  /** The book's title, kept with any word saved from it. */
  title: string;
  /** Out of the way while the highlight's ends are being dragged. */
  away: boolean;
  onColor: (color: string) => void;
  onNote: (note: string) => void;
  onRemove: () => void;
  onCard: () => void;
  onClose: () => void;
}

/** Leaves room for the handles at the ends of a highlight. */
const BESIDE_HANDLES = 26;

type Mode = 'actions' | 'note' | 'word';

/** What can be done with a few selected words, right beside them. On a phone it sits at the bottom, clear of the phone's own menu. */
export function SelectionMenu({ selected, title, away, onColor, onNote, onRemove, onCard, onClose }: Props) {
  const { text, box, highlight } = selected;
  const ref = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<Mode>('actions');
  const [copied, setCopied] = useState(false);
  const word = wordFrom(text);

  const style = useBeside(ref, box, mode, highlight ? BESIDE_HANDLES : undefined);

  return (
    <div
      ref={ref}
      className="rdr-menu"
      data-mode={mode}
      role="dialog"
      aria-label={highlight ? 'Highlight' : 'Selected text'}
      style={away ? { ...style, visibility: 'hidden' } : style}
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
      {mode === 'word' && word && <Meaning word={word} selected={selected} title={title} />}
    </div>
  );
}

function Meaning({ word, selected, title }: { word: string; selected: Selected; title: string }) {
  const language = languageCode(selected.language);
  const [kept, setKept] = useState(false);
  const [found, setFound] = useState<Definition | null>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const stop = new AbortController();
    lookUp(word, language, (url, init) => fetch(url, init), stop.signal).then(setFound, err => {
      if (stop.signal.aborted) return;
      console.warn('Look up failed:', err);
      setFailed(true);
    });
    return () => stop.abort();
  }, [word, language]);

  const id = found && wordId(found.word, language);
  useEffect(() => {
    if (id) void getSavedWords().then(words => setKept(words.some(w => w.id === id)));
  }, [id]);
  const keep = async () => {
    if (!found || !id) return;
    if (kept) {
      await removeWord(id);
      return setKept(false);
    }
    await saveWord({
      id, word: found.word, met: word === found.word ? undefined : word, language, sentence: selected.sentence, title, created_at: new Date().toISOString(),
      meaning: found.parts.map(p => p.meanings[0]).slice(0, 3).join('\n'),
    });
    setKept(true); // once it really is
  };

  return (
    <div className="rdr-word" aria-live="polite">
      <header>
        <h3>{found?.word ?? word}</h3>
        {found && <IconButton label={kept ? 'Remove from your words' : 'Save word'} icon={Bookmark} aria-pressed={kept} onClick={keep} />}
      </header>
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
        {found ? <a href={pageFor(found)} target="_blank" rel="noreferrer">More on Wiktionary</a> : 'From Wiktionary'}. Only this word is sent.
      </footer>
    </div>
  );
}
