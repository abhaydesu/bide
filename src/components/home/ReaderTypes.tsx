import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Doodle, Underline, type DoodleName } from './doodles';

const READERS: { title: string; body: string; doodle: DoodleName }[] = [
  { title: 'Students', body: 'Highlight the key points in course PDFs, add notes, and export them all before the exam.', doodle: 'clumsy' },
  { title: 'Book lovers', body: 'Get lost in a novel on a calm page, in your favorite font, with nothing to distract you.', doodle: 'coffee' },
  { title: 'Commuters', body: 'Install Lexiq on your phone and keep reading on the train, even with no signal.', doodle: 'roller-skating' },
  { title: 'Night owls', body: 'Switch to a dark page that’s gentle on your eyes when everyone else is asleep.', doodle: 'float' },
];

/** "Made for the way you read": a dark panel with a scrolling row of reader types. */
export function ReaderTypes() {
  const rowRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const [edges, setEdges] = useState({ start: true, end: false });

  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const onScroll = () => {
      const max = row.scrollWidth - row.clientWidth;
      setProgress(max > 0 ? row.scrollLeft / max : 0);
      setEdges({ start: row.scrollLeft <= 2, end: row.scrollLeft >= max - 2 });
    };
    onScroll();
    row.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      row.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const scroll = (dir: number) => {
    const row = rowRef.current;
    if (!row) return;
    const card = row.querySelector<HTMLElement>('[data-card]');
    row.scrollBy({ left: dir * ((card?.offsetWidth ?? 280) + 12), behavior: 'smooth' });
  };

  const atStart = edges.start;
  const atEnd = edges.end;
  const segments = READERS.length;
  const active = Math.min(segments - 1, Math.round(progress * (segments - 1)));

  return (
    <div className="rounded-[14px] bg-h-ink text-h-on-ink ink-panel py-8 sm:py-10 overflow-hidden">
      <div className="flex flex-wrap items-end justify-between gap-6 px-6 sm:px-10">
        <h2 id="readers-title" className="h2 max-w-[12ch]">
          Made for the way <Underline>you</Underline> read
        </h2>
        <div className="flex items-center gap-6">
          <p className="hidden sm:block text-[13px] leading-[1.55] text-h-on-ink-muted max-w-[30ch]">
            Whatever’s on your reading list, Lexiq keeps it simple.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => scroll(-1)}
              disabled={atStart}
              aria-label="Show previous readers"
              className="btn-press grid place-items-center size-10 rounded-full bg-white text-[#1b1a17] disabled:bg-white/10 disabled:text-h-on-ink-muted"
            >
              <ArrowLeft size={16} strokeWidth={1.75} aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => scroll(1)}
              disabled={atEnd}
              aria-label="Show more readers"
              className="btn-press grid place-items-center size-10 rounded-full bg-white text-[#1b1a17] disabled:bg-white/10 disabled:text-h-on-ink-muted"
            >
              <ArrowRight size={16} strokeWidth={1.75} aria-hidden />
            </button>
          </div>
        </div>
      </div>

      <div
        ref={rowRef}
        role="region"
        aria-label="Reader types"
        tabIndex={0}
        className="reader-row mt-8 flex gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory scroll-px-6 sm:scroll-px-10 px-6 sm:px-10"
      >
        <div className="snap-start shrink-0 w-[250px] sm:w-[270px] rounded-[12px] bg-h-card text-h-text p-6 flex flex-col items-center text-center">
          <p className="font-editorial text-[40px] leading-none tracking-[-0.02em]">EPUB + PDF</p>
          <p className="mt-2 text-[12.5px] text-h-muted">Open any book or document without DRM</p>
          <Doodle name="levitate" className="mt-auto pt-5 w-full h-auto" />
        </div>
        {READERS.map(r => (
          <article key={r.title} data-card className="snap-start shrink-0 w-[260px] sm:w-[290px] min-h-[320px] rounded-[12px] bg-white/[0.06] p-6 flex flex-col">
            <Doodle name={r.doodle} light className="h-[120px] w-auto self-start" />
            <h3 className="mt-auto pt-6 font-editorial text-[22px] leading-tight">{r.title}</h3>
            <p className="mt-2 text-[13.5px] leading-[1.6] text-h-on-ink-muted">{r.body}</p>
          </article>
        ))}
      </div>

      <div className="mt-8 mx-6 sm:mx-10 grid gap-1" style={{ gridTemplateColumns: `repeat(${segments}, 1fr)` }} aria-hidden>
        {Array.from({ length: segments }, (_, i) => (
          <span key={i} className={`h-[2px] rounded-full transition-colors duration-300 ${i === active ? 'bg-h-on-ink' : 'bg-white/15'}`} />
        ))}
      </div>
    </div>
  );
}
