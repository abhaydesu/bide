import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../ThemeProvider';
import { Doodle, Underline } from './doodles';
import { useOpenBooks } from './useOpenBooks';
import { NAV } from './nav';

const STATS = [
  { value: '$0', label: 'No trial, no ads' },
  { value: '0', label: 'Accounts to make' },
  { value: '100%', label: 'Stays on your device' },
];

function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
      className={`btn-press grid place-items-center w-9 h-9 rounded-full ${className}`}
    >
      {theme === 'dark' ? <Sun size={15} strokeWidth={1.75} /> : <Moon size={15} strokeWidth={1.75} />}
    </button>
  );
}

function NavLinks({ className = '' }: { className?: string }) {
  return (
    <nav aria-label="Main" className={`items-center gap-0.5 p-1 rounded-full ${className}`}>
      <a href="#top" className="nav-pill inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] bg-white/12 text-white">
        <span aria-hidden className="w-1 h-1 rounded-full bg-white" />
        Home
      </a>
      {NAV.map(n => (
        <a key={n.href} href={n.href} className="nav-pill px-3 py-1.5 text-[12.5px] text-white/75">
          {n.label}
        </a>
      ))}
    </nav>
  );
}

/** A compact nav that floats in once the hero has scrolled away. */
function FloatingNav({ visible }: { visible: boolean }) {
  return (
    <div className="floating-nav fixed top-3 inset-x-0 z-50 flex justify-center px-3 pointer-events-none" data-visible={visible || undefined}>
      <div className="pointer-events-auto flex items-center gap-1 h-12 pl-4 pr-1.5 rounded-full bg-[#1d1c1a]/90 text-white backdrop-blur-xl shadow-[0_10px_30px_-10px_rgba(0,0,0,0.45)] ring-1 ring-white/10">
        <a href="#top" className="font-editorial text-[18px] mr-2">lexiq</a>
        <span className="hidden sm:flex items-center">
          {NAV.map(n => (
            <a key={n.href} href={n.href} className="nav-pill px-3 py-1.5 text-[12.5px] text-white/70">
              {n.label}
            </a>
          ))}
        </span>
        <ThemeToggle className="text-white/70 hover:text-white" />
        <Link to="/library" className="btn-press inline-flex items-center h-9 px-4 rounded-full bg-white text-[#1b1a17] text-[12.5px] font-medium">
          Open library
        </Link>
      </div>
    </div>
  );
}

export function Hero() {
  const { inputProps, pick, openFiles, status, busy } = useOpenBooks();
  const [dragging, setDragging] = useState(false);
  const [scrolledPast, setScrolledPast] = useState(false);
  const heroRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = heroRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setScrolledPast(!e.isIntersecting), { rootMargin: '-120px 0px 0px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:inline-flex focus:items-center focus:h-10 focus:px-4 focus:rounded-full focus:bg-white focus:text-[#1b1a17] focus:text-[13px] focus:font-medium"
      >
        Skip to content
      </a>
      <FloatingNav visible={scrolledPast} />
      <section
        id="top"
        ref={heroRef}
        aria-labelledby="hero-title"
        className="hero-room relative isolate overflow-hidden text-white min-h-[clamp(620px,92vh,800px)] flex flex-col"
        onDragOver={e => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={e => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false);
        }}
        onDrop={e => {
          e.preventDefault();
          setDragging(false);
          void openFiles(Array.from(e.dataTransfer.files));
        }}
      >
        <input {...inputProps} />
        <picture aria-hidden className="absolute inset-0 -z-10">
          <source media="(max-width: 767px)" srcSet="/hero-bg-mobile.jpg" />
          <img src="/hero-bg.jpg" alt="" fetchPriority="high" decoding="async" className="hero-bg h-full w-full object-cover" />
        </picture>
        <div aria-hidden className="hero-scrim absolute inset-0 -z-10" />
        <div aria-hidden className="hero-grain absolute inset-0 -z-10" />

        {/* Nav */}
        <header className="relative z-10 grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 sm:px-6 lg:px-10 pt-4">
          <NavLinks className="hidden md:flex justify-self-start glass" />
          <a href="#top" className="col-start-1 md:col-start-2 justify-self-start md:justify-self-center font-editorial text-[22px] tracking-[-0.01em]">
            lexiq
          </a>
          <div className="col-start-3 justify-self-end flex items-center gap-1.5">
            <ThemeToggle className="glass" />
            <Link to="/library" className="btn-press inline-flex items-center h-9 px-4 rounded-full bg-[#141312] ring-1 ring-white/10 text-[12.5px] font-medium">
              Open library
            </Link>
          </div>
        </header>

        {/* Body */}
        <div className="relative flex-1 grid lg:grid-cols-[1fr_210px] gap-8 px-5 sm:px-8 lg:px-10 pt-10 lg:pt-12 pb-8 lg:pb-10">
          <div className="flex flex-col justify-between gap-8 min-w-0">
            <h1 id="hero-title" className="hero-title text-[clamp(2.75rem,5.6vw,4.6rem)] leading-[1.02] tracking-[-0.025em] max-w-[10ch]">
              Read freely, keep every <Underline>highlight.</Underline>
            </h1>

            <div className="hero-doodle pointer-events-none mx-auto w-[min(70%,300px)] lg:absolute lg:left-1/2 lg:top-1/2 lg:-translate-x-1/2 lg:-translate-y-[46%] lg:w-[250px] xl:w-[clamp(300px,27vw,400px)]">
              <Doodle name="reading" light priority className="w-full h-auto" />
            </div>

            <div className="max-w-[360px]">
              <p className="text-[14.5px] leading-[1.6] text-white/80">
                Lexiq is a free EPUB and PDF reader that runs in your browser. No sign-up and no uploads: your books and notes
                stay on your device.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => pick()}
                  disabled={busy}
                  className="btn-press inline-flex items-center h-10 px-5 rounded-full bg-white text-[#1b1a17] text-[13px] font-medium disabled:opacity-70"
                >
                  {busy ? 'Opening…' : 'Open a book'}
                </button>
                <a href="#try-it" className="btn-press inline-flex items-center h-10 px-4 rounded-full text-[13px] text-white/80 hover:text-white">
                  Try the demo first
                </a>
              </div>
              <p className="mt-3 text-[12px] text-white/50" aria-live="polite">
                {status.kind === 'error' ? status.message : status.kind === 'busy' ? `Adding ${status.name}…` : 'Free, and it opens in seconds. You can also drop a file here.'}
              </p>
            </div>
          </div>

          {/* Stats panel */}
          <dl className="stats-panel grid grid-cols-3 lg:grid-cols-1 lg:grid-rows-3 rounded-[14px] self-end lg:self-stretch lg:mt-4">
            {STATS.map(s => (
              <div key={s.label} className="px-3 py-5 lg:py-0 flex flex-col items-center justify-center text-center">
                <dt className="sr-only">{s.label}</dt>
                <dd className="font-editorial text-[clamp(1.5rem,2.8vw,2.25rem)] leading-none tabular-nums">{s.value}</dd>
                <dd className="mt-2 text-[11.5px] leading-tight text-white/60">{s.label}</dd>
              </div>
            ))}
          </dl>
        </div>

        {dragging && (
          <div className="absolute inset-0 z-20 grid place-items-center bg-black/60 backdrop-blur-sm">
            <p className="font-editorial text-[28px]">Drop to start reading</p>
          </div>
        )}
      </section>
    </>
  );
}
