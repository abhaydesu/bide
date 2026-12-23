import { useEffect, type RefObject } from 'react';

/** Marks each "data-arrive" element the first time it scrolls into view. What happens then is up to the styles. */
export function useArrivals(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      for (const { isIntersecting, boundingClientRect, target } of entries) {
        if (!isIntersecting && boundingClientRect.top > 0) continue;
        (target as HTMLElement).dataset.arrived = '';
        observer.unobserve(target);
      }
    }, { rootMargin: '0px 0px -12% 0px' });
    root.current!.querySelectorAll('[data-arrive]').forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, [root]);
}
