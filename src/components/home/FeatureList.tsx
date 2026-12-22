import { Link } from 'react-router-dom';
import { getShell } from '../../lib/theme';
import { Doodle } from './doodles';
import { Reveal } from './ui';

const paper = getShell('paper');
const sepia = getShell('sepia');
const ink = getShell('ink');

function ThemesThumb() {
  return (
    <div className="relative h-full">
      {[paper, sepia, ink].map((s, i) => (
        <span
          key={i}
          className="absolute top-3 w-[38%] h-[64%] rounded-[3px] page-shadow"
          style={{ backgroundColor: s.bg, left: `${14 + i * 20}%`, transform: `rotate(${(i - 1) * 5}deg)` }}
        />
      ))}
    </div>
  );
}

function HighlightsThumb() {
  return (
    <div className="h-full flex flex-col justify-center gap-[5px] px-3">
      <span className="h-[3px] w-[90%] rounded-full bg-h-muted/40" />
      <span className="h-[7px] w-[80%] rounded-[2px] bg-[#ffd54f]/80" />
      <span className="h-[3px] w-[86%] rounded-full bg-h-muted/40" />
      <span className="h-[7px] w-[56%] rounded-[2px] bg-[#4fc3f7]/70" />
      <span className="h-[3px] w-[70%] rounded-full bg-h-muted/40" />
    </div>
  );
}

function LayoutThumb() {
  return (
    <div className="h-full grid grid-cols-2 gap-1.5 p-2.5">
      <span className="rounded-[3px] bg-h-card flex flex-col gap-[3px] p-1.5">
        {[0, 1, 2, 3].map(i => <span key={i} className="h-[2px] rounded-full bg-h-muted/40" />)}
      </span>
      <span className="rounded-[3px] bg-h-card flex flex-col gap-[3px] p-1.5 overflow-hidden">
        {[0, 1, 2, 3, 4, 5, 6].map(i => <span key={i} className="h-[2px] shrink-0 rounded-full bg-h-muted/40" />)}
      </span>
    </div>
  );
}

function TrackingThumb() {
  const filled = new Set([1, 2, 4, 5, 6, 9, 10, 11, 12, 15, 16, 18, 19, 20]);
  return (
    <div className="h-full grid grid-cols-7 content-center gap-[4px] px-3">
      {Array.from({ length: 21 }, (_, i) => (
        <span key={i} className={`aspect-square rounded-[2px] ${filled.has(i) ? 'bg-h-text/70' : 'bg-h-muted/20'}`} />
      ))}
    </div>
  );
}

const FEATURES = [
  {
    thumb: HighlightsThumb,
    title: 'Highlight and take notes',
    body: 'Mark lines in five colors and add a note to any of them. Find them all again in one list per book.',
    tags: ['5 colors', 'One list per book'],
  },
  {
    thumb: ThemesThumb,
    title: 'A page that’s easy on your eyes',
    body: 'Light, sepia or dark pages, or your own colors. Pick the font and text size that suit you.',
    tags: ['Dark mode', 'Any font size'],
  },
  {
    thumb: LayoutThumb,
    title: 'Turn pages or scroll',
    body: 'Read like a book or scroll like a web page. It works the same way for EPUB and PDF.',
    tags: ['EPUB', 'PDF'],
  },
  {
    thumb: TrackingThumb,
    title: 'Pick up where you left off',
    body: 'Lexiq saves your place in every book and marks the days you read on a simple calendar.',
    tags: ['Auto-saved', 'Reading lists'],
  },
];

export function FeatureList() {
  return (
    <div className="grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-x-14 gap-y-12">
      <Reveal className="flex flex-col lg:sticky lg:top-24 lg:self-start">
        <h2 id="features-title" className="h2 max-w-[12ch]">Everything you need to read well</h2>
        <p className="mt-3 text-[14px] leading-[1.6] text-h-muted max-w-[36ch]">
          The tools you’d want from a good e-reader, without the clutter you don’t.
        </p>
        <Link to="/library" className="btn-press self-start mt-6 inline-flex items-center h-10 px-5 rounded-full bg-h-text text-h-page text-[13px] font-medium">
          Open library
        </Link>
        <div className="hero-room relative mt-10 w-full max-w-[300px] aspect-square rounded-[10px] overflow-hidden">
          <div aria-hidden className="hero-grain absolute inset-0" />
          <Doodle name="sitting-reading" light className="absolute inset-0 m-auto w-[82%] h-auto" />
        </div>
      </Reveal>

      <ul className="border-t border-h-line">
        {FEATURES.map((f, i) => (
          <Reveal as="li" key={f.title} delay={i * 60} className="flex items-start gap-5 sm:gap-7 py-7 border-b border-h-line">
            <div className="shrink-0 w-[96px] sm:w-[128px] aspect-[4/3] rounded-[10px] bg-h-sunk overflow-hidden">
              <f.thumb />
            </div>
            <div className="min-w-0 flex-1 sm:pt-1">
              <h3 className="font-editorial text-[20px] sm:text-[22px] leading-[1.2]">{f.title}</h3>
              <p className="mt-2 text-[14px] leading-[1.6] text-h-muted max-w-[46ch]">{f.body}</p>
              <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Includes">
                {f.tags.map(t => (
                  <li key={t} className="chip">{t}</li>
                ))}
              </ul>
            </div>
          </Reveal>
        ))}
      </ul>
    </div>
  );
}
