import { useEffect, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import type { BookMetadata } from '../../lib/storage';
import { getBackupSnoozedUntil, getLastBackupAt, snoozeBackupReminder } from '../../lib/storage';

const DAY = 24 * 60 * 60 * 1000;
const REMIND_AFTER_DAYS = 30;
const GRACE_DAYS = 3; // don't nag someone who just added their first book
const SNOOZE_DAYS = 14;

interface BackupReminderProps {
  books: BookMetadata[];
  /** Bump to re-check, e.g. after the backup dialog closes. */
  refreshKey: number;
  onBackup: () => void;
}

export function BackupReminder({ books, refreshKey, onBackup }: BackupReminderProps) {
  const [text, setText] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (books.length === 0) return setText(null);
      const [lastBackup, snoozedUntil] = await Promise.all([getLastBackupAt(), getBackupSnoozedUntil()]);
      const now = Date.now();
      const oldestBook = Math.min(...books.map(b => b.addedAt));

      let next: string | null = null;
      if (snoozedUntil && snoozedUntil > now) {
        next = null;
      } else if (!lastBackup) {
        if (now - oldestBook > GRACE_DAYS * DAY) next = "You haven't backed up your library yet.";
      } else if (now - lastBackup > REMIND_AFTER_DAYS * DAY) {
        next = `Your last backup was ${Math.floor((now - lastBackup) / DAY)} days ago.`;
      }
      if (!cancelled) setText(next);
    })().catch(() => {});
    return () => { cancelled = true; };
  }, [books, refreshKey]);

  if (!text) return null;

  const dismiss = () => {
    setText(null);
    snoozeBackupReminder(SNOOZE_DAYS).catch(() => {});
  };

  return (
    <div className="mb-6 flex items-center gap-3 rounded-xl border border-ink-border/60 bg-ink-surface/70 backdrop-blur-xl px-4 py-3 animate-fade-in">
      <ShieldCheck size={18} className="shrink-0 text-ink-text-muted" />
      <p className="flex-1 text-sm text-ink-text-muted">
        {text} <span className="hidden sm:inline">Your books and notes live only in this browser.</span>
      </p>
      <button
        onClick={onBackup}
        className="shrink-0 px-3.5 py-1.5 text-xs font-medium rounded-full bg-ink-text text-ink-bg hover:opacity-90 transition-opacity"
      >
        Back up
      </button>
      <button
        onClick={dismiss}
        aria-label="Remind me later"
        className="shrink-0 text-ink-text-muted hover:text-ink-text transition-colors"
      >
        <X size={16} />
      </button>
    </div>
  );
}
