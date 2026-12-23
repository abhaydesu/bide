import { useState } from 'react';
import './notes.css';

interface Props {
  note?: string;
  onSave: (note: string) => void;
  onCancel: () => void;
}

export function NoteForm({ note = '', onSave, onCancel }: Props) {
  const [text, setText] = useState(note);
  return (
    <form
      className="rdr-note-form"
      onSubmit={e => {
        e.preventDefault();
        onSave(text.trim());
      }}
      onKeyDown={e => {
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
          e.preventDefault();
          onSave(text.trim());
        }
        if (e.key === 'Escape') {
          e.stopPropagation();
          onCancel();
        }
      }}
    >
      <textarea aria-label="Note" placeholder="What did it make you think of?" rows={3} value={text} onChange={e => setText(e.target.value)} autoFocus />
      <div>
        <button type="button" className="l-btn-quiet" onClick={onCancel}>Cancel</button>
        <button type="submit" className="l-btn">Save note</button>
      </div>
    </form>
  );
}
