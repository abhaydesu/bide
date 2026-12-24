import { useLayoutEffect, useState, type CSSProperties, type RefObject } from 'react';
import type { Box } from '../stage';

const SPACE = 12;

/** Puts something just above a place on the page, or below it when there's no room. `showing` is what's in it now. */
export function useBeside(ref: RefObject<HTMLElement | null>, box: Box, showing?: string, space = SPACE): CSSProperties {
  const [at, setAt] = useState<{ left: number; top: number }>();
  useLayoutEffect(() => {
    const el = ref.current!;
    const place = () => {
      const { offsetWidth: w, offsetHeight: h } = el;
      const left = Math.min(Math.max(SPACE, box.left + box.width / 2 - w / 2), innerWidth - w - SPACE);
      const above = box.top - h - space;
      const below = box.top + box.height + space;
      const top = above > SPACE ? above : below + h < innerHeight - SPACE ? below : Math.max(SPACE, innerHeight - h - 80);
      setAt({ left, top });
    };
    place();
    // A definition arriving makes it taller.
    const observer = new ResizeObserver(place);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, box, showing, space]);
  return at ?? { visibility: 'hidden' };
}
