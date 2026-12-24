import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Pen, Picture, Trash } from '../../components/common/icons';
import { IconButton } from '../../components/common/IconButton';
import { displayColor } from '../../lib/highlights';
import type { Highlight } from '../../lib/storage';
import { NoteForm } from './NoteForm';
import './notes.css';

interface Props {
  highlight: Highlight;
  /** Where the words themselves lead: somewhere in this book, or to an address. Nowhere, if the book isn't here. */
  onGo?: () => void;
  href?: string;
  onNote: (note: string) => void;
  onCard: () => void;
  onRemove: () => void;
}

/** A highlighted line, the note on it, and what can be done with them. */
export function NoteItem({ highlight, onGo, href, onNote, onCard, onRemove }: Props) {
  const [editing, setEditing] = useState(false);
  const { text, color, note } = highlight;
  const words = <span style={{ ['--mark' as string]: displayColor(color) }}>{text}</span>;

  return (
    <>
      {href ? <Link to={href} className="rdr-quote">{words}</Link> : onGo ? <button type="button" className="rdr-quote" onClick={onGo}>{words}</button> : <p className="rdr-quote">{words}</p>}
      {editing ? (
        <NoteForm note={note} onSave={next => { onNote(next); setEditing(false); }} onCancel={() => setEditing(false)} />
      ) : (
        <>
          {note && <p className="rdr-note">{note}</p>}
          <div className="rdr-notes-actions">
            <IconButton label={note ? 'Edit note' : 'Add note'} icon={Pen} size={17} onClick={() => setEditing(true)} />
            <IconButton label="Quote card" icon={Picture} size={17} onClick={onCard} />
            <IconButton label="Remove" icon={Trash} size={17} onClick={onRemove} />
          </div>
        </>
      )}
    </>
  );
}
