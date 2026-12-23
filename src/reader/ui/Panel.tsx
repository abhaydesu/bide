import { useEffect, useRef, type ReactNode } from 'react';
import { X } from '../../components/common/icons';
import { IconButton } from '../../components/common/IconButton';

interface Props {
  title: string;
  onClose: () => void;
  /** Short panels only take the room they need. */
  compact?: boolean;
  /** Buttons beside the one that closes it. */
  actions?: ReactNode;
  children: ReactNode;
}

/** Slides over the edge of the page: from the side on a wide screen, from below on a phone. */
export function Panel({ title, onClose, compact, actions, children }: Props) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const first = ref.current!.querySelector<HTMLElement>('[data-autofocus]') ?? ref.current!;
    first.focus({ preventScroll: true });
    return () => {
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  return (
    <>
      <div className="rdr-scrim" onPointerDown={onClose} />
      <section
        ref={ref}
        className="rdr-panel"
        data-compact={compact || undefined}
        role="dialog"
        aria-label={title}
        tabIndex={-1}
        onKeyDown={e => {
          if (e.key !== 'Escape') return;
          e.stopPropagation();
          onClose();
        }}
      >
        <header>
          <h2>{title}</h2>
          {actions}
          <IconButton label="Close" icon={X} className="l-icon-btn" onClick={onClose} />
        </header>
        <div className="rdr-panel-body">{children}</div>
      </section>
    </>
  );
}
