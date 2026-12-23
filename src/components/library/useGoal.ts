import { useEffect, useState } from 'react';
import { getManualFinishedCount, getReadingGoal, getReadingGoalSetAt, setManualFinishedCount, setReadingGoal } from '../../lib/storage';

/** Books to finish this year. Finished can include books read somewhere else. */
export function useGoal(finishedHere: number) {
  /** Undefined until it's known whether there is one. */
  const [goal, setGoal] = useState<number | null>();
  const [elsewhere, setElsewhere] = useState(0);

  useEffect(() => {
    void Promise.all([getReadingGoal(), getManualFinishedCount(), getReadingGoalSetAt()]).then(([g, count, setAt]) => {
      // Books read elsewhere last year don't count towards this one.
      setElsewhere(setAt && new Date(setAt).getFullYear() < new Date().getFullYear() ? 0 : count);
      setGoal(g);
    });
  }, []);

  const save = async (next: number, finished: number) => {
    const extra = Math.max(0, finished - finishedHere);
    await Promise.all([setReadingGoal(next), setManualFinishedCount(extra)]);
    setGoal(next);
    setElsewhere(extra);
  };
  return { goal, finished: finishedHere + elsewhere, save };
}
