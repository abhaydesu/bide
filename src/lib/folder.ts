import localforage from 'localforage';
import { syncWith, type SyncFolder } from './sync';

// Choosing folders is in Chrome and Edge on computers. TypeScript doesn't know these parts yet.
declare global {
  interface Window {
    showDirectoryPicker?: (options?: { id?: string; mode?: 'read' | 'readwrite'; startIn?: string }) => Promise<FileSystemDirectoryHandle>;
  }
  interface FileSystemHandle {
    queryPermission: (options: { mode: 'readwrite' }) => Promise<PermissionState>;
    requestPermission: (options: { mode: 'readwrite' }) => Promise<PermissionState>;
  }
}

const FOLDER_KEY = 'bide_sync_folder';
const DEVICE_KEY = 'bide_sync_device';
const WRITE = { mode: 'readwrite' } as const;

const isMissing = (err: unknown) => (err as DOMException)?.name === 'NotFoundError';

/** Lets syncWith work on a folder on this computer. */
function folderFrom(root: FileSystemDirectoryHandle): SyncFolder {
  const locate = async (path: string, create = false) => {
    const parts = path.split('/');
    const name = parts.pop()!;
    let directory = root;
    for (const part of parts) directory = await directory.getDirectoryHandle(part, { create });
    return { directory, name };
  };
  return {
    list: async path => {
      const names: string[] = [];
      try {
        const directory = path ? await root.getDirectoryHandle(path) : root;
        for await (const [name, handle] of directory.entries()) if (handle.kind === 'file') names.push(name);
      } catch (err) {
        if (!path || !isMissing(err)) throw err; // "books" may not be there yet, but the folder itself has to be
      }
      return names;
    },
    read: async path => {
      try {
        const { directory, name } = await locate(path);
        return await (await directory.getFileHandle(name)).getFile();
      } catch (err) {
        if (isMissing(err)) return null;
        throw err;
      }
    },
    write: async (path, data) => {
      const { directory, name } = await locate(path, true);
      // The browser writes to a temporary file, and only replaces the real one once everything's there.
      const writer = await (await directory.getFileHandle(name, { create: true })).createWritable();
      try {
        await writer.write(data);
        await writer.close();
      } catch (err) {
        await writer.abort().catch(() => {});
        throw err;
      }
    },
    remove: async path => {
      const { directory, name } = await locate(path);
      await directory.removeEntry(name);
    },
  };
}

export type SyncState =
  | { status: 'off' }
  /** Chosen, but the browser wants a click before letting us back in. */
  | { status: 'asleep'; folder: string }
  | { status: 'syncing' | 'on'; folder: string; at?: number; waiting?: number }
  | { status: 'trouble'; folder: string; message: string };

const explain = (err: unknown) => {
  const name = (err as DOMException)?.name;
  if (name === 'NotFoundError') return 'The folder isn’t there anymore. Choose it again if it moved.';
  if (name === 'QuotaExceededError') return 'There’s no room left on this disk.';
  return 'The folder couldn’t be read. Bide will try again the next time you open it.';
};

/** Keeps the library in step with a folder. One for the whole app, see "folderSync". */
export class FolderSync {
  #state: SyncState = { status: 'off' };
  #folder: FileSystemDirectoryHandle | null = null;
  #watchers = new Set<() => void>();
  #changed = new Set<() => void>();
  #running: Promise<void> | null = null;

  get state() { return this.#state; }

  /** Calls back whenever the state changes. */
  subscribe = (watch: () => void) => {
    this.#watchers.add(watch);
    return () => { this.#watchers.delete(watch); };
  };

  /** Calls back when something arrived from another device. */
  onChange = (react: () => void) => {
    this.#changed.add(react);
    return () => { this.#changed.delete(react); };
  };

  #set(state: SyncState) {
    this.#state = state;
    this.#watchers.forEach(watch => watch());
  }

  /** Picks up the folder chosen last time. */
  async start() {
    if (this.#folder) return this.run();
    this.#folder = await localforage.getItem<FileSystemDirectoryHandle>(FOLDER_KEY);
    if (!this.#folder) return;
    if ((await this.#folder.queryPermission(WRITE)) === 'granted') await this.run();
    else this.#set({ status: 'asleep', folder: this.#folder.name });
  }

  async connect(folder: FileSystemDirectoryHandle) {
    this.#folder = folder;
    // Forgetting it means choosing it again next time, which is no reason not to sync now.
    await localforage.setItem(FOLDER_KEY, folder).catch(err => console.error('Couldn’t remember the folder:', err));
    await this.run();
  }

  /** Asks to be let back in. Has to come from a click. */
  async wake() {
    if (this.#folder && (await this.#folder.requestPermission(WRITE)) === 'granted') await this.run();
  }

  async disconnect() {
    await this.#running;
    this.#folder = null;
    await localforage.removeItem(FOLDER_KEY);
    this.#set({ status: 'off' });
  }

  run(): Promise<void> {
    this.#running ??= this.#sync().finally(() => { this.#running = null; });
    return this.#running;
  }

  async #sync() {
    const folder = this.#folder;
    if (!folder) return;
    try {
      if ((await folder.queryPermission(WRITE)) !== 'granted') return this.#set({ status: 'asleep', folder: folder.name });
      this.#set({ status: 'syncing', folder: folder.name });
      let device = await localforage.getItem<string>(DEVICE_KEY);
      if (!device) {
        device = crypto.randomUUID().slice(0, 8);
        await localforage.setItem(DEVICE_KEY, device);
      }
      const id = device;
      const summary = await oneTabAtATime(() => syncWith(folderFrom(folder), id));
      this.#set({ status: 'on', folder: folder.name, at: Date.now(), waiting: summary?.booksWaiting });
      if (summary?.changed) this.#changed.forEach(react => react());
    } catch (err) {
      console.error('Couldn’t sync:', err);
      this.#set({ status: 'trouble', folder: folder.name, message: explain(err) });
    }
  }
}

async function oneTabAtATime<T>(task: () => Promise<T>): Promise<T | null> {
  if (!navigator.locks) return task();
  return navigator.locks.request('bide-sync', { ifAvailable: true }, lock => (lock ? task() : null));
}

export const canSyncFolders = () => typeof window.showDirectoryPicker === 'function';
export const folderSync = new FolderSync();
