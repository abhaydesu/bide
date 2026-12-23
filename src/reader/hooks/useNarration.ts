import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { Narrator } from '../logic/narrator';
import type { ReaderSettings } from '../logic/settings';
import { speakAloud } from '../logic/voices';
import type { SpokenSentence, StageHandle } from '../stage';

/** Reads the book aloud from the page that's showing. */
export function useNarration(stage: RefObject<StageHandle | null>, settings: ReaderSettings) {
  const narrator = useRef<Narrator<SpokenSentence>>(null);
  const [status, setStatus] = useState<'idle' | 'playing' | 'paused' | 'done'>('idle');
  const [language, setLanguage] = useState('en');
  const { rate, voice } = settings;

  const stop = useCallback(() => {
    narrator.current?.stop();
    narrator.current = null;
    stage.current?.aloud?.show(null);
    setStatus('idle');
  }, [stage]);

  const start = useCallback(() => {
    const aloud = stage.current?.aloud;
    if (!aloud) return;
    narrator.current?.stop();
    const { sentences, from, language: spoken } = aloud.here();
    const n = new Narrator<SpokenSentence>({ speak: speakAloud(spoken), nextPassage: aloud.next });
    n.subscribe(() => {
      setStatus(n.state.status);
      aloud.show(n.state.status === 'done' || n.state.status === 'idle' ? null : n.state.sentence);
    });
    narrator.current = n;
    setLanguage(spoken);
    n.setOptions({ rate, voice });
    n.start(sentences, from);
  }, [stage, rate, voice]);

  useEffect(() => narrator.current?.setOptions({ rate, voice }), [rate, voice]);
  useEffect(() => stop, [stop]);

  return {
    status,
    language,
    start,
    stop,
    toggle: () => (narrator.current?.state.status === 'playing' ? narrator.current.pause() : narrator.current?.resume()),
    skip: (by: number) => narrator.current?.skip(by),
  };
}
