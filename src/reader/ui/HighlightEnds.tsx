import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
import type { Highlight } from '../../lib/storage';
import type { End } from '../logic/adjust';
import { NO_ENDS } from '../logic/ends';
import type { Box, Selected, StageHandle } from '../stage';

interface Props {
  highlight: Highlight;
  stage: RefObject<StageHandle | null>;
  /** Whether the text runs from right to left, which turns the arrow keys around. */
  rtl: boolean;
  /** While it's being dragged. Null when that was called off. */
  onDrag: (next: Selected | null) => void;
  onDone: (next: Selected) => void;
}

const NAMES: Record<End, string> = { start: 'Start of highlight', end: 'End of highlight' };
const middle = (b: Box) => ({ x: b.left + b.width / 2, y: b.top + b.height / 2 });

/** A handle at each end of a highlight, to take in more of the text or less. */
export function HighlightEnds({ highlight, stage, rtl, onDrag, onDone }: Props) {
  const [ends, setEnds] = useState(NO_ENDS);
  useLayoutEffect(() => setEnds(stage.current?.ends(highlight) ?? NO_ENDS), [highlight, stage]);

  /** What's being dragged, and how far from the text it was picked up. */
  const drag = useRef<{ which: End; dx: number; dy: number; next: Selected | null } | null>(null);
  const latest = useRef(highlight);
  latest.current = highlight;
  const frame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const onDown = (which: End) => (e: PointerEvent<HTMLButtonElement>) => {
    const box = ends[which];
    if (!box || e.button) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const { x, y } = middle(box);
    drag.current = { which, dx: e.clientX - x, dy: e.clientY - y, next: null };
  };
  const move = (x: number, y: number) => {
    const { current: d } = drag;
    const next = d && stage.current?.moveEnd(latest.current, d.which, { x: x - d.dx, y: y - d.dy });
    if (!next) return;
    d.next = next;
    onDrag(next);
  };
  const onMove = ({ clientX, clientY }: PointerEvent) => {
    if (!drag.current) return;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => move(clientX, clientY));
  };
  const finish = (keep: boolean) => {
    cancelAnimationFrame(frame.current);
    const next = drag.current?.next;
    drag.current = null;
    if (next && keep) onDone(next);
    else if (next) onDrag(null);
  };

  const onKeyDown = (which: End) => (e: KeyboardEvent) => {
    const by = ({ ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, ArrowDown: 1, ArrowUp: -1 } as const)[e.key];
    if (!by) return;
    e.preventDefault();
    e.stopPropagation(); // or it would turn the page
    const next = stage.current?.moveEnd(highlight, which, by);
    if (next) onDone(next);
  };

  return (['start', 'end'] as const).map(which => {
    const box = ends[which];
    return box && (
      <div key={which} className="rdr-end" data-end={which} data-flat={box.height === 0 || undefined} style={{ left: box.left, top: box.top, width: box.width, height: box.height }}>
        <button
          type="button"
          aria-label={NAMES[which]}
          aria-description="Arrow keys move it a word at a time"
          onPointerDown={onDown(which)}
          onPointerMove={onMove}
          onPointerUp={() => finish(true)}
          onPointerCancel={() => finish(false)}
          onKeyDown={onKeyDown(which)}
        />
      </div>
    );
  });
}
