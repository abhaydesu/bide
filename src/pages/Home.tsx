import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Moon, Sun } from '../components/common/icons';
import { useTheme } from '../components/ThemeProvider';
import { REPO } from '../components/landing/repo';
import { useOpenBooks } from '../components/landing/useOpenBooks';
import { BY_THE_SEA, IN_THE_FIELD, ON_PAGE } from '../components/landing/cast';
import { Clifftop } from '../components/landing/Clifftop';
import { Footer } from '../components/landing/Footer';
import { InstallButton } from '../components/landing/InstallButton';
import { LivingPainting } from '../components/landing/LivingPainting';
import { LOW_TIDE, POPPIES } from '../components/landing/paintings';
import { DaysPanel, NotesPanel, TwoScreens } from '../components/landing/Panels';
import { Questions } from '../components/landing/Questions';
import { LinesToSend } from '../components/landing/LinesToSend';
import { ReaderDemo } from '../components/landing/ReaderDemo';
import { Shelf } from '../components/landing/Shelf';
import { Sprite } from '../components/landing/Sprite';
import { Helpers } from '../components/landing/Helpers';
import { FIRST_HIGHLIGHTS } from '../components/landing/passage';
import { useArrivals } from '../components/landing/useArrivals';
import type { ThemeId } from '../reader/logic/themes';
import '../bide.css';
import '../components/landing/landing.css';

export function Home() {
  const { theme, toggleTheme } = useTheme();
  const night = theme === 'dark';
  const { inputProps, pick, openFiles, status, busy } = useOpenBooks();
  const [dragging, setDragging] = useState(false);
  const dragDepth = useRef(0);
  const root = useRef<HTMLDivElement>(null);
  useArrivals(root);
  const [highlights, setHighlights] = useState(FIRST_HIGHLIGHTS);
  // The demo follows the site's theme until the visitor picks a page themselves.
  const [pickedPage, setPickedPage] = useState<ThemeId | null>(null);

  useEffect(() => {
    document.title = 'bide: a free, private reader for EPUB and PDF';
    return () => {
      document.title = 'bide';
    };
  }, []);

  const openButton = (
    <button type="button" onClick={() => pick()} disabled={busy} className="l-btn">
      {busy ? 'Opening…' : 'Open a book'}
    </button>
  );

  return (
    <div
      ref={root}
      className="bide l-home"
      onDragEnter={e => {
        if (!e.dataTransfer.types.includes('Files')) return;
        dragDepth.current += 1;
        setDragging(true);
      }}
      onDragOver={e => e.preventDefault()}
      onDragLeave={() => {
        dragDepth.current = Math.max(0, dragDepth.current - 1);
        if (dragDepth.current === 0) setDragging(false);
      }}
      onDrop={e => {
        e.preventDefault();
        dragDepth.current = 0;
        setDragging(false);
        void openFiles(Array.from(e.dataTransfer.files));
      }}
    >
      <a href="#main" className="l-skip">Skip to content</a>
      <input {...inputProps} />

      <header className="l-nav">
        <Link to="/" className="l-mark" aria-label="bide, home">
          <span aria-hidden className="l-mark-icon" />
          bide
        </Link>
        <nav aria-label="Main">
          <a href="#demo" className="l-nav-link">Demo</a>
          <a href="#features" className="l-nav-link">Features</a>
          <a href="#books" className="l-nav-link">Free books</a>
          <a href="#questions" className="l-nav-link">Questions</a>
          <button type="button" onClick={toggleTheme} aria-label={night ? 'Switch to day' : 'Switch to night'} className="l-icon-btn">
            {night ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <Link to="/library" className="l-nav-cta">Open library</Link>
        </nav>
      </header>

      <main id="main">
        <LivingPainting
          painting={POPPIES}
          people={IN_THE_FIELD}
          label="Four people reading in a field of poppies, after a painting by Claude Monet"
          focus={[0.5, 0.86]}
          light={night ? 'night' : 'day'}
          unveil
          drift
          className="l-hero"
        />
        <section className="l-intro">
          <h1>Read your books in peace.</h1>
          <div>
            <p>Bide is a free reader for EPUB, PDF, Kindle files and comics. It opens in your browser, remembers your place, and never asks you to sign in.</p>
            {openButton}
          </div>
        </section>

        <section id="demo" className="l-demo">
          <h2 data-arrive>Make the page yours</h2>
          <p data-arrive>Change the type, warm the paper, turn a few pages. This one works.</p>
          <div data-arrive>
            <ReaderDemo
              page={pickedPage ?? (night ? 'night' : 'paper')}
              onPageChange={setPickedPage}
              highlights={highlights}
              onHighlightsChange={setHighlights}
            />
          </div>
        </section>

        <section id="features" aria-label="Features" className="l-readers">
          <article data-arrive>
            <Sprite pose="sit" look={ON_PAGE.straw} height={150} seed={3} />
            <h2>Settle in</h2>
            <p>Turn pages, scroll, or let the page scroll itself. Bide remembers where you stopped in every book.</p>
          </article>
          <article className="l-lying" data-arrive>
            <Sprite pose="prone" look={ON_PAGE.navy} height={150} seed={7} />
            <h2>Keep it to yourself</h2>
            <p>Your library lives on your device. There’s no account and no upload, so nobody else knows what you read.</p>
          </article>
          <article data-arrive>
            <Sprite pose="walk" look={ON_PAGE.parasol} height={150} seed={5} />
            <h2>Take it anywhere</h2>
            <p>It runs on your phone, tablet and laptop. If the device has a browser, it can open your books.</p>
          </article>
        </section>

        <Helpers />

        <section aria-label="Notes and reading days" className="l-panels">
          <NotesPanel highlights={highlights} />
          <DaysPanel />
        </section>

        <section className="l-offline">
          <div data-arrive>
            <h2>Read where there’s no signal</h2>
            <p>Install bide and your whole library opens without a connection, on a train, a plane or a beach.</p>
            <InstallButton className="l-btn-quiet" />
          </div>
          <LivingPainting
            painting={LOW_TIDE}
            people={BY_THE_SEA}
            label="Someone reading by the sea, after a painting by Claude Monet"
            focus={[0.8, 1]}
            light={night ? 'evening' : 'day'}
            unveil
            className="l-offline-art"
          />
        </section>

        <section id="books" className="l-books">
          <div className="l-books-head" data-arrive>
            <h2>Nothing to read yet?</h2>
            <p>
              These are free to download as EPUBs from Project Gutenberg. Pick one, then open it here. There are thousands more there,
              and at <a href="https://standardebooks.org/ebooks" target="_blank" rel="noreferrer">Standard Ebooks</a>.
            </p>
          </div>
          <Shelf />
        </section>

        <LinesToSend highlights={highlights} />

        <section className="l-move">
          <div className="l-move-panel" data-arrive>
            <div>
              <h2>New laptop? Same page.</h2>
              <p>Choose a folder in iCloud Drive, Dropbox or Google Drive, and bide keeps your books, notes and places in it. Or save it all to one file and take that with you.</p>
            </div>
            <TwoScreens />
          </div>
        </section>

        <section id="questions" className="l-faq">
          <div data-arrive>
            <h2>Questions</h2>
            <p>Something else? <a href={`${REPO}/issues`} target="_blank" rel="noreferrer">Ask on GitHub</a>.</p>
          </div>
          <Questions />
        </section>

        <Clifftop night={night}>
          <h2>What are you reading?</h2>
          {openButton}
        </Clifftop>
      </main>

      <Footer night={night} onToggleTheme={toggleTheme} onOpenBook={() => pick()} />

      {status.kind === 'error' && <p role="alert" className="l-toast">{status.message}</p>}
      {dragging && <div className="l-drop"><p>Drop it to start reading</p></div>}
    </div>
  );
}
