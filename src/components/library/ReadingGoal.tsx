import { useEffect, useState } from 'react';
import { plural } from '../../lib/books';
import { getManualFinishedCount, getReadingGoal, setManualFinishedCount, setReadingGoal } from '../../lib/storage';

const DAY = 86_400_000;

function pace(goal: number, finished: number) {
  const left = goal - finished;
  if (left <= 0) return finished > goal ? `That’s ${finished - goal} more than you planned.` : 'You did it. Anything else is a bonus.';
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 1).getTime();
  const end = new Date(now.getFullYear() + 1, 0, 1).getTime();
  const daysLeft = Math.max(1, Math.ceil((end - now.getTime()) / DAY));
  if (daysLeft < 45) return `${left} to go, with ${plural(daysLeft, 'day')} left this year.`;
  const onTrack = finished >= (goal * (now.getTime() - start)) / (end - start);
  const monthly = left / (daysLeft / 30.4);
  const rate = monthly > 4 ? `${(left / (daysLeft / 7)).toFixed(1)} a week` : `${monthly.toFixed(1)} a month`;
  return onTrack ? `You’re on pace. About ${rate} gets you there.` : `A little behind. About ${rate} gets you there.`;
}

/** Books to finish this year. Finished can include books read somewhere else. */
export function ReadingGoal({ finishedHere }: { finishedHere: number }) {
  const [goal, setGoal] = useState<number | null>(null);
  const [elsewhere, setElsewhere] = useState(0);
  const [editing, setEditing] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const finished = finishedHere + elsewhere;

  useEffect(() => {
    Promise.all([getReadingGoal(), getManualFinishedCount()]).then(([g, m]) => {
      setGoal(g);
      setElsewhere(m);
      setLoaded(true);
    });
  }, []);

  const save = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const nextGoal = parseInt(String(form.get('goal')), 10);
    const nextFinished = parseInt(String(form.get('finished')), 10);
    if (nextGoal > 0) {
      setGoal(nextGoal);
      await setReadingGoal(nextGoal);
    }
    if (nextFinished >= 0) {
      const extra = Math.max(0, nextFinished - finishedHere);
      setElsewhere(extra);
      await setManualFinishedCount(extra);
    }
    setEditing(false);
  };

  return (
    <article className="l-panel l-panel-notes lib-goal">
      <h2>This year’s goal</h2>
      {!loaded ? null : goal && !editing ? (
        <>
          <p>{pace(goal, finished)}</p>
          <div className="lib-goal-count">
            <p><strong>{finished}</strong> of {plural(goal, 'book')}</p>
            <div className="l-goal"><span style={{ width: `${Math.min(100, (finished / goal) * 100)}%` }} /></div>
          </div>
          <button type="button" className="l-btn-quiet" onClick={() => setEditing(true)}>Change goal</button>
        </>
      ) : (
        <>
          <p>How many books would you like to finish this year?</p>
          <form
            onSubmit={save}
            onKeyDown={e => {
              if (e.key === 'Escape' && goal) setEditing(false);
            }}
          >
            <label className="lib-field">Books this year<input name="goal" type="number" min={1} max={999} inputMode="numeric" required defaultValue={goal ?? ''} placeholder="12" autoFocus={editing} /></label>
            <label className="lib-field">Finished so far<input name="finished" type="number" min={finishedHere} max={999} inputMode="numeric" defaultValue={finished} /></label>
            <div className="lib-dialog-actions">
              {goal && <button type="button" className="l-btn-quiet" onClick={() => setEditing(false)}>Cancel</button>}
              <button type="submit" className="l-btn">{goal ? 'Save' : 'Set goal'}</button>
            </div>
          </form>
        </>
      )}
    </article>
  );
}
