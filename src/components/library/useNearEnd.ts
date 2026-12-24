import { useEffect, useRef } from 'react';

/** Calls back while the end of a long list is close to the screen. `length` is how much of it is there already. */
export function useNearEnd(length: number, more: () => void) {
  const end = useRef<HTMLDivElement>(null);
  const latest = useRef(more);
  latest.current = more;
  useEffect(() => {
    if (!end.current) return;
    // Watching afresh each time asks again right away, for when what was added didn't fill the screen.
    const observer = new IntersectionObserver(([e]) => { if (e.isIntersecting) latest.current(); }, { rootMargin: '1500px 0px' });
    observer.observe(end.current);
    return () => observer.disconnect();
  }, [length]);
  return end;
}
