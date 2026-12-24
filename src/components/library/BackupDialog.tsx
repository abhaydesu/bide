import { useEffect, useRef, useState } from 'react';
import { Archive, Drive, Loader } from '../common/icons';
import {
  BackupError,
  backupFileName,
  createFullBackup,
  downloadBlob,
  restoreBackup,
} from '../../lib/backup';
import type { RestoreSummary } from '../../lib/backup';
import { plural } from '../../lib/books';
import { folderSync } from '../../lib/folder';
import { isFull } from '../../lib/room';
import { getLastBackupAt } from '../../lib/storage';
import { Dialog } from '../common/Dialog';
import { FolderSyncOption } from './FolderSyncOption';
import { useConnection } from './useConnection';

interface BackupDialogProps {
  onClose: () => void;
  /** Called after a restore changed the library, so the page can reload. */
  onRestored: () => void;
}

type Busy = 'full' | 'restore' | null;

function formatLastBackup(ts: number | null): string {
  if (!ts) return 'You haven’t made a backup yet.';
  const days = Math.floor((Date.now() - ts) / (24 * 60 * 60 * 1000));
  if (days === 0) return 'Your last backup was today.';
  if (days === 1) return 'Your last backup was yesterday.';
  return `Your last backup was ${days} days ago.`;
}

function describeRestore(s: RestoreSummary): string {
  const parts: string[] = [];
  if (s.booksAdded) parts.push(`${plural(s.booksAdded, 'book')} added`);
  if (s.booksUpdated) parts.push(`${plural(s.booksUpdated, 'book')} updated`);
  if (s.highlightsAdded) parts.push(`${plural(s.highlightsAdded, 'highlight')} restored`);
  let text = parts.length ? `${parts.join(', ')}.` : 'Everything in this backup is already in your library.';
  if (s.booksSkipped) {
    text += ` ${plural(s.booksSkipped, 'book')} from the backup aren't in this library yet. Add them, then restore again to bring back their notes.`;
  }
  return text;
}

export function BackupDialog({ onClose, onRestored }: BackupDialogProps) {
  const synced = useConnection(folderSync).status !== 'off';
  const [busy, setBusy] = useState<Busy>(null);
  const [lastBackupAt, setLastBackupAt] = useState<number | null>(null);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const restoreInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    getLastBackupAt().then(setLastBackupAt).catch(() => setLastBackupAt(null));
  }, []);

  const run = async (kind: Exclude<Busy, null>, task: () => Promise<void>) => {
    setBusy(kind);
    setMessage(null);
    try {
      await task();
    } catch (err) {
      console.error(`Backup ${kind} failed:`, err);
      setMessage({
        tone: 'error',
        text: err instanceof BackupError ? err.message : isFull(err) ? 'Your browser ran out of room. What fitted is in your library. Delete a few books, then restore again for the rest.' : 'Something went wrong. Your library was not changed.',
      });
    } finally {
      setBusy(null);
    }
  };

  const handleFullBackup = () => run('full', async () => {
    downloadBlob(await createFullBackup(), backupFileName('full'));
    setLastBackupAt(await getLastBackupAt());
    setMessage({ tone: 'ok', text: 'Backup downloaded. Keep it somewhere safe, like a cloud drive.' });
  });

  const handleRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow picking the same file again
    if (!file) return;
    run('restore', async () => {
      const summary = await restoreBackup(file);
      setMessage({ tone: 'ok', text: describeRestore(summary) });
      onRestored();
    });
  };

  const icon = (kind: Busy, Icon: typeof Drive) =>
    busy === kind ? <Loader size={20} className="animate-spin" /> : <Icon size={20} />;

  return (
    <Dialog title="Backup and sync" onClose={onClose} locked={!!busy}>
      <p>
        {synced
          ? 'Your library lives in this browser and in the place below, so your other devices can have it too.'
          : `Your library lives in this browser and nowhere else. Keep a copy, so clearing its data or changing computers never costs you a book. ${formatLastBackup(lastBackupAt)}`}
      </p>
      <div className="lib-options">
        <FolderSyncOption />
        <button type="button" onClick={handleFullBackup} disabled={!!busy}>
          {icon('full', Drive)}
          <span><strong>Back up everything</strong>Books, notes, lists, places and settings in one file</span>
        </button>
        <button type="button" onClick={() => restoreInputRef.current?.click()} disabled={!!busy}>
          {icon('restore', Archive)}
          <span><strong>Restore a backup</strong>Adds to your library without deleting anything</span>
        </button>
      </div>
      <input
        ref={restoreInputRef}
        type="file"
        accept=".zip,.json,application/zip,application/json"
        onChange={handleRestoreFile}
        className="hidden"
      />
      <p role="status" className={message?.tone === 'error' ? 'lib-error' : 'lib-ok'}>{message?.text}</p>
    </Dialog>
  );
}
