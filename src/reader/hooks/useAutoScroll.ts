import { useEffect, type RefObject } from 'react';
import { LINE_HEIGHT } from '../logic/book-styles';
import type { ReaderSettings } from '../logic/settings';
import type { Place, StageHandle } from '../stage';

const PAUSE_BETWEEN_CHAPTERS = 1800;

/** The smallest distance the browser will scroll. Safari rounds down to whole pixels, so half of one never adds up. */
function smallestStep() {
  const devicePixel = 1 / devicePixelRatio;
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;width:10px;height:10px;overflow:scroll';
  probe.append(document.createElement('div'));
  (probe.firstChild as HTMLElement).style.height = '100px';
  document.body.append(probe);
  probe.scrollTop = devicePixel;
  const moved = probe.scrollTop > 0;
  probe.remove();
  return moved ? devicePixel : 1;
}

/** Moves the text up steadily while `running`, and keeps the screen awake. */
export function useAutoScroll(stage: RefObject<StageHandle | null>, place: RefObject<Place | null>, settings: ReaderSettings, running: boolean, onEnd: () => void) {
  const { size, spacing, scrollSpeed } = settings;
  useEffect(() => {
    if (!running) return;
    const pixelsPerMs = (scrollSpeed * size * LINE_HEIGHT[spacing]) / 60_000;
    // Whole device pixels at least, or the text shimmers.
    const unit = smallestStep();
    let frame = 0;
    let before = performance.now();
    let owed = 0;
    let resting = 0;
    let lock: WakeLockSentinel | null = null;
    navigator.wakeLock?.request('screen').then(l => { lock = l; }, () => {});

    const step = (now: number) => {
      frame = requestAnimationFrame(step);
      const elapsed = Math.min(100, now - before);
      before = now;
      if (now < resting) return;
      owed += elapsed * pixelsPerMs;
      const move = Math.floor(owed / unit) * unit;
      if (!move) return;
      owed -= move;
      if (stage.current?.scrollBy(move)) return;
      if (place.current?.atEnd) return onEnd();
      if (place.current?.chapterDone) {
        stage.current?.nextChapter();
        resting = now + PAUSE_BETWEEN_CHAPTERS;
      }
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      void lock?.release();
    };
  }, [running, scrollSpeed, size, spacing, stage, place, onEnd]);
}
