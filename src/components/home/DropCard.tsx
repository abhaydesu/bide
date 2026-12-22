import { useState } from 'react';
import { BookOpen, FileText, Plus } from 'lucide-react';
import { EPUB_ONLY, PDF_ONLY, useOpenBooks } from './useOpenBooks';

/** The closing call to action: a drop zone that opens the book straight into the reader. */
export function DropCard() {
  const { inputProps, pick, openFiles, status, busy } = useOpenBooks();
  const [dragging, setDragging] = useState(false);

  return (
    <div className="rounded-[14px] bg-h-card p-5 sm:p-7">
      <input {...inputProps} />
      <p className="text-[13.5px] leading-[1.6] text-h-muted max-w-[46ch]">
        Pick a book from your device or drag it here. It opens right away, and it never leaves your device.
      </p>

      <div
        onDragOver={e => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={e => {
          e.preventDefault();
          setDragging(false);
          void openFiles(Array.from(e.dataTransfer.files));
        }}
        data-dragging={dragging || undefined}
        className="drop-zone mt-5 rounded-[12px] px-5 py-10 flex flex-col items-center text-center"
      >
        <BookOpen size={22} strokeWidth={1.4} className="text-h-muted" aria-hidden />
        <p className="mt-3 font-editorial text-[19px]" aria-live="polite">
          {busy ? `Adding ${status.kind === 'busy' ? status.name : ''}…` : dragging ? 'Let go to start reading' : 'Drop an EPUB or PDF here'}
        </p>
        <p className="mt-1 text-[12.5px] text-h-muted">No account needed. Add several at once if you like.</p>
      </div>

      {status.kind === 'error' && (
        <p role="alert" className="error-text mt-3 text-[13px]">{status.message}</p>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => pick()}
          disabled={busy}
          className="btn-press inline-flex items-center gap-1.5 h-10 pl-3.5 pr-4 rounded-full bg-h-text text-h-page text-[13px] font-medium disabled:opacity-60"
        >
          <Plus size={15} strokeWidth={2.25} aria-hidden />
          Open a book
        </button>
        <button type="button" onClick={() => pick(EPUB_ONLY)} disabled={busy} className="btn-press chip-btn">
          <BookOpen size={14} strokeWidth={1.5} aria-hidden /> EPUB
        </button>
        <button type="button" onClick={() => pick(PDF_ONLY)} disabled={busy} className="btn-press chip-btn">
          <FileText size={14} strokeWidth={1.5} aria-hidden /> PDF
        </button>
      </div>
    </div>
  );
}
