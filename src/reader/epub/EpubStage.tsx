import { useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import type { StageHandle, StageProps } from '../stage';
import { EpubEngine } from './EpubEngine';

export default function EpubStage({ ref, ...props }: StageProps & { ref: Ref<StageHandle> }) {
  const { file, settings, theme, highlights } = props;
  const container = useRef<HTMLDivElement>(null);
  const engine = useRef<EpubEngine>(null);
  // The engine outlives renders, so it always calls the latest version of each callback.
  const latest = useRef(props);
  latest.current = props;

  useEffect(() => {
    const e = new EpubEngine(container.current!, {
      onPlace: place => latest.current.onPlace(place),
      onSelect: selected => latest.current.onSelect(selected),
      onTap: (x, y) => latest.current.onTap(x, y),
      onKey: event => latest.current.onKey(event),
      onJump: () => latest.current.onJump(),
    });
    engine.current = e;
    const { start } = latest.current;
    e.open(file, typeof start === 'string' ? start : null, latest.current.settings, latest.current.theme, latest.current.highlights)
      .then(book => { if (book) latest.current.onReady(book); })
      .catch(err => {
        console.error('Couldn’t open this EPUB:', err);
        if (engine.current === e) latest.current.onError('This EPUB couldn’t be opened. It may be damaged or locked with DRM.');
      });
    return () => {
      e.close();
      engine.current = null;
    };
  }, [file]);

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
    clearSelection: () => engine.current?.clearSelection(),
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
