import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface Props {
  title: string;
  onClose: () => void;
  /** While something is running that shouldn't be interrupted. */
  locked?: boolean;
  children: ReactNode;
}

/** A modal on the browser's own dialog, which handles focus, Escape and stacking. Mount it to open it. */
export function Dialog({ title, onClose, locked, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current!;
    const opener = document.activeElement as HTMLElement | null;
    dialog.showModal();
    return () => {
      dialog.close();
      opener?.focus?.({ preventScroll: true });
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className="lib-dialog"
      aria-labelledby={titleId}
      onCancel={e => {
        e.preventDefault();
        if (!locked) onClose();
      }}
      onPointerDown={e => {
        if (e.target === e.currentTarget && !locked) onClose();
      }}
    >
      <div>
        <h2 id={titleId}>{title}</h2>
        {children}
        <button type="button" className="lib-dialog-close" aria-label="Close" disabled={locked} onClick={onClose}>
          <X size={20} strokeWidth={1.75} />
        </button>
      </div>
    </dialog>
  );
}
