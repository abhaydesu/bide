import type { Icon } from '../common/icons';
import type { ConnectionState } from '../../lib/connection';
import { timeAgo } from '../../lib/books';

interface Props {
  icon: Icon;
  title: string;
  state: Exclude<ConnectionState, { status: 'off' }>;
  /** What to add once everything's up to date. */
  detail?: string;
  /** What helps when there's trouble. */
  fix: { label: string; run: () => void };
  onWake?: () => void;
  onRun: () => void;
  stop: string;
  onStop: () => void;
}

/** Something bide keeps up to date outside itself: how it's going, and what can be done about it. */
export function ConnectionRow({ icon: Icon, title, state, detail, fix, onWake, onRun, stop, onStop }: Props) {
  const { status } = state;
  const words = status === 'asleep' ? 'Your browser wants you to allow this folder again.'
    : status === 'syncing' ? 'Working on it…'
      : status === 'trouble' ? state.message
        : `Up to date${state.at ? `, checked ${timeAgo(state.at)}` : ''}.${detail ? ` ${detail}` : ''}`;
  return (
    <div className="lib-sync" data-status={status}>
      <Icon size={20} />
      <div>
        <strong>{title}</strong>
        <p role="status">{words}</p>
        <div>
          {status === 'asleep' && <button type="button" className="l-btn-quiet" onClick={onWake}>Allow</button>}
          {status === 'trouble' && <button type="button" className="l-btn-quiet" onClick={fix.run}>{fix.label}</button>}
          {(status === 'on' || status === 'syncing') && <button type="button" className="l-btn-quiet" disabled={status === 'syncing'} onClick={onRun}>Sync now</button>}
          <button type="button" className="l-btn-quiet" onClick={onStop}>{stop}</button>
        </div>
      </div>
    </div>
  );
}
