import { useEffect, useMemo, useState } from 'react';
import { Gauge, Pause, Play, SkipBack, SkipForward, X } from '../../components/common/icons';
import { IconButton } from '../../components/common/IconButton';
import { SCROLL_SPEEDS, type ReaderSettings } from '../logic/settings';
import { goodVoices } from '../logic/voices';
import { Stepper } from './TypePanel';

interface Common {
  playing: boolean;
  settings: ReaderSettings;
  onChange: (change: Partial<ReaderSettings>) => void;
  onToggle: () => void;
  onClose: () => void;
}

const SPEEDS = [0.6, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2];

/** Browsers list their voices a moment after they're first asked. */
function useVoices(language: string) {
  const [all, setAll] = useState(() => speechSynthesis.getVoices());
  useEffect(() => {
    const update = () => setAll(speechSynthesis.getVoices());
    update();
    speechSynthesis.addEventListener('voiceschanged', update);
    return () => speechSynthesis.removeEventListener('voiceschanged', update);
  }, []);
  return useMemo(() => goodVoices(all, language), [all, language]);
}

export function ListenBar({ playing, settings, language, onChange, onToggle, onSkip, onClose }: Common & { language: string; onSkip: (by: number) => void }) {
  const voices = useVoices(language);
  return (
    <div className="rdr-play" role="group" aria-label="Reading aloud">
      <IconButton label="Previous sentence" icon={SkipBack} onClick={() => onSkip(-1)} />
      <IconButton label={playing ? 'Pause' : 'Play'} icon={playing ? Pause : Play} size={20} className="rdr-play-main" onClick={onToggle} />
      <IconButton label="Next sentence" icon={SkipForward} onClick={() => onSkip(1)} />
      <select aria-label="Speed" value={settings.rate} onChange={e => onChange({ rate: Number(e.target.value) })}>
        {SPEEDS.map(s => <option key={s} value={s}>{s}×</option>)}
      </select>
      {voices.length > 0 && (
        <select aria-label="Voice" className="rdr-voice" value={voices.some(v => v.voiceURI === settings.voice) ? settings.voice : voices[0].voiceURI} onChange={e => onChange({ voice: e.target.value })}>
          {voices.map(v => <option key={v.voiceURI} value={v.voiceURI}>{v.name.replace(/^(Microsoft|Google) | Online \(Natural\).*$/g, '')}</option>)}
        </select>
      )}
      <IconButton label="Stop listening" icon={X} onClick={onClose} />
    </div>
  );
}

export function ScrollBar({ playing, settings, onChange, onToggle, onClose }: Common) {
  return (
    <div className="rdr-play" role="group" aria-label="Scrolling by itself">
      <IconButton label={playing ? 'Pause' : 'Start'} icon={playing ? Pause : Play} size={20} className="rdr-play-main" onClick={onToggle} />
      <Stepper label="Lines a minute" icon={Gauge} value={settings.scrollSpeed} step={2} {...SCROLL_SPEEDS} show={String} onChange={scrollSpeed => onChange({ scrollSpeed })} />
      <IconButton label="Stop scrolling" icon={X} onClick={onClose} />
    </div>
  );
}
