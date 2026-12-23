import { useMemo, useState, type ReactNode } from 'react';
import { BookCheck, ChevronDown, Clock, Flame, Pen, Quill, Sun, type Icon } from '../common/icons';
import { plural } from '../../lib/books';
import type { ReadingLog } from '../../lib/reading-log';
import { dayKey, pace, runFigure, runs, yearOf, type Activity } from '../../lib/reading-year';
import { comparedWithBefore, lastWeek, shortNumber, timeSpent, wordsOn } from '../../lib/stats';
import { IconButton } from '../common/IconButton';
import { ON_PAGE } from '../landing/cast';
import { Sprite } from '../landing/Sprite';
import { Bars } from './Bars';
import { useGoal } from './useGoal';

interface GoalFormProps {
  goal: number;
  finished: number;
  finishedHere: number;
  onSave: (goal: number, finished: number) => void;
  onCancel: () => void;
}

/** The goal, said in one sentence. */
function GoalForm({ goal, finished, finishedHere, onSave, onCancel }: GoalFormProps) {
  return (
    <form
      className="lib-goal"
      onSubmit={e => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        onSave(Number(form.get('goal')), Number(form.get('finished')));
      }}
      onKeyDown={e => e.key === 'Escape' && onCancel()}
    >
      <p>
        I’d like to finish <input name="goal" aria-label="Books this year" type="number" inputMode="numeric" min={1} max={999} required defaultValue={goal} autoFocus onFocus={e => e.target.select()} /> books
        this year. So far I’ve finished <input name="finished" aria-label="Finished so far" type="number" inputMode="numeric" min={finishedHere} max={999} required defaultValue={finished} />.
      </p>
      <div>
        <button type="submit" className="l-btn">Save goal</button>
        <button type="button" className="l-btn-quiet" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

const longDate = (date: Date) => date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

const Figure = ({ icon: Icon, value, children }: { icon: Icon; value: ReactNode; children: ReactNode }) => (
  <p><Icon size={22} /><strong>{value}</strong> <span>{children}</span></p>
);

interface Props {
  activity: Activity;
  log: ReadingLog;
  finishedHere: number;
  onShowYear: () => void;
}

/** How the reading is going now: the days in a row, today, the year's goal and the last seven days. */
export function Lately({ activity, log, finishedHere, onShowYear }: Props) {
  const [editing, setEditing] = useState(false);
  const { goal, finished, save } = useGoal(finishedHere);
  const daysRead = useMemo(() => yearOf(activity, new Date().getFullYear()).daysRead, [activity]);
  const run = runFigure(useMemo(() => runs(activity), [activity]));
  const week = useMemo(() => lastWeek(activity), [activity]);
  const longest = Math.max(...week.days.map(d => d.minutes));
  const compared = comparedWithBefore(week);
  const today = dayKey(new Date());
  const countsWords = Object.keys(log).length > 0;

  return (
    <section className="lib-lately" aria-label="Your reading">
      <header>
        <h2>Your reading</h2>
        {daysRead > 0 && <button type="button" onClick={onShowYear}>This year<ChevronDown size={16} /></button>}
      </header>
      {editing ? (
        <GoalForm
          goal={goal ?? 12}
          finished={finished}
          finishedHere={finishedHere}
          onSave={async (next, done) => { await save(next, done); setEditing(false); }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <div className="lib-figures" data-ready={goal !== undefined || undefined}>
          <Figure icon={Flame} value={run.value}>{run.label}</Figure>
          <Figure icon={Clock} value={Math.ceil(activity[today] ?? 0)}>min today</Figure>
          {countsWords
            ? <Figure icon={Quill} value={shortNumber(wordsOn(log, today))}>words today</Figure>
            : <Figure icon={Sun} value={daysRead}>{daysRead === 1 ? 'day this year' : 'days this year'}</Figure>}
          <Figure icon={BookCheck} value={finished}>{goal ? `of ${plural(goal, 'book')}` : finished === 1 ? 'book finished' : 'books finished'}</Figure>
          {goal ? (
            <div className="lib-goal-line">
              <div className="l-goal"><span style={{ width: `${Math.min(100, (finished / goal) * 100)}%` }} /></div>
              <p>{pace(goal, finished)}</p>
              <IconButton label="Change goal" icon={Pen} size={16} onClick={() => setEditing(true)} />
            </div>
          ) : (
            <button type="button" className="lib-goal-set" onClick={() => setEditing(true)}>Set a goal for the year</button>
          )}
        </div>
      )}
      <p className="lib-week">
        {week.minutes ? <><strong>{timeSpent(week.minutes)}</strong> in the last seven days{compared && `, ${compared}`}</> : 'Read a little today and it will show up here.'}
      </p>
      <Bars
        label="Time read in the last seven days"
        bars={week.days.map(d => ({
          key: d.key,
          minutes: d.minutes,
          name: d.today ? 'Today' : longDate(d.date),
          label: d.today ? 'Today' : d.date.toLocaleDateString(undefined, { weekday: 'short' }),
          strong: d.today || (d.minutes > 0 && d.minutes === longest),
        }))}
      />
      <Sprite pose="sit" look={ON_PAGE.straw} height={64} seed={5} className="lib-lately-reader" />
    </section>
  );
}
