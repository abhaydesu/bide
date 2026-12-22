import { Link } from 'react-router-dom';
import { Moon, Sun } from 'lucide-react';
import { REPO } from '../home/nav';
import { InstallButton } from './InstallButton';

interface Props {
  night: boolean;
  onToggleTheme: () => void;
  onOpenBook: () => void;
}

export function Footer({ night, onToggleTheme, onOpenBook }: Props) {
  return (
    <footer className="l-foot">
      <div className="l-foot-main">
        <div className="l-foot-about">
          <p className="l-mark"><span aria-hidden className="l-mark-icon" />lexiq</p>
          <p>A free, open-source reader for EPUB and PDF. Your books stay on your device.</p>
          <div role="group" aria-label="Time of day" className="l-foot-time">
            <button type="button" aria-pressed={!night} onClick={() => night && onToggleTheme()}><Sun size={16} strokeWidth={1.75} aria-hidden />Day</button>
            <button type="button" aria-pressed={night} onClick={() => !night && onToggleTheme()}><Moon size={16} strokeWidth={1.75} aria-hidden />Night</button>
          </div>
        </div>
        <nav aria-label="Footer">
          <div>
            <h3>Read</h3>
            <button type="button" onClick={onOpenBook}>Open a file</button>
            <Link to="/library">Your library</Link>
            <InstallButton />
          </div>
          <div>
            <h3>Look around</h3>
            <a href="#demo">Demo</a>
            <a href="#features">Features</a>
            <a href="#books">Free books</a>
            <a href="#questions">Questions</a>
          </div>
          <div>
            <h3>Project</h3>
            <a href={REPO} target="_blank" rel="noreferrer">Source code</a>
            <a href={`${REPO}/issues`} target="_blank" rel="noreferrer">Report a problem</a>
            <a href={`${REPO}#contributing`} target="_blank" rel="noreferrer">Contribute</a>
          </div>
        </nav>
      </div>
      <p className="l-foot-credit">Paintings after Claude Monet: Poppy Field, 1890, Low Tide at Pourville and Cliff Walk at Pourville, 1882.</p>
    </footer>
  );
}
