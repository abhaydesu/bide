import { useEffect, useRef, useState } from 'react';
import { ArchiveRestore, FileJson, HardDriveDownload, Loader2, X } from 'lucide-react';
import {
  BackupError,
  backupFileName,
  createFullBackup,
  createNotesExport,
  downloadBlob,
  restoreBackup,
} from '../../lib/backup';
import type { RestoreSummary } from '../../lib/backup';
import { getLastBackupAt } from '../../lib/storage';

interface BackupDialogProps {
  isOpen: boolean;
  onClose: () => void;
  /** Called after a restore changed the library, so the page can reload. */
  onRestored: () => void;
}

type Busy = 'full' | 'notes' | 'restore' | null;

function formatLastBackup(ts: number | null): string {
  if (!ts) return 'Never backed up';
  const days = Math.floor((Date.now() - ts) / (24 * 60 * 60 * 1000));
  if (days === 0) return 'Last backup: today';
  if (days === 1) return 'Last backup: yesterday';
  return `Last backup: ${days} days ago`;
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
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

export function BackupDialog({ isOpen, onClose, onRestored }: BackupDialogProps) {
  const [busy, setBusy] = useState<Busy>(null);
  const [lastBackupAt, setLastBackupAt] = useState<number | null>(null);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const restoreInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setMessage(null);
    getLastBackupAt().then(setLastBackupAt).catch(() => setLastBackupAt(null));
  }, [isOpen]);

  if (!isOpen) return null;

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

  const optionClass =
    'w-full flex items-start gap-3 text-left p-3.5 rounded-xl border border-ink-border/60 hover:border-ink-border hover:bg-ink-surface transition-colors disabled:opacity-50 disabled:pointer-events-none';

  const icon = (kind: Busy, Icon: typeof HardDriveDownload) =>
    busy === kind
      ? <Loader2 size={18} className="mt-0.5 shrink-0 animate-spin text-ink-text-muted" />
      : <Icon size={18} className="mt-0.5 shrink-0 text-ink-text-muted" />;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm transition-opacity"
        onClick={busy ? undefined : onClose}
      />

      <div
        className="relative bg-ink-bg border border-ink-border rounded-2xl p-6 shadow-2xl max-w-md w-full animate-in fade-in zoom-in-95 duration-200"
        role="dialog"
        aria-modal="true"
        aria-labelledby="backup-dialog-title"
      >
        <button
          onClick={onClose}
          disabled={!!busy}
          aria-label="Close"
          className="absolute top-4 right-4 text-ink-text-muted hover:text-ink-text transition-colors disabled:opacity-40"
        >
          <X size={18} />
        </button>

        <div className="mb-5 mt-2">
          <h2 id="backup-dialog-title" className="text-xl font-serif font-medium text-ink-text mb-2">
            Backup &amp; restore
          </h2>
          <p className="text-sm text-ink-text-muted leading-relaxed">
            Your library lives only in this browser. Download a backup now and then, so clearing site data or switching
            devices never costs you a highlight.
          </p>
          <p className="text-xs text-ink-text-muted mt-2">{formatLastBackup(lastBackupAt)}</p>
        </div>

        <div className="flex flex-col gap-2.5">
          <button className={optionClass} onClick={handleFullBackup} disabled={!!busy}>
            {icon('full', HardDriveDownload)}
            <span>
              <span className="block text-sm font-medium text-ink-text">Download full backup</span>
              <span className="block text-xs text-ink-text-muted mt-0.5">
                Books, highlights, notes, progress, lists and settings (.zip)
              </span>
            </span>
          </button>

          <button className={optionClass} onClick={handleNotesExport} disabled={!!busy}>
            {icon('notes', FileJson)}
            <span>
              <span className="block text-sm font-medium text-ink-text">Export notes only</span>
              <span className="block text-xs text-ink-text-muted mt-0.5">
                Highlights, notes and progress without the book files (.json)
              </span>
            </span>
          </button>

          <button className={optionClass} onClick={() => restoreInputRef.current?.click()} disabled={!!busy}>
            {icon('restore', ArchiveRestore)}
            <span>
              <span className="block text-sm font-medium text-ink-text">Restore from backup</span>
              <span className="block text-xs text-ink-text-muted mt-0.5">
                Merges into your library. Nothing here is deleted or overwritten.
              </span>
            </span>
          </button>
          <input
            ref={restoreInputRef}
            type="file"
            accept=".zip,.json,application/zip,application/json"
            onChange={handleRestoreFile}
            className="hidden"
          />
        </div>

        {message && (
          <p
            role="status"
            className={`mt-4 text-sm leading-relaxed ${message.tone === 'error' ? 'text-red-500' : 'text-ink-text-muted'}`}
          >
            {message.text}
          </p>
        )}
      </div>
    </div>
  );
}
