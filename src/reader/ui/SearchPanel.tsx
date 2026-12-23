import { useEffect, useRef, useState, type RefObject } from 'react';
import { Search } from '../../components/common/icons';
import { plural } from '../../lib/books';
import type { SearchGroup, StageHandle } from '../stage';
import { Panel } from './Panel';

const ENOUGH = 500;
const WAIT_FOR_TYPING = 250;

interface Props {
  stage: RefObject<StageHandle | null>;
  query: string;
  onQuery: (query: string) => void;
  onGo: (target: string | number) => void;
  onClose: () => void;
}

export function SearchPanel({ stage, query, onQuery, onGo, onClose }: Props) {
  const [groups, setGroups] = useState<SearchGroup[]>([]);
  const [state, setState] = useState<'idle' | 'looking' | 'done' | 'failed'>('idle');
  const body = useRef<HTMLDivElement>(null);
  const total = groups.reduce((n, g) => n + g.hits.length, 0);

  useEffect(() => {
    const text = query.trim();
    const stop = new AbortController();
    stage.current?.showHits(text.length > 1 ? text : '');
    if (text.length < 2) {
      setGroups([]);
      setState('idle');
      return;
    }
    const timer = setTimeout(async () => {
      setState('looking');
      let found: SearchGroup[] = [];
      let count = 0;
      let shown = 0;
      try {
        for await (const group of stage.current!.search(text, stop.signal)) {
          const last = found.at(-1);
          found = last?.label === group.label ? [...found.slice(0, -1), { ...last, hits: [...last.hits, ...group.hits] }] : [...found, group];
          count += group.hits.length;
          // The first results straight away, then in batches.
          if (count < 20 || performance.now() - shown > 200) {
            setGroups(found);
            shown = performance.now();
          }
          if (count >= ENOUGH) break;
        }
        if (stop.signal.aborted) return;
        setGroups(found);
        setState('done');
      } catch (err) {
        console.error('Search failed:', err);
        if (!stop.signal.aborted) setState('failed');
      }
    }, WAIT_FOR_TYPING);
    return () => {
      stop.abort();
      clearTimeout(timer);
    };
  }, [query, stage]);

  // Up and down move through the results.
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const items = [...body.current!.querySelectorAll<HTMLElement>('input, .rdr-hit')];
    const next = items[items.indexOf(document.activeElement as HTMLElement) + (e.key === 'ArrowDown' ? 1 : -1)];
    if (next) {
      e.preventDefault();
      next.focus();
    }
  };

  const status = { idle: '', looking: total ? `${plural(total, 'result')} so far…` : 'Looking…', failed: 'Search stopped working. Close the book and open it again.', done: '' }[state]
    || (state === 'done' ? (total ? (total >= ENOUGH ? `The first ${total} results` : plural(total, 'result')) : 'Nothing found. Try fewer or different words.') : '');

  return (
    <Panel title="Search" onClose={onClose}>
      <div ref={body} className="rdr-search" onKeyDown={onKeyDown}>
        <form role="search" onSubmit={e => { e.preventDefault(); body.current?.querySelector<HTMLElement>('.rdr-hit')?.click(); }}>
          <Search size={18} />
          <input data-autofocus type="search" enterKeyHint="search" autoComplete="off" spellCheck={false} aria-label="Search this book" placeholder="A word or phrase" value={query} onChange={e => onQuery(e.target.value)} />
        </form>
        <p role="status">{status}</p>
        {groups.map(g => (
          <section key={g.label}>
            {g.label && <h3>{g.label}</h3>}
            <ul>
              {g.hits.map((h, i) => (
                <li key={i}><button type="button" className="rdr-hit" onClick={() => onGo(h.target)}>{h.before}<mark>{h.match}</mark>{h.after}</button></li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Panel>
  );
}
