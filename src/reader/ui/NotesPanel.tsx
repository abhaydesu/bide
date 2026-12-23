import { useMemo, useState } from 'react';
import { Check, Copy, FileDown } from '../../components/common/icons';
import { IconButton } from '../../components/common/IconButton';
import { downloadBlob } from '../../lib/backup';
import { plural } from '../../lib/books';
import { fileNameFor, inReadingOrder, toMarkdown, type NamedBook } from '../../lib/highlights';
import type { Highlight } from '../../lib/storage';
import { NoteItem } from './NoteItem';
import { Panel } from './Panel';

interface Props {
  book: NamedBook;
  highlights: Highlight[];
  onGo: (highlight: Highlight) => void;
  onNote: (highlight: Highlight, note: string) => void;
  onCard: (highlight: Highlight) => void;
  onRemove: (highlight: Highlight) => void;
  onClose: () => void;
}

export function NotesPanel({ book, highlights, onGo, onNote, onCard, onRemove, onClose }: Props) {
  const [copied, setCopied] = useState(false);
  const ordered = useMemo(() => inReadingOrder(highlights), [highlights]);
  const markdown = () => toMarkdown(book, highlights);

  const actions = highlights.length > 0 && (
    <>
      <IconButton label="Save as Markdown" icon={FileDown} className="l-icon-btn" onClick={() => downloadBlob(new Blob([markdown()], { type: 'text/markdown' }), `${fileNameFor(book.title)}.md`)} />
      <IconButton
        label={copied ? 'Copied' : 'Copy all'}
        icon={copied ? Check : Copy}
        className="l-icon-btn"
        onClick={async () => {
          await navigator.clipboard.writeText(markdown());
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        }}
      />
    </>
  );

  return (
    <Panel title="Notes" onClose={onClose} actions={actions}>
      {!highlights.length && <p className="rdr-empty">Select a few words on the page to highlight them. They’ll be kept here, with any notes you add.</p>}
      {highlights.length > 0 && <p className="rdr-notes-count">{plural(highlights.length, 'highlight')}</p>}
      <ul className="rdr-notes">
        {ordered.map((h, i) => (
          <li key={h.id}>
            {h.chapter && h.chapter !== ordered[i - 1]?.chapter && <h3>{h.chapter}</h3>}
            <NoteItem highlight={h} onGo={() => onGo(h)} onNote={note => onNote(h, note)} onCard={() => onCard(h)} onRemove={() => onRemove(h)} />
          </li>
        ))}
      </ul>
    </Panel>
  );
}
