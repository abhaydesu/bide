import { useEffect, useRef, useState } from 'react';
import { ArchiveRestore, FileJson, HardDriveDownload, Loader2 } from 'lucide-react';
import {
  BackupError,
  backupFileName,
  createFullBackup,
  createNotesExport,
  downloadBlob,
  restoreBackup,
} from '../../lib/backup';
import type { RestoreSummary } from '../../lib/backup';
import { plural } from '../../lib/books';
import { getLastBackupAt } from '../../lib/storage';
import { Dialog } from '../common/Dialog';

interface BackupDialogProps {
  onClose: () => void;
  /** Called after a restore changed the library, so the page can reload. */
  onRestored: () => void;
}

type Busy = 'full' | 'notes' | 'restore' | null;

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
        text: err instanceof BackupError ? err.message : 'Something went wrong. Your library was not changed.',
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

  const handleNotesExport = () => run('notes', async () => {
    downloadBlob(await createNotesExport(), backupFileName('notes'));
    setMessage({ tone: 'ok', text: 'Notes exported.' });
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

  const icon = (kind: Busy, Icon: typeof HardDriveDownload) =>
    busy === kind ? <Loader2 size={20} strokeWidth={1.75} className="animate-spin" /> : <Icon size={20} strokeWidth={1.75} />;

  return (
    <Dialog title="Back up and restore" onClose={onClose} locked={!!busy}>
      <p>
        Your library lives only in this browser. Save a copy now and then, so clearing site data or changing devices never
        costs you a book. {formatLastBackup(lastBackupAt)}
      </p>
      <div className="lib-options">
        <button type="button" onClick={handleFullBackup} disabled={!!busy}>
          {icon('full', HardDriveDownload)}
          <span><strong>Back up everything</strong>Books, notes, lists, progress and settings in one .zip</span>
        </button>
        <button type="button" onClick={handleNotesExport} disabled={!!busy}>
          {icon('notes', FileJson)}
          <span><strong>Save notes only</strong>Highlights, notes and progress in a small .json</span>
        </button>
        <button type="button" onClick={() => restoreInputRef.current?.click()} disabled={!!busy}>
          {icon('restore', ArchiveRestore)}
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
