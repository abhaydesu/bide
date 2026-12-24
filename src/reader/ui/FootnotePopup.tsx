import { useRef } from 'react';
import type { Footnote } from '../stage';
import { useBeside } from './useBeside';

/** A note from elsewhere in the book, read without leaving the page. */
export function FootnotePopup({ footnote, onGo, onClose }: { footnote: Footnote; onGo: () => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const style = useBeside(ref, footnote.box);
  return (
    <div ref={ref} className="rdr-menu" data-mode="footnote" role="dialog" aria-label="Footnote" style={style} onKeyDown={e => { if (e.key === 'Escape') onClose(); }}>
      <div className="rdr-footnote" aria-live="polite">
        {footnote.note.map((line, i) => <p key={i}>{line.map((run, j) => (run.italic ? <em key={j}>{run.text}</em> : run.text))}</p>)}
        <button type="button" onClick={onGo}>Go to this note</button>
      </div>
    </div>
  );
}
