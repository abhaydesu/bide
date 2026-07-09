import { Tooltip } from '../common/Tooltip';
import { useState, useEffect } from 'react';
import type { BookMetadata, BookStatus, CustomList } from '../../lib/storage';
import { getCustomLists, createCustomList, deleteCustomList, updateCustomListBooks } from '../../lib/storage';
import { ListCard } from './ListCard';
import { BookCard } from './BookCard';
import { ChevronLeft, X, Settings2, Trash2 } from 'lucide-react';

interface ReadingListsProps {
  books: BookMetadata[];
  onDelete: (e: React.MouseEvent, id: string) => void;
  onRename: (e: React.MouseEvent, id: string, name: string) => void;
  onStatusChange: (e: React.MouseEvent, id: string, status: BookStatus) => void;
}

export function ReadingLists({ books, onDelete, onRename, onStatusChange }: ReadingListsProps) {
  const [activeList, setActiveList] = useState<BookStatus | string | null>(null);
  const [customLists, setCustomLists] = useState<CustomList[]>([]);
  const [isCreatingList, setIsCreatingList] = useState(false);
  const [isManagingBooks, setIsManagingBooks] = useState(false);

  useEffect(() => {
    getCustomLists().then(setCustomLists);
  }, []);

  const handleCreateList = async (name: string) => {
    const newList = await createCustomList(name);
    setCustomLists(prev => [...prev, newList]);
    setIsCreatingList(false);
  };

  const handleManageConfirm = async (selectedIds: string[]) => {
    if (activeList) {
      await updateCustomListBooks(activeList, selectedIds);
      setCustomLists(prev => prev.map(l => l.id === activeList ? { ...l, bookIds: selectedIds } : l));
      setIsManagingBooks(false);
    }
  };

  const handleDeleteCustomList = async () => {
    if (activeList) {
      const currentList = customLists.find(l => l.id === activeList);
      if (currentList && window.confirm(`Are you sure you want to delete the list "${currentList.name}"?`)) {
        await deleteCustomList(activeList);
        setCustomLists(prev => prev.filter(l => l.id !== activeList));
        setActiveList(null);
      }
    }
  };

  const isCustomList = activeList ? !['want-to-read', 'reading', 'finished', 'abandoned'].includes(activeList) : false;
  let listBooks: BookMetadata[] = [];
  let listTitle = '';

  if (activeList) {
    if (isCustomList) {
      const currentList = customLists.find(l => l.id === activeList);
      if (currentList) {
        listBooks = books.filter(b => currentList.bookIds.includes(b.id));
        listTitle = currentList.name;
      }
    } else {
      listBooks = books.filter(b => b.status === activeList);
      const listTitles: Record<BookStatus, string> = {
        'want-to-read': 'Want to Read',
        'reading': 'Currently Reading',
        'finished': 'Finished',
        'abandoned': 'Did Not Finish'
      };
      listTitle = listTitles[activeList as BookStatus] || '';
    }
  }

  if (activeList) {
    return (
      <div className="animate-fade-in mt-6">
        <Tooltip text="Back to lists">
          <button 
            onClick={() => setActiveList(null)}
            className="btn-press flex items-center justify-center text-ink-text-muted hover:text-ink-text mb-8 p-2 rounded-full hover:bg-ink-surface border border-transparent hover:border-ink-border/50 transition-all w-fit"
          >
            <ChevronLeft size={24} />
          </button>
        </Tooltip>
        
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <h2 className="editorial-title text-3xl font-medium drop-shadow-md">{listTitle}</h2>
          {isCustomList && (
            <div className="flex items-center gap-3">
              <Tooltip text="Manage books">
                <button
                  onClick={() => setIsManagingBooks(true)}
                  className="btn-press p-2 bg-ink-surface hover:bg-ink-surface/80 border border-ink-border rounded-lg text-ink-text transition-all shadow-sm"
                >
                  <Settings2 size={18} />
                </button>
              </Tooltip>
              <Tooltip text="Delete list">
<button
                onClick={handleDeleteCustomList}
                className="btn-press p-2 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-500 rounded-lg transition-all shadow-sm"
              >
                <Trash2 size={18} />
              </button>
</Tooltip>
            </div>
          )}
        </div>
        
        {listBooks.length === 0 ? (
          <div className="text-ink-text-muted text-center py-16 bg-ink-surface/80 backdrop-blur-xl rounded-3xl border border-ink-border/30">
            No books in this list.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-6 md:gap-8">
            {listBooks.map(book => (
              <BookCard 
                key={book.id} 
                book={book} 
                onDelete={onDelete} 
                onRename={onRename}
                onStatusChange={onStatusChange}
              />
            ))}
          </div>
        )}

        {isManagingBooks && activeList && (
          <ManageBooksDialog
            isOpen={isManagingBooks}
            books={books}
            selectedBookIds={customLists.find(l => l.id === activeList)?.bookIds || []}
            onConfirm={handleManageConfirm}
            onCancel={() => setIsManagingBooks(false)}
          />
        )}
      </div>
    );
  }

  const reading = books.filter(b => b.status === 'reading');
  const wantToRead = books.filter(b => b.status === 'want-to-read');
  const finished = books.filter(b => b.status === 'finished');
  const abandoned = books.filter(b => b.status === 'abandoned');

  return (
    <div className="flex flex-col gap-12 animate-fade-in mt-6">
      <section>
        <h3 className="editorial-title text-2xl font-medium mb-6">Reading status lists</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <ListCard title="Want to Read" books={wantToRead} onClick={() => setActiveList('want-to-read')} />
          <ListCard title="Currently Reading" books={reading} onClick={() => setActiveList('reading')} />
          <ListCard title="Finished" books={finished} onClick={() => setActiveList('finished')} />
          <ListCard title="Did Not Finish" books={abandoned} onClick={() => setActiveList('abandoned')} />
        </div>
      </section>
      
      <section>
        <h3 className="editorial-title text-2xl font-medium mb-6">Custom lists</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {customLists.map(list => {
            const listBooks = books.filter(b => list.bookIds.includes(b.id));
            return (
              <ListCard 
                key={list.id}
                title={list.name}
                books={listBooks}
                onClick={() => setActiveList(list.id)}
              />
            );
          })}
          
          <button 
            onClick={() => setIsCreatingList(true)}
            className="flex items-center gap-5 p-4 rounded-3xl bg-ink-surface/80 hover:bg-ink-surface border border-ink-border/30 hover:border-ink-border/60 transition-all w-full text-left text-ink-text-muted hover:text-ink-text backdrop-blur-xl"
          >
            <div className="w-24 h-24 shrink-0 bg-ink-surface/50 rounded-2xl flex items-center justify-center border border-ink-border/50">
              <span className="text-3xl font-light text-ink-text">+</span>
            </div>
            <h4 className="editorial-title text-xl font-medium text-ink-text">New list</h4>
          </button>
        </div>
      </section>

      {isCreatingList && (
        <CreateListDialog
          isOpen={isCreatingList}
          onConfirm={handleCreateList}
          onCancel={() => setIsCreatingList(false)}
        />
      )}
    </div>
  );
}

function CreateListDialog({ isOpen, onConfirm, onCancel }: { isOpen: boolean, onConfirm: (name: string) => void, onCancel: () => void }) {
  const [name, setName] = useState('');

  useEffect(() => {
    if (isOpen) setName('');
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim()) {
      onConfirm(name.trim());
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-transparent" onClick={onCancel} />
      <form onSubmit={handleSubmit} className="relative bg-ink-bg border border-ink-border rounded-2xl p-6 shadow-2xl max-w-sm w-full animate-in fade-in zoom-in-95 duration-200">
        <button type="button" onClick={onCancel} className="absolute top-4 right-4 text-ink-text-muted hover:text-ink-text">
          <X size={18} />
        </button>
        
        <div className="mb-6 mt-2">
          <h2 className="text-xl font-serif font-medium text-ink-text mb-2">Create New List</h2>
          <p className="text-xs text-ink-text-muted mb-4">Enter a name for your custom reading list.</p>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full bg-ink-surface border border-ink-border rounded-lg px-3 py-2 text-sm text-ink-text focus:outline-none focus:border-ink-accent transition-colors"
            placeholder="List name"
            autoFocus
          />
        </div>
        
        <div className="flex items-center justify-end gap-3">
          <button type="button" onClick={onCancel} className="px-4 py-2 text-sm font-medium text-ink-text-muted hover:text-ink-text">
            Cancel
          </button>
          <button type="submit" disabled={!name.trim()} className="px-4 py-2 text-sm font-medium bg-ink-text text-ink-bg hover:bg-ink-text/90 rounded-lg transition-colors disabled:opacity-50">
            Create
          </button>
        </div>
      </form>
    </div>
  );
}

interface ManageBooksDialogProps {
  isOpen: boolean;
  books: BookMetadata[];
  selectedBookIds: string[];
  onConfirm: (selectedIds: string[]) => void;
  onCancel: () => void;
}

function ManageBooksDialog({ isOpen, books, selectedBookIds, onConfirm, onCancel }: ManageBooksDialogProps) {
  const [selected, setSelected] = useState<string[]>(selectedBookIds);

  useEffect(() => {
    setSelected(selectedBookIds);
  }, [selectedBookIds, isOpen]);

  if (!isOpen) return null;

  const toggleBook = (id: string) => {
    setSelected(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-transparent" onClick={onCancel} />
      
      {/* Dialog */}
      <div className="relative bg-ink-bg border border-ink-border rounded-2xl p-6 shadow-2xl max-w-md w-full animate-in fade-in zoom-in-95 duration-200 flex flex-col max-h-[80vh]">
        <button onClick={onCancel} className="absolute top-4 right-4 text-ink-text-muted hover:text-ink-text">
          <X size={18} />
        </button>
        
        <h2 className="text-xl font-serif font-medium text-ink-text mb-2">Manage books in list</h2>
        <p className="text-xs text-ink-text-muted mb-4">Select which books belong to this list.</p>
        
        <div className="flex-1 overflow-y-auto pr-1 flex flex-col gap-2 my-2 no-scrollbar">
          {books.length === 0 ? (
            <div className="text-ink-text-muted text-center py-8">No books in library.</div>
          ) : (
            books.map(book => (
              <label 
                key={book.id} 
                className="flex items-center justify-between p-3 rounded-xl bg-ink-surface/50 border border-ink-border/50 hover:bg-ink-surface cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-3">
                  {book.coverImage ? (
                    <img src={book.coverImage} alt="" className="w-8 h-12 object-cover rounded shadow-sm" />
                  ) : (
                    <div className="w-8 h-12 bg-ink-bg flex items-center justify-center rounded border border-ink-border/30 text-ink-text-muted text-[8px] font-bold uppercase">
                      {book.type}
                    </div>
                  )}
                  <span className="text-sm font-medium text-ink-text line-clamp-1">{book.name.replace(/\.[^/.]+$/, "")}</span>
                </div>
                <input 
                  type="checkbox" 
                  checked={selected.includes(book.id)} 
                  onChange={() => toggleBook(book.id)}
                  className="w-4 h-4 rounded border-ink-border text-ink-accent focus:ring-ink-accent accent-ink-accent"
                />
              </label>
            ))
          )}
        </div>
        
        <div className="flex items-center justify-end gap-3 mt-4 pt-4 border-t border-ink-border/30">
          <button onClick={onCancel} className="px-4 py-2 text-sm font-medium text-ink-text-muted hover:text-ink-text">
            Cancel
          </button>
          <button onClick={() => onConfirm(selected)} className="px-4 py-2 text-sm font-medium bg-ink-text text-ink-bg hover:bg-ink-text/90 rounded-lg">
            Save changes
          </button>
        </div>
      </div>
    </div>
  );
}
