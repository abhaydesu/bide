import { useEffect, useRef, type ReactNode } from 'react';

/** Fades its content up once, the first time it scrolls into view. */
export function Reveal({
  children,
  className = '',
  delay = 0,
  as: Tag = 'div',
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  as?: 'div' | 'section' | 'li' | 'header';
}) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      entries => {
        if (entries.some(e => e.isIntersecting)) {
          el.dataset.in = '';
          io.disconnect();
        }
      },
      { rootMargin: '0px 0px -8% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <Tag
      ref={ref as never}
      className={`reveal ${className}`}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </Tag>
  );
}

/** Section title on the left, a short line of context on the right. */
export function SectionHead({ title, aside, id }: { title: ReactNode; aside: ReactNode; id?: string }) {
  return (
    <Reveal as="header" className="grid md:grid-cols-2 gap-x-10 gap-y-4 items-end">
      <h2 id={id} className="h2 max-w-[16ch]">{title}</h2>
      <p className="text-[14px] leading-[1.6] text-h-muted max-w-[40ch] md:justify-self-end">{aside}</p>
    </Reveal>
  );
}

/** Centred variant: a title with a short line underneath. */
export function CenteredHead({ title, sub, id }: { title: ReactNode; sub: ReactNode; id?: string }) {
  return (
    <Reveal as="header" className="text-center">
      <h2 id={id} className="h2">{title}</h2>
      <p className="mt-3 mx-auto max-w-[44ch] text-[14px] leading-[1.6] text-h-muted">{sub}</p>
    </Reveal>
  );
}
