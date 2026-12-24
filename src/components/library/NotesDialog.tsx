import { useRef, useState, type FormEvent } from 'react';
import { BookOpen, Folder, Loader, Share } from '../common/icons';
import { Dialog } from '../common/Dialog';
import { plural } from '../../lib/books';
import { importClippings, looksLikeClippings } from '../../lib/clippings';
import { runConnections } from '../../lib/connections';
import { canChooseFolders, chooseFolder } from '../../lib/local-folder';
import { notesFolder } from '../../lib/notes-folder';
import { readwise } from '../../lib/readwise';
import { ConnectionRow } from './ConnectionRow';
import { useConnection } from './useConnection';

/** Notes coming in from a Kindle, and going out to a folder or Readwise. */
export function NotesDialog({ onClose, onChange }: { onClose: () => void; onChange: () => void }) {
  const folder = useConnection(notesFolder);
  const sent = useConnection(readwise);
  const [busy, setBusy] = useState<'kindle' | 'readwise' | null>(null);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [asking, setAsking] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const run = async (kind: 'kindle' | 'readwise', task: () => Promise<void>) => {
    setBusy(kind);
    setMessage(null);
    try {
      await task();
    } catch (err) {
      console.error('Couldn’t connect notes:', err);
      setMessage({ tone: 'error', text: kind === 'readwise' ? (err as Error).message : 'Those highlights couldn’t be added. Your library is as it was.' });
    } finally {
      setBusy(null);
    }
  };

  const bringIn = (file: File) => run('kindle', async () => {
    const text = await file.text();
    if (!looksLikeClippings(text)) {
      setMessage({ tone: 'error', text: 'That isn’t a Kindle’s list of highlights. Look for “My Clippings.txt” in the Kindle’s “documents” folder.' });
      return;
    }
    const added = await importClippings(text);
    setMessage({ tone: 'ok', text: added.highlights ? `Added ${plural(added.highlights, 'highlight')} from ${plural(added.books, 'book')}.` : 'All of these are already here.' });
    if (added.highlights) {
      onChange();
      void runConnections();
    }
  });

  const keepFolder = async () => {
    const chosen = await chooseFolder('bide-notes');
    if (chosen) await notesFolder.connect(chosen);
  };

  const connect = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const token = String(new FormData(e.currentTarget).get('token') ?? '').trim();
    if (token) void run('readwise', async () => {
      await readwise.connect(token);
      setAsking(false);
    });
  };

  return (
    <Dialog title="Notes in other apps" onClose={onClose} locked={busy === 'kindle'}>
      <div className="lib-options">
        <button type="button" disabled={!!busy} onClick={() => input.current?.click()}>
          {busy === 'kindle' ? <Loader size={20} className="animate-spin" /> : <BookOpen size={20} />}
          <span><strong>Bring in Kindle highlights</strong>Connect the Kindle with a cable, then choose “My Clippings.txt” from its “documents” folder.</span>
        </button>

        {folder.status !== 'off' ? (
          <ConnectionRow
            icon={Folder}
            title={`Kept in “${folder.folder}”`}
            state={folder}
            detail={'leftAlone' in folder && folder.leftAlone ? `${plural(folder.leftAlone, 'file')} left alone, because the part bide wrote was edited.` : undefined}
            fix={{ label: 'Choose folder', run: keepFolder }}
            onWake={() => notesFolder.wake()}
            onRun={() => notesFolder.run()}
            stop="Stop"
            onStop={() => notesFolder.disconnect()}
          />
        ) : canChooseFolders() && (
          <button type="button" onClick={keepFolder}>
            <Folder size={20} />
            <span><strong>Keep them in a folder</strong>One Markdown file for each book, for Obsidian and the like. What you add to the files yourself stays.</span>
          </button>
        )}

        {sent.status !== 'off' ? (
          <ConnectionRow
            icon={Share}
            title="Sent to Readwise"
            state={sent}
            fix={{ label: 'Try again', run: () => void readwise.run() }}
            onRun={() => readwise.run()}
            stop="Stop"
            onStop={() => readwise.disconnect()}
          />
        ) : asking ? (
          <form className="lib-sync" onSubmit={connect}>
            <Share size={20} />
            <div>
              <strong>Send them to Readwise</strong>
              <p>Copy your token from <a href="https://readwise.io/access_token" target="_blank" rel="noreferrer">readwise.io/access_token</a>. It stays in this browser.</p>
              <label className="lib-field">Token<input name="token" type="password" autoComplete="off" spellCheck={false} autoFocus required /></label>
              <div>
                <button type="submit" className="l-btn-quiet" disabled={!!busy}>{busy === 'readwise' ? 'Connecting…' : 'Connect'}</button>
                <button type="button" className="l-btn-quiet" disabled={!!busy} onClick={() => setAsking(false)}>Cancel</button>
              </div>
            </div>
          </form>
        ) : (
          <button type="button" onClick={() => setAsking(true)}>
            <Share size={20} />
            <span><strong>Send them to Readwise</strong>Every highlight and note goes to your account there, now and as you make them.</span>
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept=".txt,text/plain"
        aria-label="My Clippings.txt"
        className="hidden"
        onChange={e => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) void bringIn(file);
        }}
      />
      <p role="status" className={message?.tone === 'error' ? 'lib-error' : 'lib-ok'}>{message?.text}</p>
    </Dialog>
  );
}
