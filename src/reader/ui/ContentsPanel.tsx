import { useEffect, useRef } from 'react';
import type { Chapter } from '../stage';
import { Panel } from './Panel';

interface Props {
  chapters: Chapter[];
  current?: number;
  onGo: (target: string | number) => void;
  onClose: () => void;
}

export function ContentsPanel({ chapters, current, onGo, onClose }: Props) {
  const here = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    here.current?.scrollIntoView({ block: 'center' });
  }, []);

  const list = (items: Chapter[], depth = 0) => (
    <ol>
      {items.map(c => (
        <li key={c.id}>
          <button
            type="button"
            ref={c.id === current ? here : undefined}
            data-autofocus={c.id === current || undefined}
            aria-current={c.id === current ? 'location' : undefined}
            style={{ paddingInlineStart: 24 + depth * 18 }}
            onClick={() => onGo(c.target)}
          >
            {c.label}
            {typeof c.target === 'number' && <span>{c.target}</span>}
          </button>
          {c.children.length > 0 && list(c.children, depth + 1)}
        </li>
      ))}
    </ol>
  );

  return (
    <Panel title="Contents" onClose={onClose}>
      {chapters.length ? <nav aria-label="Chapters" className="rdr-contents">{list(chapters)}</nav> : <p className="rdr-empty">This book doesn’t list its chapters. Search it, or drag along the bottom of the page.</p>}
    </Panel>
  );
}
