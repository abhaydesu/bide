import { useEffect, useState } from 'react';
import { ArrowLeft, ListPlus, Plus, Trash } from '../common/icons';
import { IconButton } from '../common/IconButton';
import { describeBook, plural, STATUSES } from '../../lib/books';
import type { BookMetadata, CustomList } from '../../lib/storage';
import { createCustomList, deleteCustomList, getCustomLists, updateCustomListBooks } from '../../lib/storage';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { Dialog } from '../common/Dialog';
import { BookGrid } from './BookCard';
import type { BookActions } from './BookMenu';
import { Cover } from './Cover';
import { ListCard } from './ListCard';

const TINTS = ['straw', 'sky', 'rose', 'sage'];

export function ReadingLists({ books, actions }: { books: BookMetadata[]; actions: BookActions }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [custom, setCustom] = useState<CustomList[]>([]);
  const [dialog, setDialog] = useState<'create' | 'choose' | 'delete' | null>(null);

  useEffect(() => {
    getCustomLists().then(setCustom);
  }, []);

  const lists = [
    ...STATUSES.map(s => ({ id: s.value as string, name: s.label, custom: false, books: books.filter(b => (b.status ?? 'want-to-read') === s.value) })),
    ...custom.map(l => ({ id: l.id, name: l.name, custom: true, books: books.filter(b => l.bookIds.includes(b.id)) })),
  ];
  const open = lists.find(l => l.id === openId);

  if (open) {
    return (
      <section className="lib-section">
        <button type="button" className="lib-link lib-back" onClick={() => setOpenId(null)}><ArrowLeft size={18} />All lists</button>
        <header className="lib-head">
          <div>
            <h1>{open.name}</h1>
            <p>{plural(open.books.length, 'book')}</p>
          </div>
          {open.custom && (
            <div className="lib-head-actions">
              <button type="button" className="l-btn-quiet" onClick={() => setDialog('choose')}><ListPlus size={18} />Choose books</button>
              <IconButton label="Delete list" icon={Trash} className="l-btn-quiet" onClick={() => setDialog('delete')} />
            </div>
          )}
        </header>
        <h2 className="l-sr">Books on this list</h2>
        {open.books.length > 0 ? (
          <BookGrid books={open.books} actions={actions} />
        ) : (
          <p className="lib-none">{open.custom ? 'Nothing on this list yet. Choose some books to add.' : 'Nothing here yet. Use the menu beside any book to move it here.'}</p>
        )}
        {dialog === 'choose' && (
          <ChooseBooksDialog
            name={open.name}
            books={books}
            chosen={open.books.map(b => b.id)}
            onCancel={() => setDialog(null)}
            onSave={async ids => {
              await updateCustomListBooks(open.id, ids);
              setCustom(c => c.map(l => (l.id === open.id ? { ...l, bookIds: ids } : l)));
              setDialog(null);
            }}
          />
        )}
        {dialog === 'delete' && (
          <ConfirmDialog
            title={`Delete “${open.name}”?`}
            message="Only the list goes. The books on it stay in your library."
            confirmLabel="Delete list"
            onCancel={() => setDialog(null)}
            onConfirm={async () => {
              await deleteCustomList(open.id);
              setCustom(c => c.filter(l => l.id !== open.id));
              setDialog(null);
              setOpenId(null);
            }}
          />
        )}
      </section>
    );
  }

  return (
    <section className="lib-section">
      <header className="lib-head"><h1>Lists</h1></header>
      <div className="lib-lists">
        {lists.map((l, i) => <ListCard key={l.id} title={l.name} books={l.books} tint={TINTS[i % TINTS.length]} onClick={() => setOpenId(l.id)} />)}
        <button type="button" className="lib-list lib-list-new" onClick={() => setDialog('create')}>
          <Plus size={24} />
          <strong>New list</strong>
        </button>
      </div>
      {dialog === 'create' && (
        <CreateListDialog
          onCancel={() => setDialog(null)}
          onCreate={async name => {
            const list = await createCustomList(name);
            setCustom(c => [...c, list]);
            setDialog(null);
            setOpenId(list.id);
          }}
        />
      )}
    </section>
  );
}

function CreateListDialog({ onCreate, onCancel }: { onCreate: (name: string) => void; onCancel: () => void }) {
  const [name, setName] = useState('');
  return (
    <Dialog title="New list" onClose={onCancel}>
      <form
        onSubmit={e => {
          e.preventDefault();
          if (name.trim()) onCreate(name.trim());
        }}
      >
        <label className="lib-field">Name<input value={name} onChange={e => setName(e.target.value)} placeholder="Summer reading" autoFocus /></label>
        <div className="lib-dialog-actions">
          <button type="button" className="l-btn-quiet" onClick={onCancel}>Cancel</button>
          <button type="submit" className="l-btn" disabled={!name.trim()}>Create</button>
        </div>
      </form>
    </Dialog>
  );
}

interface ChooseBooksProps {
  name: string;
  books: BookMetadata[];
  chosen: string[];
  onSave: (ids: string[]) => void;
  onCancel: () => void;
}

function ChooseBooksDialog({ name, books, chosen, onSave, onCancel }: ChooseBooksProps) {
  const [ids, setIds] = useState(chosen);
  return (
    <Dialog title={`Books in “${name}”`} onClose={onCancel}>
      <ul className="lib-choose">
        {books.map(b => {
          const { title, author } = describeBook(b);
          return (
            <li key={b.id}>
              <label>
                <Cover book={b} />
                <span><strong>{title}</strong>{author}</span>
                <input type="checkbox" checked={ids.includes(b.id)} onChange={() => setIds(p => (p.includes(b.id) ? p.filter(x => x !== b.id) : [...p, b.id]))} />
              </label>
            </li>
          );
        })}
      </ul>
      <div className="lib-dialog-actions">
        <button type="button" className="l-btn-quiet" onClick={onCancel}>Cancel</button>
        <button type="button" className="l-btn" onClick={() => onSave(ids)}>Save</button>
      </div>
    </Dialog>
  );
}
