import type { ReactNode } from 'react';
import { timeSpent } from '../../lib/stats';
import './bars.css';

export interface Bar {
  key: string;
  minutes: number;
  /** What it's called when it's pointed at. */
  name: string;
  label?: ReactNode;
  strong?: boolean;
}

/** Time as upright bars. Each says its own when pointed at, held or read aloud. */
export function Bars({ bars, label, thin }: { bars: Bar[]; label: string; thin?: boolean }) {
  const most = Math.max(...bars.map(b => b.minutes), 1);
  return (
    <ul className="bars" aria-label={label} data-thin={thin || undefined}>
      {bars.map(({ key, minutes, name, label: under, strong }) => {
        const says = `${name}, ${minutes ? timeSpent(minutes) : 'no reading'}`;
        return (
          <li key={key} data-strong={strong || undefined}>
            <div data-tip={says}><span style={{ height: `${(minutes / most) * 100}%` }} data-none={!minutes || undefined} /></div>
            <span className="l-hidden">{says}</span>
            <small aria-hidden>{under}</small>
          </li>
        );
      })}
    </ul>
  );
}
