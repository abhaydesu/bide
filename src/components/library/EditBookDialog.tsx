import { useState } from 'react';
import { describeBook } from '../../lib/books';
import type { BookMetadata } from '../../lib/storage';
import { Dialog } from '../common/Dialog';

interface Props {
  book: BookMetadata;
  onSave: (title: string, author: string) => void;
  onCancel: () => void;
}

export function EditBookDialog({ book, onSave, onCancel }: Props) {
  const now = describeBook(book);
  const [title, setTitle] = useState(now.title);
  const [author, setAuthor] = useState(now.author ?? '');

  return (
    <Dialog title="Title and author" onClose={onCancel}>
      <form
        onSubmit={e => {
          e.preventDefault();
          if (title.trim()) onSave(title, author);
        }}
      >
        <label className="lib-field">Title<input value={title} onChange={e => setTitle(e.target.value)} autoFocus /></label>
        <label className="lib-field">Author<input value={author} onChange={e => setAuthor(e.target.value)} /></label>
        <div className="lib-dialog-actions">
          <button type="button" className="l-btn-quiet" onClick={onCancel}>Cancel</button>
          <button type="submit" className="l-btn" disabled={!title.trim()}>Save</button>
        </div>
      </form>
    </Dialog>
  );
}
