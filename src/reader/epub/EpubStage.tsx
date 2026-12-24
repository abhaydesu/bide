import { useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import { NO_ENDS } from '../logic/ends';
import type { StageHandle, StageProps } from '../stage';
import { EpubEngine } from './EpubEngine';
import type { EngineType } from './open-book';

export default function EpubStage({ ref, ...props }: StageProps & { ref: Ref<StageHandle> }) {
  const { file, type, settings, theme, highlights } = props;
  const container = useRef<HTMLDivElement>(null);
  const engine = useRef<EpubEngine>(null);
  // The engine outlives renders, so it always calls the latest version of each callback.
  const latest = useRef(props);
  latest.current = props;

  useEffect(() => {
    const e = new EpubEngine(container.current!, {
      onPlace: place => latest.current.onPlace(place),
      onSelect: selected => latest.current.onSelect(selected),
      onTap: (x, y, image) => latest.current.onTap(x, y, image),
      onFootnote: footnote => latest.current.onFootnote(footnote),
      onKey: event => latest.current.onKey(event),
      onJump: () => latest.current.onJump(),
    });
    engine.current = e;
    const { start } = latest.current;
    e.open(file, type as EngineType, typeof start === 'string' ? start : null, latest.current.settings, latest.current.theme, latest.current.highlights)
      .then(book => { if (book) latest.current.onReady(book); })
      .catch(err => {
        console.error('Couldn’t open this book:', err);
        if (engine.current === e) latest.current.onError('This book couldn’t be opened. It may be damaged or locked with DRM.');
      });
    return () => {
      e.close();
      engine.current = null;
    };
  }, [file, type]);

  useEffect(() => engine.current?.apply(settings, theme), [settings, theme]);
  useEffect(() => engine.current?.setHighlights(highlights), [highlights]);

  useImperativeHandle(ref, (): StageHandle => ({
    next: animate => engine.current?.next(animate),
    previous: animate => engine.current?.previous(animate),
    goTo: target => engine.current?.goTo(target),
    goToFraction: fraction => engine.current?.goToFraction(fraction),
    goBack: () => engine.current?.goBack(),
    search: (query, signal) => engine.current!.search(query, signal),
    showHits: query => engine.current?.showHits(query),
    countWords: signal => engine.current!.countWords(signal),
    locate: (passages, signal) => engine.current!.locate(passages, signal),
    firstWords: async () => engine.current?.firstWords() ?? '',
    clearSelection: () => engine.current?.clearSelection(),
    ends: highlight => engine.current?.ends(highlight) ?? NO_ENDS,
    moveEnd: (highlight, which, to) => engine.current?.moveEnd(highlight, which, to) ?? null,
    scrollBy: pixels => engine.current?.scrollBy(pixels) ?? false,
    nextChapter: () => engine.current?.nextChapter(),
    aloud: {
      here: () => engine.current!.aloud.here(),
      next: () => engine.current?.aloud.next() ?? Promise.resolve(null),
      show: sentence => engine.current?.aloud.show(sentence),
    },
  }), []);

  return (
    <div
      ref={container}
      className="rdr-epub"
      onWheel={e => engine.current?.onWheel(e.nativeEvent)}
      onClick={e => {
        // The margins around the text.
        props.onSelect(null);
        props.onTap(e.clientX, e.clientY);
      }}
    />
  );
}
