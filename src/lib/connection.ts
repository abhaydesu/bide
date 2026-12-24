/** How it's going with something outside bide: a folder, Dropbox, Readwise. */
export type ConnectionState =
  | { status: 'off' }
  /** Chosen, but the browser wants a click before letting us back in. */
  | { status: 'asleep'; folder: string }
  | { status: 'syncing' | 'on'; folder: string; at?: number; waiting?: number; leftAlone?: number }
  | { status: 'trouble'; folder: string; message: string };

/** Something that's kept up to date, one run at a time, and can be watched. */
export abstract class Connection {
  #state: ConnectionState = { status: 'off' };
  #watchers = new Set<() => void>();
  #running: Promise<void> | null = null;

  get state() { return this.#state; }

  /** Calls back whenever the state changes. */
  subscribe = (watch: () => void) => {
    this.#watchers.add(watch);
    return () => { this.#watchers.delete(watch); };
  };

  protected set(state: ConnectionState) {
    this.#state = state;
    this.#watchers.forEach(watch => watch());
  }

  run(): Promise<void> {
    this.#running ??= this.work().finally(() => { this.#running = null; });
    return this.#running;
  }

  protected finished = async () => { await this.#running; };
  protected abstract work(): Promise<void>;
}

/** Runs a task unless another tab is already at it. */
export async function oneTabAtATime<T>(name: string, task: () => Promise<T>): Promise<T | null> {
  if (!navigator.locks) return task();
  return navigator.locks.request(name, { ifAvailable: true }, lock => (lock ? task() : null));
}
