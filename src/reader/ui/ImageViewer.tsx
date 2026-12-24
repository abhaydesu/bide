import { useEffect, useRef, useState } from 'react';
import { X } from '../../components/common/icons';
import type { BookImage } from '../stage';

/** A picture from the book on the whole screen. Click or tap it to see it up close, and again to step back. */
export function ImageViewer({ image, onClose }: { image: BookImage; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [close, setClose] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  // Keep whatever was clicked in the middle.
  useEffect(() => {
    const area = ref.current!.querySelector('div')!;
    if (close) area.scrollTo({ left: close.x * area.scrollWidth - area.clientWidth / 2, top: close.y * area.scrollHeight - area.clientHeight / 2, behavior: 'instant' });
  }, [close]);

  return (
    <dialog ref={ref} className="rdr-image" aria-label={image.alt || 'Picture'} data-close={!!close || undefined} onCancel={e => { e.preventDefault(); onClose(); }}>
      <div onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
        <img
          src={image.src}
          alt={image.alt}
          onClick={e => {
            const box = e.currentTarget.getBoundingClientRect();
            setClose(close ? null : { x: (e.clientX - box.left) / box.width, y: (e.clientY - box.top) / box.height });
          }}
        />
      </div>
      <button type="button" className="l-icon-btn" aria-label="Close" onClick={onClose}><X size={22} /></button>
    </dialog>
  );
}
