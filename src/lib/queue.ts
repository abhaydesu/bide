/**
 * Runs tasks one after another, so a read and the write that follows it can't be split by someone else's.
 * Every tab that uses the same name waits its turn too, in browsers with locks, which is all of them since 2022.
 */
export function createQueue(name: string) {
  let last: Promise<unknown> = Promise.resolve();
  const alone = <T>(task: () => Promise<T>): Promise<T> =>
    (navigator.locks ? (navigator.locks.request(name, task) as Promise<T>) : task());
  return <T>(task: () => Promise<T>): Promise<T> => {
    const next = last.then(() => alone(task));
    last = next.catch(() => {});
    return next;
  };
}
