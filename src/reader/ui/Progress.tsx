import { useState } from 'react';
import { Undo2 } from '../../components/common/icons';
import type { Place } from '../stage';

interface Props {
  place: Place;
  /** Where chapters start, from 0 to 1. */
  marks: number[];
  /** Whether the book starts on the right. */
  rtl: boolean;
  /** The page someone jumped from, if they might want to return. */
  cameFrom: number | null;
  onGo: (fraction: number) => void;
  onBack: () => void;
}

const MOST_MARKS = 80;

function timeLeft(minutes: number | undefined): string {
  if (minutes === undefined) return '';
  if (minutes < 1) return 'Under a minute left in chapter';
  if (minutes < 60) return `${Math.round(minutes)} min left in chapter`;
  const hours = Math.floor(minutes / 60);
  return `${hours} hr ${Math.round(minutes % 60)} min left in chapter`;
}

export function Progress({ place, marks, rtl, cameFrom, onGo, onBack }: Props) {
  const [dragging, setDragging] = useState<number | null>(null);
  const at = dragging ?? place.fraction;
  const pageAt = Math.max(1, Math.round(at * place.pages));

  const finish = () => {
    if (dragging !== null) onGo(dragging);
    setDragging(null);
  };

  return (
    <div className="rdr-progress">
      <div className="rdr-track" dir={rtl ? 'rtl' : undefined} style={{ ['--at' as string]: at }}>
        {marks.length <= MOST_MARKS && marks.map(m => <i key={m} style={{ insetInlineStart: `${m * 100}%` }} />)}
        <input
          type="range"
          min={0}
          max={1}
          step={0.0005}
          value={at}
          aria-label="Place in book"
          aria-valuetext={`Page ${pageAt} of ${place.pages}`}
          onChange={e => setDragging(Number(e.target.value))}
          onPointerUp={finish}
          onKeyUp={finish}
          onBlur={finish}
          onKeyDown={e => {
            if (!e.key.startsWith('Arrow')) return;
            e.stopPropagation();
            // Half a thousandth of a book is too small a step for a key.
            e.preventDefault();
            const by = e.key === (rtl ? 'ArrowLeft' : 'ArrowRight') || e.key === 'ArrowUp' ? 0.01 : -0.01;
            setDragging(Math.min(1, Math.max(0, at + by)));
          }}
        />
      </div>
      <p>
        <span>{dragging === null ? place.chapter : ''}</span>
        {cameFrom !== null && cameFrom !== place.page && dragging === null
          ? <button type="button" aria-label={`Back to page ${cameFrom}`} data-tip="Back to where you were" onClick={onBack}><Undo2 size={15} />Page {cameFrom}</button>
          : <span>{dragging === null ? timeLeft(place.minutesLeftInChapter) : ''}</span>}
        <span>Page {dragging === null ? place.page : pageAt} of {place.pages}</span>
      </p>
    </div>
  );
}
