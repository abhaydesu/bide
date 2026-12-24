import { X } from '../common/icons';
import { IconButton } from '../common/IconButton';
import { around } from '../../lib/saved-words';
import { removeWord, type SavedWord } from '../../lib/storage';

function Sentence({ sentence, met, word }: SavedWord) {
  const parts = sentence && around(sentence, met ?? word);
  return parts ? <>{parts[0]}<b>{parts[1]}</b>{parts[2]}</> : sentence;
}

/** Words that were looked up and kept, each where it was met. */
export function SavedWords({ words, onChange }: { words: SavedWord[]; onChange: () => void }) {
  return (
    <ul className="lib-words" aria-label="Saved words">
      {words.map(w => (
        <li key={w.id}>
          <h2 lang={w.language}>{w.word}</h2>
          <div>
            <p>{w.meaning}</p>
            {w.sentence && <p className="lib-word-met" lang={w.language}><Sentence {...w} /></p>}
            {w.title && <small>{w.title}</small>}
          </div>
          <IconButton label="Remove" icon={X} size={17} onClick={async () => { await removeWord(w.id); onChange(); }} />
        </li>
      ))}
    </ul>
  );
}
