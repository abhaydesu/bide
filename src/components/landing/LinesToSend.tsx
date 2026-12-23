import { useEffect, useRef, useState } from 'react';
import { CARD, CARD_STYLES, drawQuoteCard } from '../../reader/logic/quote-card';
import { wordsOf, type DemoHighlight } from './passage';

// Back to front.
const STYLES = ['cliff', 'night', 'poppies'].map(id => CARD_STYLES.find(s => s.id === id)!);
const FALLBACK = 'Time is but the stream I go a-fishing in.';

const quiet = () => new Promise<unknown>(resolve => ('requestIdleCallback' in window ? requestIdleCallback(resolve, { timeout: 400 }) : setTimeout(resolve, 30)));

/** Real quote cards, made from whatever the visitor marked last in the demo. */
export function LinesToSend({ highlights }: { highlights: DemoHighlight[] }) {
  const root = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [ready, setReady] = useState(false);
  const text = highlights.length ? wordsOf(highlights.at(-1)!) : FALLBACK;

  useEffect(() => {
    const observer = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      setNear(true);
      observer.disconnect();
    }, { rootMargin: '1200px' });
    observer.observe(root.current!);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!near) return;
    let stopped = false;
    const draw = async () => {
      // One at a time, in quiet moments. All three at once would make the page stutter mid-scroll.
      for (const [i, canvas] of [...root.current!.querySelectorAll('canvas')].entries()) {
        await quiet();
        if (stopped) return;
        await drawQuoteCard(canvas, { text, title: 'Walden', author: 'Henry David Thoreau' }, STYLES[i]);
      }
      if (!stopped) setReady(true);
    };
    draw().catch(err => console.warn('Couldn’t draw the quote cards:', err));
    return () => { stopped = true; };
  }, [near, text]);

  return (
    <section className="l-send">
      <div data-arrive>
        <h2>Some lines deserve a painting</h2>
        <p>Turn a sentence into a small painting and send it to someone. This is the last line you marked in the page above.</p>
      </div>
      <div ref={root} className="l-send-cards" data-arrive="fan" data-ready={ready || undefined} role="img" aria-label={`Three quote cards on paintings by Monet, reading “${text}”`}>
        {STYLES.map(s => <canvas key={s.id} width={CARD.width} height={CARD.height} />)}
      </div>
    </section>
  );
}
