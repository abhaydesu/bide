import { useCallback, useEffect, useMemo, useRef, type RefObject } from 'react';
import { ReadingClock } from '../../lib/reading-clock';
import { logReading, saveBookWords, saveReadingPosition, updateBookProgress, type BookMetadata } from '../../lib/storage';
import { WordMeter } from '../../lib/words';
import type { Place, StageHandle } from '../stage';

const SAVE_AFTER = 700;
const LOG_EVERY = 30_000;
/** Let the book settle in before going through all of it. */
const COUNT_AFTER = 2500;

/** Remembers the place in a book, and counts the minutes spent and the words read in it. */
export function useReadingSession({ id: bookId, words }: BookMetadata, stage: RefObject<StageHandle | null>, opened: boolean) {
  const unsaved = useRef<Place | null>(null);
  const timer = useRef(0);
  const clock = useRef<ReadingClock>(null);
  const meter = useRef<WordMeter>(null);
  meter.current ??= new WordMeter(Date.now());
  const length = useRef(words ?? null);

  const save = useCallback(async () => {
    clearTimeout(timer.current);
    const place = unsaved.current;
    unsaved.current = null;
    if (!place) return;
    try {
      await Promise.all([
        saveReadingPosition(bookId, place.position),
        updateBookProgress(bookId, place.fraction * 100, undefined, place.page, place.pages),
      ]);
    } catch (err) {
      console.error('Couldn’t save your place:', err);
    }
  }, [bookId]);

  useEffect(() => {
    clock.current = new ReadingClock(Date.now());
    const log = () => {
      const minutes = clock.current!.take(Date.now());
      const read = meter.current!.take(length.current);
      if (minutes > 0.05 || read) logReading(bookId, { minutes, words: read }).catch(err => console.error('Couldn’t save reading time:', err));
    };
    const interval = setInterval(log, LOG_EVERY);
    const onVisibility = () => {
      if (document.hidden) {
        clock.current!.pause(Date.now());
        log();
        void save();
      } else clock.current!.resume(Date.now());
    };
    document.addEventListener('visibilitychange', onVisibility);
    addEventListener('pagehide', onVisibility);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      removeEventListener('pagehide', onVisibility);
      log();
      void save();
    };
  }, [bookId, save]);

  // How many words there are in all, worked out the first time a book is opened.
  useEffect(() => {
    if (!opened || length.current !== null) return;
    const stop = new AbortController();
    const wait = setTimeout(async () => {
      try {
        const total = await stage.current!.countWords(stop.signal);
        if (stop.signal.aborted) return;
        length.current = total;
        await saveBookWords(bookId, total);
      } catch (err) {
        if (!stop.signal.aborted) console.warn('Couldn’t count the words in this book:', err);
      }
    }, COUNT_AFTER);
    return () => {
      clearTimeout(wait);
      stop.abort();
    };
  }, [bookId, opened, stage]);

  /** Call whenever the page changes. */
  const remember = useCallback((place: Place) => {
    clock.current?.active(Date.now());
    meter.current!.moved(place.fraction, Date.now());
    unsaved.current = place;
    clearTimeout(timer.current);
    timer.current = window.setTimeout(save, SAVE_AFTER);
  }, [save]);
  /** Call before moving somewhere without reading the way there. */
  const jumped = useCallback(() => meter.current!.jump(), []);
  return useMemo(() => ({ remember, jumped }), [remember, jumped]);
}
